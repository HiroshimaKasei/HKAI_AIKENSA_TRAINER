"""Create crops from detection model predictions."""

import json
import math
import sys
import traceback
from pathlib import Path

from PIL import Image, ImageOps

from aikensa_trainer.dataset import IMAGE_SUFFIXES, original_image
from aikensa_trainer.worker import local_yolo_settings, write_job


def main(directory):
    directory = Path(directory)
    path = directory / "batch.json"
    job = json.loads(path.read_text(encoding="utf-8"))
    tile_manifests = {}
    try:
        local_yolo_settings(directory)
        from ultralytics import YOLO

        model = YOLO(job["model"])
        if model.task != "detect":
            raise ValueError("Selected model is not a detection model")
        method = job.get("method", "yolo")
        if method not in {"yolo", "sahi"}:
            raise ValueError("Invalid crop inference method")
        if method == "sahi":
            import numpy as np
            from sahi import AutoDetectionModel
            from sahi.predict import get_sliced_prediction

            sliced_model = AutoDetectionModel.from_pretrained(
                model_type="ultralytics", model=model,
                confidence_threshold=job["confidence"],
                device="cuda:0" if job["device"] == "0" else "cpu")
        storage = directory.parent.parent.resolve()
        images = sorted(p for p in Path(job["source"]).rglob("*")
                        if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES
                        and storage not in p.resolve().parents)
        if not images:
            raise ValueError("No images found in source folder")
        job["status"] = "running"
        write_job(path, job)
        for image_path in images:
            with Image.open(image_path) as source:
                image = ImageOps.exif_transpose(source).convert("RGB")
                if method == "sahi":
                    result = get_sliced_prediction(
                        np.asarray(image), sliced_model, slice_width=job["slice_width"],
                        slice_height=job["slice_height"], overlap_width_ratio=job["overlap_width"],
                        overlap_height_ratio=job["overlap_height"], perform_standard_pred=True,
                        postprocess_type="GREEDYNMM", postprocess_match_metric="IOS",
                        postprocess_match_threshold=0.05, postprocess_class_agnostic=True, verbose=0)
                    boxes = [prediction.bbox.to_xyxy() for prediction in result.object_prediction_list]
                else:
                    result = model.predict(image, conf=job["confidence"], device=job["device"], verbose=False)[0]
                    boxes = result.boxes.xyxy.cpu().tolist()
                for box in boxes:
                    x1, y1 = max(0, math.floor(box[0])), max(0, math.floor(box[1]))
                    x2, y2 = min(image.width, math.ceil(box[2])), min(image.height, math.ceil(box[3]))
                    if x2 <= x1 or y2 <= y1:
                        continue
                    name = f"crop_{len(job['items']):08d}.png"
                    image.crop((x1, y1, x2, y2)).save(directory / name)
                    # Group by the original image so crops from overlapping tiles share one split.
                    job["items"].append({"file": name, "source": str(original_image(Path(image_path), tile_manifests)),
                                         "image": str(image_path), "box": [x1, y1, x2, y2], "label": None})
        job["status"] = "completed"
    except Exception as exc:
        job["status"] = "failed"
        job["error"] = f"{type(exc).__name__}: {exc}"
        traceback.print_exc()
    write_job(path, job)


if __name__ == "__main__":
    main(sys.argv[1])
