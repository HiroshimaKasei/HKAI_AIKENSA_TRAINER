"""Start and inspect review-only model-assisted annotation jobs."""

import json
import re
import subprocess
import sys
import uuid
from pathlib import Path

from PIL import Image

from aikensa_trainer import autolabel_models
from aikensa_trainer.labeling import _image_path
from aikensa_trainer.training import gpu_status, project_root


def _checkpoint(value, presets=(), kind="model"):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Choose a trusted local {kind} checkpoint")
    if value in presets:
        return autolabel_models.prepare(value)
    model = Path(value).expanduser().resolve()
    if not model.is_file() or model.suffix.lower() != ".pt":
        raise ValueError("Choose a trusted local .pt checkpoint")
    return model


def start(data):
    root = project_root(data["project"])
    image = _image_path(data["image"])
    mode = data["mode"]
    if mode not in {"detect", "pose", "sam-box", "sam-polygon", "sam-refine", "world", "yoloe-text", "visual"}:
        raise ValueError("Invalid annotation assistance mode")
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
    with Image.open(image) as source:
        if source.getexif().get(274, 1) != 1:
            raise ValueError("Normalize the image EXIF orientation before labeling")
        width, height = source.size
    point = data.get("point")
    points = point_labels = None
    label = data.get("label")
    prompt = data.get("prompt")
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
    if mode in {"world", "yoloe-text", "visual"} and (not isinstance(label, str) or not label.strip()):
        raise ValueError("Enter a label for the suggested detections")
    if mode in {"world", "yoloe-text"} and (not isinstance(prompt, str) or not prompt.strip()):
        raise ValueError("Enter a text description for YOLOE" if mode == "yoloe-text"
                         else "Enter a text description for YOLO-World")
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
    job_id = uuid.uuid4().hex
    directory = root / ".aikensa" / "autolabel" / job_id
    directory.mkdir(parents=True)
    job = {"id": job_id, "image": str(image), "model": str(model), "mode": mode,
           "device": device, "confidence": confidence, "point": point, "label": label,
           "points": points, "point_labels": point_labels,
           "prompt": prompt, "box": box, "visual_backend": visual_backend,
           "visual_output": visual_output, "sam_model": str(sam_model) if sam_model else None,
           "status": "starting"}
    (directory / "job.json").write_text(json.dumps(job, indent=2), encoding="utf-8")
    try:
        with (directory / "worker.log").open("w", encoding="utf-8") as log:
            subprocess.Popen([sys.executable, "-m", "aikensa_trainer.autolabel_worker", str(directory)],
                             cwd=str(Path(__file__).resolve().parent.parent), stdout=log,
                             stderr=subprocess.STDOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except OSError as exc:
        job["status"] = "failed"
        job["error"] = str(exc)
        (directory / "job.json").write_text(json.dumps(job, indent=2), encoding="utf-8")
        raise
    return {"id": job_id}


def read(project, job_id):
    if not isinstance(job_id, str) or not re.fullmatch(r"[a-f0-9]{32}", job_id):
        raise ValueError("Invalid annotation job")
    path = project_root(project) / ".aikensa" / "autolabel" / job_id / "job.json"
    if not path.is_file():
        raise ValueError("Annotation job not found")
    return json.loads(path.read_text(encoding="utf-8"))
