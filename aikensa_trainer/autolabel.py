"""Start and inspect model-assisted annotation and crop export jobs."""

import json
import re
import subprocess
import sys
import threading
import uuid
from pathlib import Path

from PIL import Image

from aikensa_trainer import autolabel_models, label_crops, processes
from aikensa_trainer.dataset import orientation
from aikensa_trainer.labeling import _image_path, browse_folder, folder_images
from aikensa_trainer.training import gpu_status, project_root
from aikensa_trainer.worker import write_job


def _checkpoint(value, presets=(), kind="model"):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Choose a trusted local {kind} checkpoint")
    if value in presets:
        return autolabel_models.prepare(value)
    model = Path(value).expanduser().resolve()
    if not model.is_file() or model.suffix.lower() != ".pt":
        raise ValueError("Choose a trusted local .pt checkpoint")
    return model


def _inference_options(data):
    device = data["device"]
    if device not in {"cpu", "0"}:
        raise ValueError("Select CPU or GPU 0")
    if device == "0":
        gpu = gpu_status()
        if not gpu["available"]:
            raise ValueError(gpu["message"])
    confidence = float(data["confidence"])
    if not 0 < confidence <= 1:
        raise ValueError("Confidence must be greater than zero and at most one")
    mode, label, prompt = data["mode"], data.get("label"), data.get("prompt")
    if mode in {"world", "yoloe-text", "visual"} and (not isinstance(label, str) or not label.strip()):
        raise ValueError("Enter a label for the suggested detections")
    if mode in {"world", "yoloe-text"} and (not isinstance(prompt, str) or not prompt.strip()):
        raise ValueError("Enter a text description for YOLOE" if mode == "yoloe-text"
                         else "Enter a text description for YOLO-World")
    return {"mode": mode, "device": device, "confidence": confidence, "label": label, "prompt": prompt}


def start(data):
    root = project_root(data["project"])
    image = _image_path(data["image"])
    mode = data["mode"]
    if mode not in {"detect", "pose", "sam-box", "sam-polygon", "sam-refine", "world", "yoloe-text", "visual"}:
        raise ValueError("Invalid annotation assistance mode")
    job = _inference_options(data)
    with Image.open(image) as source:
        if orientation(source) != 1:
            raise ValueError("Normalize the image EXIF orientation before labeling")
        width, height = source.size
    point = data.get("point")
    points = point_labels = None
    label = data.get("label")
    box = data.get("box")
    visual_backend = data.get("visual_backend", "yoloe") if mode == "visual" else None
    visual_output = data.get("visual_output", "box") if mode == "visual" else None
    if mode == "visual":
        if visual_backend not in {"yoloe", "sam", "yoloe-sam"}:
            raise ValueError("Invalid visual prompting method")
        if visual_output not in {"box", "polygon"}:
            raise ValueError("Invalid SAM output type")
    if mode.startswith("sam-") and (not isinstance(label, str) or not label.strip()):
        raise ValueError("Enter a label for the SAM selection")
    if mode in {"sam-box", "sam-polygon"}:
        if "points" in data or "point_labels" in data:
            points, point_labels = data.get("points"), data.get("point_labels")
        else:
            points, point_labels = [point], [1]
        if not isinstance(points, list) or not points:
            raise ValueError("Click a point on the image for SAM")
        for coordinates in points:
            if (not isinstance(coordinates, list) or len(coordinates) != 2 or
                    any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in coordinates) or
                    not 0 <= coordinates[0] < width or not 0 <= coordinates[1] < height):
                raise ValueError("Click a point inside the image for SAM")
        if (not isinstance(point_labels, list) or len(point_labels) != len(points) or
                any(type(value) is not int or value not in (0, 1) for value in point_labels)):
            raise ValueError("Give each SAM point a positive (1) or negative (0) label")
    if mode in {"visual", "sam-refine"}:
        if (not isinstance(box, list) or len(box) != 4 or
                any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in box) or
                not 0 <= box[0] < box[2] < width or not 0 <= box[1] < box[3] < height):
            raise ValueError("Draw a valid rough box on the image" if mode == "sam-refine"
                             else "Draw a valid reference box on the image")
    presets = ()
    if mode.startswith("sam-") or visual_backend == "sam":
        presets = autolabel_models.SAM_MODELS
    elif mode == "yoloe-text" or visual_backend in {"yoloe", "yoloe-sam"}:
        presets = autolabel_models.YOLOE_MODELS
    model = _checkpoint(data["model"], presets)
    sam_model = (_checkpoint(data.get("sam_model"), autolabel_models.SAM_MODELS, kind="SAM")
                 if visual_backend == "yoloe-sam" else None)
    job.update(image=str(image), model=str(model), point=point, points=points, point_labels=point_labels,
               box=box, visual_backend=visual_backend, visual_output=visual_output,
               sam_model=str(sam_model) if sam_model else None)
    return _launch(root, job)


def start_crop_export(data):
    root = project_root(data["project"])
    if data["mode"] not in {"detect", "world", "yoloe-text"}:
        raise ValueError("Batch crop export requires a detection or text-prompt model")
    destination = label_crops.export_destination(data.get("destination"))
    size = label_crops.export_size(data.get("crop_size"))
    entries = browse_folder(data["folder"])["entries"]
    images = [entry["path"] for entry in entries if not entry["directory"]]
    if not images:
        raise ValueError("No images in the explorer folder")
    job = _inference_options(data)
    presets = autolabel_models.YOLOE_MODELS if job["mode"] == "yoloe-text" else ()
    model = _checkpoint(data["model"], presets)
    job.update(model=str(model), export_parent=str(destination), crop_size=size,
               total=len(images), processed=0, skipped=0, failures=[], crops=0, destination=None)
    return _launch(root, job, images=images)


APPLY_ALL_MODES = {"detect", "pose", "world", "yoloe-text"}


def start_apply_all(data):
    """Run the model over every image of a folder and its subfolders, saving its labels."""
    root = project_root(data["project"])
    if data.get("mode") not in APPLY_ALL_MODES:
        raise ValueError("Labeling all images needs YOLO detection, YOLO pose or a text prompt")
    only_unlabeled = data.get("only_unlabeled")
    if not isinstance(only_unlabeled, bool):
        raise ValueError("Choose which images to label")
    folder, images = folder_images(data.get("folder"))
    storage = (root / ".aikensa").resolve()
    if folder == storage or storage in folder.parents:
        raise ValueError("Choose an image folder outside the workspace storage")
    if not images:
        raise ValueError("No images in this folder or its subfolders")
    job = _inference_options(data)
    presets = autolabel_models.YOLOE_MODELS if job["mode"] == "yoloe-text" else ()
    model = _checkpoint(data["model"], presets)
    job.update(model=str(model), apply_all=True, folder=str(folder), only_unlabeled=only_unlabeled,
               total=len(images), processed=0, saved=0, labeled=0, empty=0, failed=0, failures=[])
    return _launch(root, job, images=[str(path) for path in images])


def _job_path(project, job_id):
    if not isinstance(job_id, str) or not re.fullmatch(r"[a-f0-9]{32}", job_id):
        raise ValueError("Invalid annotation job")
    path = project_root(project) / ".aikensa" / "autolabel" / job_id / "job.json"
    if not path.is_file():
        raise ValueError("Annotation job not found")
    return path


def stop(project, job_id):
    """Stop a running job. Images saved before it stopped keep their labels."""
    path = _job_path(project, job_id)
    processes.stop_job(path)
    return json.loads(path.read_text(encoding="utf-8"))


def _launch(root, job, *, images=None):
    job_id = uuid.uuid4().hex
    directory = root / ".aikensa" / "autolabel" / job_id
    directory.mkdir(parents=True)
    if images is not None:
        (directory / "images.json").write_text(json.dumps(images), encoding="utf-8")
    job.update(id=job_id, status="starting")
    path = directory / "job.json"
    write_job(path, job)
    try:
        with (directory / "worker.log").open("w", encoding="utf-8") as log:
            process = processes.start_process(
                [sys.executable, "-m", "aikensa_trainer.autolabel_worker", str(directory)],
                job_path=path, cwd=str(Path(__file__).resolve().parent.parent), stdout=log,
                stderr=subprocess.STDOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except OSError as exc:
        job["status"] = "failed"
        job["error"] = str(exc)
        write_job(path, job)
        raise
    threading.Thread(target=processes.watch_job, args=(process, path), daemon=True).start()
    return {"id": job_id}


def read(project, job_id):
    return json.loads(_job_path(project, job_id).read_text(encoding="utf-8"))
