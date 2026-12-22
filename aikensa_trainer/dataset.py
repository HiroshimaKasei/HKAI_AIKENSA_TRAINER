"""Convert LabelMe detection or pose annotations into a YOLO dataset."""

import json
import math
import random
from collections import Counter
from pathlib import Path

from PIL import Image, ImageOps


# Pose boxes are not drawn: they enclose the keypoints plus this fraction of the image size per side.
DEFAULT_BOX_PADDING = 0.03
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff"}


def _box(points, width, height, padding):
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    x1 = max(0.0, min(xs) - width * padding)
    y1 = max(0.0, min(ys) - height * padding)
    x2 = min(float(width), max(xs) + width * padding)
    y2 = min(float(height), max(ys) + height * padding)
    if x2 <= x1 or y2 <= y1:
        raise ValueError("Annotation has a zero-area bounding box")
    return x1, y1, x2, y2


def _load_pair(path, task, classes, keypoints, box_padding=DEFAULT_BOX_PADDING, rename=None):
    data = json.loads(path.read_text(encoding="utf-8"))
    candidates = [p for p in path.parent.iterdir()
                  if p.is_file() and p.stem == path.stem
                  and p.suffix.lower() in IMAGE_SUFFIXES]
    if len(candidates) != 1:
        raise ValueError(f"{path}: expected exactly one matching image, found {len(candidates)}")
    image_path = candidates[0]
    with Image.open(image_path) as image:
        width, height = image.size
        if image.getexif().get(274, 1) != 1:
            raise ValueError(f"{image_path}: normalize EXIF orientation before importing")
    if (data.get("imageWidth"), data.get("imageHeight")) != (width, height):
        raise ValueError(f"{path}: annotation dimensions do not match the image")
    objects = []
    groups = {}
    for shape in data.get("shapes", []):
        label = shape.get("label")
        label = (rename or {}).get(label, label)
        if label not in classes:
            raise ValueError(f"{path}: unknown class {label!r}")
        raw_points = shape.get("points", [])
        try:
            points = [(float(p[0]), float(p[1])) for p in raw_points if len(p) == 2]
        except (TypeError, ValueError, IndexError) as exc:
            raise ValueError(f"{path}: invalid points") from exc
        if len(points) != len(raw_points) or not points:
            raise ValueError(f"{path}: invalid points")
        if any(not math.isfinite(x) or not math.isfinite(y) or
               x < 0 or y < 0 or x >= width or y >= height for x, y in points):
            raise ValueError(f"{path}: point outside image")
        kind = shape.get("shape_type")
        class_id = classes.index(label)
        if task == "detect":
            if kind != "rectangle" or len(points) != 2:
                raise ValueError(f"{path}: detection requires two-point rectangles")
            objects.append((class_id, _box(points, width, height, 0), []))
        elif kind == "point" and len(points) == 1:
            if keypoints == 1:
                objects.append((class_id, _box(points, width, height, box_padding), points))
            else:
                group = shape.get("group_id")
                if group is None:
                    raise ValueError(f"{path}: multi-point annotations need group_id or a line")
                groups.setdefault((class_id, group), []).extend(points)
        elif kind in {"line", "linestrip", "polyline"} and len(points) == keypoints:
            objects.append((class_id, _box(points, width, height, box_padding), points))
        else:
            raise ValueError(f"{path}: unsupported pose shape or incorrect point count")
    for (class_id, _), points in groups.items():
        if len(points) != keypoints:
            raise ValueError(f"{path}: grouped points do not match keypoint count")
        points.sort(key=lambda p: (p[0], p[1]))
        objects.append((class_id, _box(points, width, height, box_padding), points))
    return image_path, width, height, objects


def tile_starts(length, size, overlap):
    if size >= length:
        return [0]
    step = max(1, int(size * (1 - overlap)))
    starts = list(range(0, length - size + 1, step))
    if starts[-1] != length - size:
        starts.append(length - size)
    return starts


def original_image(image, manifests):
    """Find the source of an AIKENSA tile for grouping and re-tiling."""
    image = image.resolve()
    if image.parent.name != "images":
        return image
    path = image.parent.parent / ".aikensa" / "image-tiles.json"
    if path not in manifests:
        if path.is_file():
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict) or not isinstance(data.get("tiles"), dict):
                raise ValueError(f"Invalid image tile manifest: {path}")
            manifests[path] = data["tiles"]
        else:
            manifests[path] = {}
    tiles = manifests[path]
    if image.name not in tiles:
        return image
    entry = tiles[image.name]
    if not isinstance(entry, dict) or not isinstance(entry.get("original"), str) or not entry["original"]:
        raise ValueError(f"Missing tile source for {image.name}: {path}")
    return Path(entry["original"])


def _tile_labels(objects, x, y, width, height):
    rows = []
    included = set()
    for index, (class_id, (x1, y1, x2, y2), points) in enumerate(objects):
        intersects = x1 < x + width and x2 > x and y1 < y + height and y2 > y
        contained = x1 >= x and y1 >= y and x2 <= x + width and y2 <= y + height
        if intersects and not contained:
            return None
        if not contained:
            continue
        values = [class_id, ((x1 + x2) / 2 - x) / width,
                  ((y1 + y2) / 2 - y) / height, (x2 - x1) / width,
                  (y2 - y1) / height]
        for px, py in points:
            values.extend(((px - x) / width, (py - y) / height, 2))
        rows.append(" ".join(str(v) if isinstance(v, int) else f"{v:.6f}" for v in values))
        included.add(index)
    return rows, included


def annotation_paths(source, excluded_dir=None):
    source = Path(source).resolve()
    if not source.is_dir():
        raise ValueError("Source must be an existing directory")
    excluded = Path(excluded_dir).resolve() if excluded_dir else None
    return sorted(path for path in source.rglob("*.json")
                  if excluded is None or (path.resolve() != excluded and excluded not in path.resolve().parents))


def _rect(shape):
    (x1, y1), (x2, y2) = shape["points"]
    return min(x1, x2), min(y1, y2), max(x1, x2), max(y1, y2)


def box_iou(a, b):
    """Intersection over union of two LabelMe rectangles."""
    a, b = _rect(a), _rect(b)
    inter = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


def overlapping_pairs(shapes, minimum=0.5):
    """Index pairs of rectangles that cover the same object (IoU >= minimum), whatever their labels.

    The same object labeled twice gives two ground-truth boxes, so one always counts as missed, and two
    different labels on one object teach the model that it is both.
    """
    boxes = [(index, shape) for index, shape in enumerate(shapes)
             if isinstance(shape, dict) and shape.get("shape_type") == "rectangle"
             and isinstance(shape.get("points"), list) and len(shape["points"]) == 2]
    return [(a, b) for at, (a, first) in enumerate(boxes) for b, second in boxes[at + 1:]
            if box_iou(first, second) >= minimum]


def label_summary(source, excluded_dir=None):
    paths = annotation_paths(source, excluded_dir)
    labels, unchecked, overlapping = Counter(), 0, 0
    for path in paths:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        if not isinstance(data, dict) or not isinstance(data.get("shapes"), list):
            raise ValueError(f"{path}: invalid annotation file")
        unchecked += "aikensaModelLabels" in data  # labeling.MODEL_KEY: saved by a model, not yet by a person
        overlapping += bool(overlapping_pairs(data["shapes"]))
        for shape in data["shapes"]:
            if not isinstance(shape, dict) or not isinstance(shape.get("label"), str) or not shape["label"].strip():
                raise ValueError(f"{path}: every annotation needs a label")
            if "," in shape["label"]:
                raise ValueError(f"{path}: commas are not supported in class names")
            labels[shape["label"]] += 1
    return {"images": len(paths), "classes": sorted(labels), "labels": dict(labels),
            "unchecked": unchecked, "overlapping": overlapping}


def export_labelme(source, destination, task, classes, keypoints=1,
                   validation_fraction=0.1, seed=42, tile_size=None, overlap=0.2,
                   test_fraction=0.0, excluded_dir=None, box_padding=DEFAULT_BOX_PADDING, rename=None):
    """Write a new YOLO dataset, splitting source images before tiling."""
    source, destination = Path(source).resolve(), Path(destination).resolve()
    if not source.is_dir():
        raise ValueError("Source must be an existing directory")
    if destination.exists():
        raise ValueError("Destination already exists; choose a new dataset directory")
    excluded = Path(excluded_dir).resolve() if excluded_dir else None
    if (source == destination or source in destination.parents) and not (
            excluded is not None and excluded != source and excluded not in source.parents
            and (destination == excluded or excluded in destination.parents)):
        raise ValueError("Destination must be outside the source directory")
    if task not in {"detect", "pose"}:
        raise ValueError("Task must be detect or pose")
    if not classes or any(not isinstance(c, str) or not c.strip() for c in classes) or len(set(classes)) != len(classes):
        raise ValueError("Classes must be unique non-empty strings")
    if not isinstance(keypoints, int) or keypoints < 1:
        raise ValueError("Keypoint count must be a positive integer")
    if not 0 < validation_fraction < 1 or not 0 <= test_fraction < 1 or validation_fraction + test_fraction >= 1:
        raise ValueError("Train and validation fractions must be positive; test may be zero")
    if tile_size is not None and (not isinstance(tile_size, int) or tile_size < 1):
        raise ValueError("Tile size must be a positive integer")
    if not 0 <= overlap < 1:
        raise ValueError("Overlap must be at least zero and less than one")
    if (isinstance(box_padding, bool) or not isinstance(box_padding, (int, float))
            or not math.isfinite(box_padding) or not 0 < box_padding <= 0.5):
        raise ValueError("Keypoint box padding must be more than 0% and at most 50% of the image size")
    paths = annotation_paths(source, excluded)
    minimum_sources = 3 if test_fraction else 2
    if len(paths) < minimum_sources:
        raise ValueError("At least two labeled source images are needed, or three when using a test split")
    pairs = [_load_pair(path, task, classes, keypoints, box_padding, rename) for path in paths]
    by_source, manifests = {}, {}
    for index, (image, _, _, _) in enumerate(pairs):
        by_source.setdefault(original_image(image, manifests), []).append(index)
    order = list(by_source.values())
    if len(order) < minimum_sources:
        raise ValueError("At least two labeled source images are needed, or three when using a test split")
    random.Random(seed).shuffle(order)
    val_count = max(1, round(len(order) * validation_fraction))
    test_count = max(1, round(len(order) * test_fraction)) if test_fraction else 0
    if not test_fraction:
        val_count = min(len(order) - 1, val_count)
    if val_count + test_count >= len(order):
        raise ValueError("Not enough labeled images for the requested train, validation and test splits")
    validation = {index for group in order[:val_count] for index in group}
    test = {index for group in order[val_count:val_count + test_count] for index in group}
    counts = {"train": 0, "val": 0, "discarded_partial_tiles": 0}
    positive = {"train": 0, "val": 0}
    if test_fraction:
        counts["test"] = positive["test"] = 0
    plans = []
    for index, (image_path, width, height, objects) in enumerate(pairs):
        split = "val" if index in validation else "test" if index in test else "train"
        size = tile_size or max(width, height)
        tw, th = min(size, width), min(size, height)
        tiles = []
        seen = set()
        for y in tile_starts(height, th, overlap):
            for x in tile_starts(width, tw, overlap):
                result = _tile_labels(objects, x, y, tw, th)
                if result is None:
                    counts["discarded_partial_tiles"] += 1
                    continue
                labels, included = result
                tiles.append((x, y, labels))
                seen.update(included)
                counts[split] += 1
                positive[split] += len(labels)
        if len(seen) != len(objects):
            raise ValueError(f"{image_path}: tiling loses annotations; choose a larger tile or more overlap")
        plans.append((index, image_path, split, tw, th, tiles))
    splits = ("train", "val", "test") if test_fraction else ("train", "val")
    if any(not counts[split] or not positive[split] for split in splits):
        raise ValueError(f"Each requested split needs images and positive annotations: {counts}, positives: {positive}")
    destination.mkdir(parents=True)
    for split in splits:
        (destination / "images" / split).mkdir(parents=True)
        (destination / "labels" / split).mkdir(parents=True)
    for index, image_path, split, tw, th, tiles in plans:
        with Image.open(image_path) as image:
            image = ImageOps.exif_transpose(image).convert("RGB")
            for x, y, labels in tiles:
                name = f"image_{index:06d}_x{x}_y{y}"
                image.crop((x, y, x + tw, y + th)).save(
                    destination / "images" / split / (name + ".png"))
                (destination / "labels" / split / (name + ".txt")).write_text(
                    "\n".join(labels) + ("\n" if labels else ""), encoding="utf-8")
    config = {"path": str(destination), "train": "images/train", "val": "images/val",
              "names": {i: name for i, name in enumerate(classes)}}
    if test_fraction:
        config["test"] = "images/test"
    if task == "pose":
        config["kpt_shape"] = [keypoints, 3]
        config["flip_idx"] = list(range(keypoints))
    # JSON is a subset of YAML and avoids a second serialization dependency.
    (destination / "dataset.yaml").write_text(json.dumps(config, indent=2), encoding="utf-8")
    manifest = {"source": str(source), "task": task, "classes": classes, **({"renamed": rename} if rename else {}),
                "keypoints": keypoints if task == "pose" else None,
                "seed": seed, "validation_fraction": validation_fraction, "test_fraction": test_fraction,
                "tile_size": tile_size, "overlap": overlap, "counts": counts,
                "box_padding": box_padding if task == "pose" else None,
                "validation_sources": [str(paths[i].relative_to(source)) for i in sorted(validation)],
                "test_sources": [str(paths[i].relative_to(source)) for i in sorted(test)]}
    (destination / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return counts
