"""Training run details and trained-model inference jobs for the Results page."""

import base64
import csv
import io
import json
import os
import re
import subprocess
import sys
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageOps

from aikensa_trainer import processes
from aikensa_trainer.dataset import IMAGE_SUFFIXES
from aikensa_trainer.projects import remove_contents
from aikensa_trainer.training import ACTIVE_STATUSES, gpu_status, project_root, runs
from aikensa_trainer.worker import write_job

RUN_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,80}")
JOB_ID = re.compile(r"[a-f0-9]{32}")
PLOT_ORDER = ["results.png", "confusion_matrix_normalized.png", "confusion_matrix.png",
              "BoxPR_curve.png", "PosePR_curve.png", "PR_curve.png", "BoxF1_curve.png", "PoseF1_curve.png",
              "F1_curve.png", "BoxP_curve.png", "BoxR_curve.png", "val_batch0_pred.jpg", "val_batch0_labels.jpg",
              "val_batch1_pred.jpg", "val_batch1_labels.jpg", "labels.jpg", "train_batch0.jpg"]
SPLITS = ("val", "test", "train")
MAX_IMAGES = 2000
VIEW_SIZE = 1600
ZOOM_VIEW_SIZE = 3200  # inference images: enough detail to zoom in
CONFIDENCE_FLOOR = 0.05


def _run_folder(project, run_id):
    root = project_root(project)
    if not isinstance(run_id, str) or not RUN_ID.fullmatch(run_id):
        raise ValueError("Invalid training run")
    runs_root = (root / ".aikensa" / "runs").resolve()
    directory = (runs_root / run_id).resolve()
    if directory.parent != runs_root or not (directory / "job.json").is_file():
        raise ValueError("Training run not found")
    return directory


def _run(project, run_id):
    directory = _run_folder(project, run_id)
    job = next((entry for entry in runs(project) if entry.get("id") == run_id), None)
    if job is None or job.get("status") == "unreadable":
        raise ValueError("Training run is unreadable")
    output = Path(job["external_output"]) if "external_output" in job else directory / "output"
    return directory, output, job


def _history(output):
    path = output / "results.csv"
    if not path.is_file():
        return {"columns": [], "rows": []}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream)
        header = [name.strip() for name in next(reader, [])]
        rows = []
        for raw in reader:
            row = []
            for value in raw[:len(header)]:
                try:
                    row.append(float(value))
                except ValueError:
                    row.append(None)
            if row:
                rows.append(row)
    return {"columns": header, "rows": rows}


def _plots(output):
    if not output.is_dir():
        return []
    available = {path.name: path for path in output.iterdir()
                 if path.is_file() and path.suffix.lower() in {".png", ".jpg", ".jpeg"}}
    ordered = [name for name in PLOT_ORDER if name in available]
    ordered += sorted((name for name in available if name not in ordered), key=str.casefold)
    return ordered[:24]


def _walk_images(path):
    if path.is_file():
        return [path] if path.suffix.lower() in IMAGE_SUFFIXES else []
    found = []
    for folder, subfolders, files in os.walk(path):
        subfolders[:] = sorted((name for name in subfolders if not name.startswith(".aikensa")), key=str.casefold)
        found.extend(Path(folder) / name for name in sorted(files, key=str.casefold)
                     if Path(name).suffix.lower() in IMAGE_SUFFIXES)
    return found


def _label_path(image):
    """Ultralytics convention: the last /images/ path component becomes /labels/, suffix .txt."""
    text = str(image)
    marker = os.sep + "images" + os.sep
    if marker not in text:
        return None
    head, tail = text.rsplit(marker, 1)
    return str(Path(head + os.sep + "labels" + os.sep + tail).with_suffix(".txt"))


def _dataset_splits(job):
    """Images per split, with where their ground truth comes from, and dataset metadata.

    Unknown or missing dataset layouts give no splits rather than an error."""
    task, dataset = job.get("task"), job.get("dataset")
    meta = {"names": [], "keypoint_dims": 3}
    if task not in {"detect", "pose", "classify"} or not isinstance(dataset, str):
        return {}, meta
    dataset = Path(dataset)
    splits = {}
    if task == "classify":
        if not dataset.is_dir():
            return {}, meta
        names = set()
        for split in SPLITS:
            folder = dataset / split
            if not folder.is_dir():
                continue
            items = []
            for class_dir in sorted((p for p in folder.iterdir() if p.is_dir()), key=lambda p: p.name.casefold()):
                names.add(class_dir.name)
                items += [{"path": str(image), "truth_label": class_dir.name} for image in _walk_images(class_dir)]
            if items:
                splits[split] = items
        meta["names"] = sorted(names, key=str.casefold)
        return splits, meta
    if not dataset.is_file():
        return {}, meta
    import yaml

    try:
        config = yaml.safe_load(dataset.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError):
        return {}, meta
    if not isinstance(config, dict):
        return {}, meta
    base = Path(config.get("path") or dataset.parent)
    if not base.is_absolute():
        base = dataset.parent / base
    names = config.get("names") or {}
    names = [names[key] for key in sorted(names)] if isinstance(names, dict) else list(names)
    for split in SPLITS:
        entries = config.get(split)
        entries = entries if isinstance(entries, list) else [entries] if entries else []
        items = []
        for entry in entries:
            path = Path(str(entry))
            path = path if path.is_absolute() else base / path
            if path.is_dir():
                images = _walk_images(path)
            elif path.is_file() and path.suffix.lower() == ".txt":
                lines = [line.strip() for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
                images = [Path(line) if Path(line).is_absolute() else (base / line) for line in lines]
            else:
                images = []
            items += [{"path": str(image), "label_path": _label_path(image)} for image in images]
        if items:
            splits[split] = items
    meta["names"] = [str(name) for name in names]
    shape = config.get("kpt_shape")
    if isinstance(shape, list) and len(shape) == 2 and shape[1] in (2, 3):
        meta["keypoint_dims"] = shape[1]
    return splits, meta


def _inference_jobs(directory):
    folder = directory / "inference"
    jobs = []
    if folder.is_dir():
        for path in folder.glob("*/job.json"):
            try:
                job = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            jobs.append({key: job.get(key) for key in
                         ("id", "source", "source_path", "total", "processed", "status", "created", "device")})
    jobs.sort(key=lambda job: job.get("created") or "", reverse=True)
    return jobs[:10]


def run_detail(project, run_id):
    directory, output, job = _run(project, run_id)
    splits, _ = _dataset_splits(job)
    return {"run": job, "history": _history(output), "plots": _plots(output),
            "sources": {split: len(items) for split, items in splits.items()},
            "inference": _inference_jobs(directory)}


def run_histories(project, run_ids):
    """Per-epoch results of several runs, for the Results comparison chart."""
    if not isinstance(run_ids, list) or len(run_ids) > 12 or any(not isinstance(item, str) for item in run_ids):
        raise ValueError("Choose up to 12 runs to compare")
    # List the runs once; _run() would read every run again for each id.
    root = project_root(project)
    known = {entry.get("id"): entry for entry in runs(project) if entry.get("status") != "unreadable"}
    histories = {}
    for run_id in run_ids:
        job = known.get(run_id)
        if job is None:
            raise ValueError("Training run not found")
        output = (Path(job["external_output"]) if "external_output" in job
                  else root / ".aikensa" / "runs" / run_id / "output")
        histories[run_id] = _history(output)
    return {"histories": histories}


def stop_run(project, run_id):
    """Stop training now. Weights saved by the last finished epoch stay usable."""
    path = _run_folder(project, run_id) / "job.json"
    if json.loads(path.read_text(encoding="utf-8")).get("status") not in ACTIVE_STATUSES:
        raise ValueError("This run is not training any more")
    return {"id": run_id, "status": processes.stop_job(path)}


def delete_run(project, run_id):
    """Permanently remove one run's folder. An imported run's original folder is outside it and stays."""
    directory = _run_folder(project, run_id)
    path = directory / "job.json"
    try:
        status = json.loads(path.read_text(encoding="utf-8")).get("status")
    except (ValueError, AttributeError):
        status = "unreadable"
    if status in ACTIVE_STATUSES:
        raise ValueError("Stop the run before deleting it")
    if processes.has_active_job(directory):
        raise ValueError("A prediction is still running for this run. Wait for it to finish before deleting.")
    try:
        # job.json goes last, so an interrupted deletion stays listed and can be repeated.
        remove_contents(directory, path)
        path.unlink()
        directory.rmdir()
    except OSError as exc:
        raise OSError(f"Could not finish deleting {directory}: {exc}") from exc
    return {"deleted": run_id}


def _data_url(image, quality=90):
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=quality)
    return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def run_plot(project, run_id, name):
    _, output, _ = _run(project, run_id)
    if name not in _plots(output):
        raise ValueError("Plot not found")
    with Image.open(output / name) as plot:
        image = plot.convert("RGB")
    image.thumbnail((VIEW_SIZE, VIEW_SIZE))
    return {"image": _data_url(image), "name": name}


def _device(value):
    if value not in {"cpu", "0"}:
        raise ValueError("Select CPU or GPU 0")
    if value == "0":
        gpu = gpu_status()
        if not gpu["available"]:
            raise ValueError(gpu["message"])
    return value


def start_inference(data):
    directory, _, run = _run(data["project"], data["run"])
    if run.get("task") not in {"detect", "pose", "classify"}:
        raise ValueError("This run's task is not supported for inference")
    if not run.get("best"):
        raise ValueError("This run has no trained weights (weights/best.pt) yet")
    limit = data.get("limit", 200)
    if type(limit) is not int or not 1 <= limit <= MAX_IMAGES:
        raise ValueError(f"Image limit must be a whole number from 1 to {MAX_IMAGES}")
    device = _device(data.get("device"))
    source = data.get("source")
    splits, meta = _dataset_splits(run)
    if source in SPLITS:
        if source not in splits:
            raise ValueError("This run's dataset has no images for that split")
        items, source_path = splits[source], None
    elif source == "folder":
        value = data.get("path")
        if not isinstance(value, str) or not value.strip():
            raise ValueError("Choose an image or folder")
        path = Path(value).expanduser().resolve()
        if not path.exists():
            raise ValueError("Choose an existing image or folder")
        items, source_path = [{"path": str(image)} for image in _walk_images(path)], str(path)
        if not items:
            raise ValueError("No supported images found")
    else:
        raise ValueError("Choose which images to run the model on")
    job_id = uuid.uuid4().hex
    folder = directory / "inference" / job_id
    folder.mkdir(parents=True)
    selected = items[:limit]
    (folder / "images.json").write_text(json.dumps(selected), encoding="utf-8")
    job = {"id": job_id, "run": run["id"], "task": run["task"], "model": run["best"], "device": device,
           "imgsz": run.get("imgsz") or 640, "source": source, "source_path": source_path,
           "available": len(items), "total": len(selected), "processed": 0, "failed": 0,
           "confidence_floor": CONFIDENCE_FLOOR, "truth_classes": meta["names"],
           "keypoint_dims": meta["keypoint_dims"], "status": "starting",
           "created": datetime.now(timezone.utc).isoformat()}
    path = folder / "job.json"
    write_job(path, job)
    try:
        with (folder / "worker.log").open("w", encoding="utf-8") as log:
            process = processes.start_process(
                [sys.executable, "-m", "aikensa_trainer.inference_worker", str(folder)],
                job_path=path, cwd=str(Path(__file__).resolve().parent.parent), stdout=log,
                stderr=subprocess.STDOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except OSError as exc:
        job.update(status="failed", error=str(exc))
        write_job(path, job)
        raise
    threading.Thread(target=processes.watch_job, args=(process, path), daemon=True).start()
    return {"id": job_id}


def _inference_folder(project, run_id, job_id):
    directory, _, _ = _run(project, run_id)
    if not isinstance(job_id, str) or not JOB_ID.fullmatch(job_id):
        raise ValueError("Invalid inference job")
    folder = directory / "inference" / job_id
    if not (folder / "job.json").is_file():
        raise ValueError("Inference job not found")
    return folder


def read_inference(project, run_id, job_id, start=0):
    folder = _inference_folder(project, run_id, job_id)
    job = json.loads((folder / "job.json").read_text(encoding="utf-8"))
    results = folder / "results.json"
    items = json.loads(results.read_text(encoding="utf-8")) if results.is_file() else []
    if type(start) is not int or start < 0:
        raise ValueError("Invalid result offset")
    return {"job": job, "start": start, "items": items[start:]}


def inference_image(project, run_id, job_id, index):
    folder = _inference_folder(project, run_id, job_id)
    sources = json.loads((folder / "images.json").read_text(encoding="utf-8"))
    if type(index) is not int or not 0 <= index < len(sources):
        raise ValueError("Image not found in this inference job")
    with Image.open(sources[index]["path"]) as raw:
        image = ImageOps.exif_transpose(raw).convert("RGB")
    width, height = image.size
    image.thumbnail((ZOOM_VIEW_SIZE, ZOOM_VIEW_SIZE))
    return {"image": _data_url(image), "width": width, "height": height}


def export_run(project, run_id, destination, include_last=False, include_plots=True):
    """Copy a run's weights and related files into a new folder; nothing existing is overwritten."""
    import shutil

    _, output, run = _run(project, run_id)
    if not run.get("best"):
        raise ValueError("This run has no trained weights (weights/best.pt) yet")
    if not isinstance(destination, str) or not destination.strip():
        raise ValueError("Choose a folder to export into")
    parent = Path(destination).expanduser().resolve()
    if not parent.is_dir():
        raise ValueError("Choose an existing folder to export into")
    root = project_root(project).resolve()
    if parent == root / ".aikensa" or root / ".aikensa" in parent.parents:
        raise ValueError("Choose a folder outside the project's .aikensa folder")
    for suffix in [""] + [f"-{number}" for number in range(2, 100)]:
        target = parent / f"{run['id']}-export{suffix}"
        try:
            target.mkdir()
            break
        except FileExistsError:
            continue
    else:
        raise ValueError("Too many exports of this run in that folder")
    files = []

    def copy(source, name=None):
        if source.is_file():
            shutil.copy2(source, target / (name or source.name))
            files.append(name or source.name)

    copy(Path(run["best"]))
    if include_last:
        copy(output / "weights" / "last.pt")
    copy(output / "args.yaml")
    if include_plots:
        copy(output / "results.csv")
        for name in _plots(output):
            copy(output / name)
    _, meta = _dataset_splits(run)
    dataset = Path(run["dataset"]) if isinstance(run.get("dataset"), str) else None
    if dataset is not None and dataset.is_file() and run.get("task") in {"detect", "pose"}:
        copy(dataset, "dataset.yaml")
    info = {"run": run["id"], "task": run.get("task"), "base_model": run.get("model"), "classes": meta["names"],
            "imgsz": run.get("imgsz"), "epochs": run.get("epochs"), "batch": run.get("batch"),
            "device": run.get("device"), "created": run.get("created"), "dataset": run.get("dataset"),
            "dataset_counts": run.get("dataset_counts"), "final_metrics": run.get("metrics"),
            "augmentation_preset": run.get("augmentation_preset"), "augmentation": run.get("augmentation"),
            "robustness_effects": run.get("effects"),
            "exported": datetime.now(timezone.utc).isoformat(), "files": sorted(files)}
    (target / "model-info.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")
    (target / "README.txt").write_text(
        f"AIKENSA Trainer export of run {run['id']} ({run.get('task')}).\n\n"
        "best.pt is the epoch with the best validation score. Load it with Ultralytics:\n\n"
        "    from ultralytics import YOLO\n"
        "    model = YOLO(\"best.pt\")\n"
        f"    results = model.predict(\"image.png\", imgsz={run.get('imgsz') or 640}, conf=0.25)\n\n"
        "model-info.json lists the classes, training settings and final validation metrics.\n",
        encoding="utf-8")
    return {"destination": str(target), "files": sorted(files + ["model-info.json", "README.txt"])}
