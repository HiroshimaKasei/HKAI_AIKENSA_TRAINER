"""Start and inspect review-only model-assisted annotation jobs."""

import json
import re
import subprocess
import sys
import uuid
from pathlib import Path

from PIL import Image

from aikensa_trainer.labeling import _image_path
from aikensa_trainer.training import gpu_status, project_root


def start(data):
    root = project_root(data["project"])
    image = _image_path(data["image"])
    model_value = data["model"]
    if not isinstance(model_value, str) or not model_value.strip():
        raise ValueError("Choose a trusted local model checkpoint")
    model = Path(model_value).expanduser().resolve()
    if not model.is_file() or model.suffix.lower() != ".pt":
        raise ValueError("Choose a trusted local .pt checkpoint")
    mode = data["mode"]
    if mode not in {"detect", "pose", "sam-box", "sam-polygon", "world", "yoloe-text", "visual"}:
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
    label = data.get("label")
    prompt = data.get("prompt")
    box = data.get("box")
    visual_backend = data.get("visual_backend", "yoloe") if mode == "visual" else None
    visual_output = data.get("visual_output", "box") if mode == "visual" else None
    sam_model = None
    if mode == "visual":
        if visual_backend not in {"yoloe", "sam", "yoloe-sam"}:
            raise ValueError("Invalid visual prompting method")
        if visual_output not in {"box", "polygon"}:
            raise ValueError("Invalid SAM output type")
        if visual_backend == "yoloe-sam":
            sam_value = data.get("sam_model")
            if not isinstance(sam_value, str) or not sam_value.strip():
                raise ValueError("Choose a trusted local SAM checkpoint")
            sam_model = Path(sam_value).expanduser().resolve()
            if not sam_model.is_file() or sam_model.suffix.lower() != ".pt":
                raise ValueError("Choose a trusted local SAM .pt checkpoint")
    if mode.startswith("sam-"):
        if not isinstance(label, str) or not label.strip():
            raise ValueError("Enter a label for the SAM selection")
        if (not isinstance(point, list) or len(point) != 2 or
                any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in point) or
                not 0 <= point[0] < width or not 0 <= point[1] < height):
            raise ValueError("Click a point on the image for SAM")
    if mode in {"world", "yoloe-text", "visual"} and (not isinstance(label, str) or not label.strip()):
        raise ValueError("Enter a label for the suggested detections")
    if mode in {"world", "yoloe-text"} and (not isinstance(prompt, str) or not prompt.strip()):
        raise ValueError("Enter a text description for YOLOE" if mode == "yoloe-text"
                         else "Enter a text description for YOLO-World")
    if mode == "visual":
        if (not isinstance(box, list) or len(box) != 4 or
                any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in box) or
                not 0 <= box[0] < box[2] < width or not 0 <= box[1] < box[3] < height):
            raise ValueError("Draw a valid reference box on the image")
    job_id = uuid.uuid4().hex
    directory = root / ".aikensa" / "autolabel" / job_id
    directory.mkdir(parents=True)
    job = {"id": job_id, "image": str(image), "model": str(model), "mode": mode,
           "device": device, "confidence": confidence, "point": point, "label": label,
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
