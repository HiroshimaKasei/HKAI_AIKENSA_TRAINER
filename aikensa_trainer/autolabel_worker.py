"""Run annotation inference and crop export without changing image annotations."""

import json
import math
import os
import sys
import time
import traceback
from pathlib import Path

from PIL import Image

from aikensa_trainer.label_crops import CropExport, open_source
from aikensa_trainer.labeling import _validate_shapes, add_model_shapes
from aikensa_trainer.worker import local_yolo_settings, write_job


def shape(label, kind, points):
    return {"label": str(label), "points": points, "group_id": None,
            "description": "", "shape_type": kind, "flags": {}, "mask": None}


def coordinates(points, width, height):
    result = []
    for point in points:
        x, y = float(point[0]), float(point[1])
        if not math.isfinite(x) or not math.isfinite(y):
            raise ValueError("Model produced invalid coordinates")
        result.append([round(max(0, min(width - 1, x)), 2),
                       round(max(0, min(height - 1, y)), 2)])
    return result


def yolo_suggestions(result, mode, width, height, confidence):
    suggestions, warnings = [], []
    boxes = result.boxes
    if boxes is None:
        return suggestions, warnings
    xyxy, classes = boxes.xyxy.cpu().tolist(), boxes.cls.cpu().tolist()
    keypoints = result.keypoints.data.cpu().tolist() if mode == "pose" and result.keypoints is not None else []
    if mode == "pose" and len(keypoints) != len(xyxy):
        raise ValueError("Pose model did not return keypoints for each detection")
    for i, (box, class_id) in enumerate(zip(xyxy, classes)):
        label = result.names[int(class_id)]
        if mode == "detect":
            points = coordinates([box[:2], box[2:]], width, height)
            kind = "rectangle"
        else:
            points_raw = keypoints[i]
            if not points_raw or any(len(p) < 3 or p[2] < confidence for p in points_raw):
                warnings.append(f"Detection {i + 1}: incomplete or low-confidence keypoints")
                continue
            points = coordinates(points_raw, width, height)
            kind = "point" if len(points) == 1 else "line" if len(points) == 2 else "linestrip"
        candidate = shape(label, kind, points)
        try:
            _validate_shapes([candidate], width, height)
        except ValueError as exc:
            warnings.append(f"Detection {i + 1}: {exc}")
            continue
        suggestions.append(candidate)
    return suggestions, warnings


def sam_suggestions(result, mode, label, width, height):
    import numpy as np

    if result.masks is None or len(result.masks) == 0:
        return [], []
    masks = result.masks
    suggestions = []
    for index, mask in enumerate(masks.data.cpu().numpy()):
        ys, xs = np.nonzero(mask > 0.5)
        if not len(xs):
            continue
        if mode == "sam-box":
            if mask.shape != (height, width):
                raise ValueError("SAM mask dimensions do not match the image")
            points = coordinates([[xs.min(), ys.min()], [xs.max(), ys.max()]], width, height)
            kind = "rectangle"
        else:
            points = coordinates(masks.xy[index], width, height)
            kind = "polygon"
        candidate = shape(label, kind, points)
        _validate_shapes([candidate], width, height)
        suggestions.append(candidate)
    return suggestions, []


def refined_sam_box(result, box, label, width, height):
    import numpy as np

    if result.masks is None or not len(result.masks):
        return []
    left, top = map(math.ceil, box[:2])
    right, bottom = map(math.floor, box[2:])
    best_points, best_area = None, 0
    for mask in result.masks.data.cpu().numpy():
        if mask.shape != (height, width):
            raise ValueError("SAM mask dimensions do not match the image")
        ys, xs = np.nonzero(mask[top:bottom + 1, left:right + 1] > 0.5)
        if len(xs) <= best_area:
            continue
        x1, x2 = xs.min(), xs.max()
        y1, y2 = ys.min(), ys.max()
        if x1 < x2 and y1 < y2:
            best_area = len(xs)
            best_points = [[int(left + x1), int(top + y1)], [int(left + x2), int(top + y2)]]
    if best_points is None:
        return []
    return [shape(label, "rectangle", best_points)]


def load_promptable_yoloe(checkpoint):
    from ultralytics import YOLOE

    model = YOLOE(checkpoint)
    if (not callable(getattr(model.model, "get_visual_pe", None)) or
            not callable(getattr(model.model, "get_text_pe", None))):
        raise ValueError("Text/visual prompting needs a YOLOE checkpoint "
                         "(for example yoloe-11s-seg.pt). YOLO-World supports text prompts only "
                         "through the YOLO-World method.")
    head = model.model.model[-1]
    if head.is_fused or hasattr(head, "lrpc"):
        raise ValueError("Use an unfused text/visual YOLOE checkpoint such as yoloe-11s-seg.pt, "
                         "not prompt-free (-pf) or fused/fine-tuned weights.")
    return model


def load_yolo_model(job, directory):
    mode = job["mode"]
    if mode not in {"world", "yoloe-text"}:
        from ultralytics import YOLO

        model = YOLO(job["model"], task=mode)
        if model.task != mode:
            raise ValueError(f"Selected model task is {model.task}, not {mode}")
        return model

    from ultralytics import YOLOWorld, settings

    cache = directory.parent.parent / "models"
    settings.update({"weights_dir": str(cache)})
    descriptions = [job["prompt"].strip()]
    if mode == "world":
        model = YOLOWorld(job["model"])
        model.set_classes(descriptions)
        return model

    model = load_promptable_yoloe(job["model"])
    model.to("cuda:0" if job["device"] == "0" else "cpu")
    cache.mkdir(parents=True, exist_ok=True)
    previous = Path.cwd()
    try:
        # MobileCLIP downloads into cwd; change it only inside this worker.
        os.chdir(cache)
        model.set_classes(descriptions)
    finally:
        os.chdir(previous)
    return model


def predict_yolo(model, image, job):
    mode = job["mode"]
    confidence = job["confidence"]
    result = model.predict(image, conf=confidence, device=job["device"], verbose=False)[0]
    kind = "pose" if mode == "pose" else "detect"
    suggestions, warnings = yolo_suggestions(result, kind, *image.size, confidence)
    if mode in {"world", "yoloe-text"}:
        for candidate in suggestions:
            candidate["label"] = job["label"].strip()
    return suggestions, warnings


def export_folder(directory, path, job):
    sources = json.loads((directory / "images.json").read_text(encoding="utf-8"))
    model = load_yolo_model(job, directory)
    export = CropExport(Path(job["export_parent"]), job.get("crop_size"))
    last_update = time.monotonic()
    for number, source in enumerate(sources, start=1):
        try:
            image = open_source(source)
        except (OSError, ValueError, Image.DecompressionBombError) as exc:
            job["skipped"] += 1
            print(f"Skipped {source}: {exc}", flush=True)
            if len(job["failures"]) < 3:
                job["failures"].append(f"{Path(source).name}: {exc}")
        else:
            with image:
                suggestions, warnings = predict_yolo(model, image, job)
                for warning in warnings:
                    print(f"{source}: {warning}", flush=True)
                try:
                    export.write_image(source, image, suggestions)
                finally:
                    job.update(export.result())
        job["processed"] = number
        now = time.monotonic()
        if now - last_update >= 1:
            write_job(path, job)
            last_update = now
    export.write_manifest()


def apply_folder(directory, path, job):
    """Label every listed image and save the result into its sidecar (see labeling.add_model_shapes)."""
    sources = json.loads((directory / "images.json").read_text(encoding="utf-8"))
    model = None
    last_update = time.monotonic()
    for number, source in enumerate(sources, start=1):
        if job["only_unlabeled"] and Path(source).with_suffix(".json").exists():
            job["labeled"] += 1  # Checked first, so labeled images cost no prediction.
        else:
            try:
                if model is None:
                    model = load_yolo_model(job, directory)
                with open_source(source) as image:
                    suggestions, warnings = predict_yolo(model, image, job)
                for warning in warnings:
                    print(f"{source}: {warning}", flush=True)
                outcome = add_model_shapes(source, suggestions, only_unlabeled=job["only_unlabeled"],
                                           model=Path(job["model"]).name)
                job[{"saved": "saved", "labeled": "labeled", "none": "empty"}[outcome]] += 1
            except (OSError, ValueError, Image.DecompressionBombError) as exc:
                job["failed"] += 1
                print(f"Skipped {source}: {exc}", flush=True)
                if len(job["failures"]) < 3:
                    job["failures"].append(f"{Path(source).name}: {exc}")
        job["processed"] = number
        now = time.monotonic()
        if now - last_update >= 1:
            write_job(path, job)
            last_update = now


def main(run_dir):
    directory = Path(run_dir).resolve()
    path = directory / "job.json"
    job = json.loads(path.read_text(encoding="utf-8"))
    try:
        job["status"] = "running"
        write_job(path, job)
        local_yolo_settings(directory)

        if job.get("apply_all"):
            apply_folder(directory, path, job)
        elif "export_parent" in job:
            export_folder(directory, path, job)
        else:
            job["suggestions"], job["warnings"] = suggest(directory, job)
        job["status"] = "completed"
    except Exception as exc:
        job["status"] = "failed"
        if "out of memory" in str(exc).lower() and job.get("device") == "0":
            job["error_code"] = "gpu_oom"
            job["error"] = ("GPU out of memory. Close other GPU applications, use a smaller model "
                            f"or select CPU. {type(exc).__name__}: {exc}")
        else:
            job["error"] = f"{type(exc).__name__}: {exc}"
        traceback.print_exc()
    write_job(path, job)


def suggest(directory, job):
    from ultralytics import SAM

    with open_source(job["image"]) as image:
        width, height = image.size
        mode = job["mode"]
        if mode == "sam-refine":
            model = SAM(job["model"])
            result = model.predict(image, bboxes=job["box"], device=job["device"],
                                   conf=job["confidence"], retina_masks=True, verbose=False)[0]
            suggestions = refined_sam_box(result, job["box"], job["label"].strip(), width, height)
            warnings = []
        elif mode.startswith("sam-"):
            model = SAM(job["model"])
            points, labels = job.get("points"), job.get("point_labels")
            if points is None:
                points, labels = [job["point"]], [1]
            # The outer dimension groups every click into one object prompt.
            result = model.predict(image, points=[points], labels=[labels],
                                   device=job["device"], verbose=False)[0]
            suggestions, warnings = sam_suggestions(result, mode, job["label"], width, height)
        elif mode == "visual":
            import numpy as np
            backend = job.get("visual_backend") or "yoloe"
            warnings = []
            if backend == "sam":
                boxes = [job["box"]]
            else:
                model = load_promptable_yoloe(job["model"])
                prompts = {"bboxes": np.array([job["box"]], dtype=np.float32), "cls": np.array([0])}
                result = model.predict(image, visual_prompts=prompts, conf=job["confidence"],
                                       device=job["device"], verbose=False)[0]
                suggestions, warnings = yolo_suggestions(result, "detect", width, height, job["confidence"])
                for candidate in suggestions:
                    candidate["label"] = job["label"].strip()
                boxes = [candidate["points"][0] + candidate["points"][1] for candidate in suggestions]
                del result, model
                if backend == "yoloe-sam" and job["device"] == "0":
                    import torch
                    torch.cuda.empty_cache()
            if backend in {"sam", "yoloe-sam"}:
                suggestions = []
                if boxes:
                    model = SAM(job["model"] if backend == "sam" else job["sam_model"])
                    output_mode = "sam-polygon" if job.get("visual_output") == "polygon" else "sam-box"
                    for index, box in enumerate(boxes):
                        result = model.predict(image, bboxes=box, device=job["device"],
                                               retina_masks=True, verbose=False)[0]
                        found, _ = sam_suggestions(result, output_mode, job["label"].strip(), width, height)
                        if not found:
                            warnings.append(f"Box {index + 1}: SAM returned no mask")
                        suggestions.extend(found)
        else:
            return predict_yolo(load_yolo_model(job, directory), image, job)
        return suggestions, warnings


if __name__ == "__main__":
    main(sys.argv[1])
