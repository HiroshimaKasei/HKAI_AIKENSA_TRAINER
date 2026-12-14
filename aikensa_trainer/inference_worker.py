"""Run a trained model over a list of images outside the web server.

Predictions are stored down to a low confidence floor so the Results page can change the
threshold interactively without running the model again. Source images are never modified.
"""

import json
import os
import sys
import time
import traceback
from pathlib import Path

from PIL import Image, ImageOps

from aikensa_trainer.worker import local_yolo_settings, replace_file, write_job


def _round(values, digits=1):
    return [round(float(value), digits) for value in values]


def predictions(result, task):
    if task == "classify":
        probs = result.probs
        if probs is None:
            return {"top": []}
        return {"top": [{"cls": int(index), "conf": round(float(conf), 4)}
                        for index, conf in zip(probs.top5, probs.top5conf.cpu().tolist())]}
    boxes = result.boxes
    if boxes is None:
        return {"boxes": []}
    keypoints = (result.keypoints.data.cpu().tolist()
                 if task == "pose" and result.keypoints is not None else None)
    found = []
    for index, (box, conf, cls) in enumerate(zip(boxes.xyxy.cpu().tolist(), boxes.conf.cpu().tolist(),
                                                  boxes.cls.cpu().tolist())):
        entry = {"cls": int(cls), "conf": round(float(conf), 4), "box": _round(box)}
        if keypoints is not None and index < len(keypoints):
            entry["keypoints"] = [_round(point[:2]) + [round(float(point[2]), 3) if len(point) > 2 else 1.0]
                                  for point in keypoints[index]]
        found.append(entry)
    return {"boxes": found}


def ground_truth(source, task, width, height, keypoint_dims=3):
    """YOLO label rows for detection/pose, or the class folder for classification."""
    if task == "classify":
        return {"label": source["truth_label"]} if source.get("truth_label") else None
    label_path = source.get("label_path")
    if not label_path:
        return None
    path = Path(label_path)
    if not path.is_file():
        return {"boxes": []}  # An image without a label file is a negative image.
    boxes = []
    for line in path.read_text(encoding="utf-8").splitlines():
        values = line.split()
        if len(values) < 5:
            continue
        cls, cx, cy, w, h = int(float(values[0])), *map(float, values[1:5])
        entry = {"cls": cls, "box": _round([(cx - w / 2) * width, (cy - h / 2) * height,
                                            (cx + w / 2) * width, (cy + h / 2) * height])}
        if task == "pose" and len(values) > 5:
            rest, step = list(map(float, values[5:])), keypoint_dims
            entry["keypoints"] = [[round(rest[i] * width, 1), round(rest[i + 1] * height, 1),
                                   rest[i + 2] if step == 3 else 1.0] for i in range(0, len(rest) - step + 1, step)]
        boxes.append(entry)
    return {"boxes": boxes}


def write_results(directory, items):
    temporary = directory / "results.tmp"
    temporary.write_text(json.dumps(items), encoding="utf-8")
    replace_file(temporary, directory / "results.json")


def main(job_dir):
    directory = Path(job_dir)
    path = directory / "job.json"
    job = json.loads(path.read_text(encoding="utf-8"))
    items = []
    try:
        sources = json.loads((directory / "images.json").read_text(encoding="utf-8"))
        local_yolo_settings(directory)
        from ultralytics import YOLO

        model = YOLO(job["model"], task=job["task"])
        if model.task != job["task"]:
            raise ValueError(f"Model task is {model.task}, not {job['task']}")
        names = model.names
        job["classes"] = [str(names[key]) for key in sorted(names)]
        job["status"] = "running"
        write_job(path, job)
        last = time.monotonic()
        for number, source in enumerate(sources, start=1):
            item = {"index": number - 1, "name": Path(source["path"]).name, "path": source["path"]}
            try:
                with Image.open(source["path"]) as raw:
                    image = ImageOps.exif_transpose(raw).convert("RGB")
                item["width"], item["height"] = image.size
                result = model.predict(image, conf=job["confidence_floor"], device=job["device"],
                                       imgsz=job["imgsz"], max_det=100, verbose=False)[0]
                item["ms"] = round(sum(result.speed.values()), 1)
                item.update(predictions(result, job["task"]))
                truth = ground_truth(source, job["task"], *image.size, job.get("keypoint_dims", 3))
                if truth is not None:
                    item["truth"] = truth
            except (OSError, ValueError, Image.DecompressionBombError) as exc:
                item["error"] = f"{type(exc).__name__}: {exc}"
                job["failed"] += 1
                print(f"{source['path']}: {item['error']}", flush=True)
            items.append(item)
            job["processed"] = number
            if time.monotonic() - last >= 1 or number == len(sources):
                write_results(directory, items)
                write_job(path, job)
                last = time.monotonic()
        job["status"] = "completed"
    except Exception as exc:
        job["status"] = "failed"
        job["error"] = f"{type(exc).__name__}: {exc}"
        traceback.print_exc()
    write_results(directory, items)
    write_job(path, job)


if __name__ == "__main__":
    main(sys.argv[1])
