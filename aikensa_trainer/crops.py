"""Detection crop review and source-separated classification dataset creation."""

import base64
import io
import json
import random
import re
import shutil
import subprocess
import sys
import threading
import uuid
from pathlib import Path

from aikensa_trainer import processes

from PIL import Image, ImageOps

from aikensa_trainer.training import gpu_status, project_root
from aikensa_trainer.worker import replace_file

ASSIGN_LOCK = threading.Lock()


def batch_path(project, batch):
    if not re.fullmatch(r"[a-f0-9]{32}", batch):
        raise ValueError("Invalid crop batch")
    path = project_root(project) / ".aikensa" / "crops" / batch
    if not path.is_dir():
        raise ValueError("Crop batch not found")
    return path


def start_crops(data):
    root = project_root(data["project"])
    source = Path(data["source"]).resolve()
    model = Path(data["model"]).resolve()
    if not source.is_dir() or not model.is_file() or model.suffix.lower() != ".pt":
        raise ValueError("Select an image folder and a trained detection .pt model")
    confidence = float(data["confidence"])
    if not 0 < confidence <= 1:
        raise ValueError("Confidence must be greater than zero and at most one")
    device = data["device"]
    if device not in {"cpu", "0"}:
        raise ValueError("Select CPU or GPU 0")
    method = data.get("method", "yolo")
    if method not in {"yolo", "sahi"}:
        raise ValueError("Select YOLO or SAHI inference")
    slice_settings = {}
    if method == "sahi":
        try:
            if any(isinstance(data[key], bool) or not isinstance(data[key], (str, int))
                   for key in ("slice_width", "slice_height")):
                raise ValueError
            width = int(data["slice_width"])
            height = int(data["slice_height"])
            overlap_width = float(data["overlap_width"])
            overlap_height = float(data["overlap_height"])
        except (KeyError, TypeError, ValueError):
            raise ValueError("Enter valid SAHI slice dimensions and overlap ratios") from None
        if width <= 0 or height <= 0:
            raise ValueError("SAHI slice dimensions must be positive integers")
        if not 0 <= overlap_width < 1 or not 0 <= overlap_height < 1:
            raise ValueError("SAHI overlap ratios must be at least zero and less than one")
        slice_settings = {"slice_width": width, "slice_height": height,
                          "overlap_width": overlap_width, "overlap_height": overlap_height}
    gpu = gpu_status()
    if device == "0" and not gpu["available"]:
        raise ValueError(gpu["message"])
    batch = uuid.uuid4().hex
    directory = root / ".aikensa" / "crops" / batch
    directory.mkdir(parents=True)
    job = {"id": batch, "source": str(source), "model": str(model), "device": device,
           "confidence": confidence, "method": method, **slice_settings, "status": "starting", "items": []}
    (directory / "batch.json").write_text(json.dumps(job, indent=2), encoding="utf-8")
    try:
        with (directory / "worker.log").open("w", encoding="utf-8") as log:
            process = processes.start_process([sys.executable, "-m", "aikensa_trainer.crop_worker", str(directory)],
                                    job_path=directory / "batch.json",
                                    cwd=str(Path(__file__).resolve().parent.parent), stdout=log,
                                    stderr=subprocess.STDOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except OSError as exc:
        job["status"] = "failed"
        job["error"] = str(exc)
        (directory / "batch.json").write_text(json.dumps(job, indent=2), encoding="utf-8")
        raise
    threading.Thread(target=processes.watch_job, args=(process, directory / "batch.json"), daemon=True).start()
    return {"id": batch}


def load_batch(project, batch):
    path = batch_path(project, batch)
    return json.loads((path / "batch.json").read_text(encoding="utf-8"))


def list_batches(project):
    root = project_root(project) / ".aikensa" / "crops"
    if not root.is_dir():
        return []
    return [load_batch(project, path.name) for path in sorted(root.iterdir(), reverse=True)
            if path.is_dir() and re.fullmatch(r"[a-f0-9]{32}", path.name)]


def item_image(project, batch, item):
    path = batch_path(project, batch)
    data = load_batch(project, batch)
    if not isinstance(item, int) or item < 0 or item >= len(data["items"]):
        raise ValueError("Crop not found")
    image = path / data["items"][item]["file"]
    if image.suffix.lower() == ".png":
        return base64.b64encode(image.read_bytes()).decode("ascii")
    with Image.open(image) as opened:
        output = io.BytesIO()
        ImageOps.exif_transpose(opened).convert("RGB").save(output, "PNG")
    return base64.b64encode(output.getvalue()).decode("ascii")


def item_thumbnail(project, batch, item, size=(480, 160), quality=75):
    path = batch_path(project, batch)
    data = load_batch(project, batch)
    if not isinstance(item, int) or item < 0 or item >= len(data["items"]):
        raise ValueError("Crop not found")
    filename = data["items"][item]["file"]
    if Path(filename).name != filename:
        raise ValueError("Invalid batch image filename")
    with Image.open(path / filename) as image:
        image = ImageOps.exif_transpose(image)
        image.thumbnail(size)
        output = io.BytesIO()
        image.convert("RGB").save(output, "JPEG", quality=quality)
    return "data:image/jpeg;base64," + base64.b64encode(output.getvalue()).decode("ascii")


def assign(project, batch, item, label):
    assign_items(project, batch, {item: label})


def assign_items(project, batch, labels):
    """Set the class of several items of one batch ({item index: class or None}) in one write."""
    for label in labels.values():
        if label is not None and (not isinstance(label, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,60}", label)):
            raise ValueError("Class names must use letters, numbers, underscores, or hyphens")
    with ASSIGN_LOCK:
        path = batch_path(project, batch)
        data = load_batch(project, batch)
        if data["status"] != "completed":
            raise ValueError("Crop generation has not completed")
        if any(type(item) is not int or item < 0 or item >= len(data["items"]) for item in labels):
            raise ValueError("Crop not found")
        for item, label in labels.items():
            data["items"][item]["label"] = label
        temporary = path / "batch.tmp"
        temporary.write_text(json.dumps(data, indent=2), encoding="utf-8")
        replace_file(temporary, path / "batch.json")


def export_classification(project, batch, destination):
    path = batch_path(project, batch)
    data = load_batch(project, batch)
    target = Path(destination).resolve()
    if target.exists() or path in target.parents:
        raise ValueError("Choose a new destination outside the crop batch")
    reviewed = data["items"]
    if data["status"] != "completed" or not reviewed or any(not item["label"] for item in reviewed):
        raise ValueError("Assign a class to every crop before exporting")
    items = [item for item in reviewed if item["label"] != "__discard__"]
    labels = sorted({item["label"] for item in items})
    if len(labels) < 2:
        raise ValueError("Classification requires at least two classes")
    sources = sorted({item["source"] for item in items})
    for label in labels:
        if len({item["source"] for item in items if item["label"] == label}) < 2:
            raise ValueError(f"Class {label} needs crops from at least two source images")
    rng = random.Random(42)
    for _ in range(1000):
        order = sources[:]
        rng.shuffle(order)
        val = set(order[:max(1, round(len(order) * 0.2))])
        if all(any(item["label"] == label and item["source"] in val for item in items)
               and any(item["label"] == label and item["source"] not in val for item in items)
               for label in labels):
            break
    else:
        raise ValueError("Could not produce a source-separated split with every class in train and validation")
    target.mkdir(parents=True)
    for item in items:
        split = "val" if item["source"] in val else "train"
        folder = target / split / item["label"]
        folder.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path / item["file"], folder / item["file"])
    (target / "aikensa-manifest.json").write_text(json.dumps({
        "crop_batch": batch, "validation_sources": sorted(val), "classes": labels,
        "items": items}, indent=2), encoding="utf-8")
    return {"destination": str(target), "train": sum(item["source"] not in val for item in items),
            "val": sum(item["source"] in val for item in items)}
