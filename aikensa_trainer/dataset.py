"""Convert LabelMe detection or pose annotations into a YOLO dataset."""

import fnmatch
import hashlib
import json
import math
import os
import re
import shutil
from collections import Counter
from pathlib import Path

from PIL import Image, ImageOps


# Pose boxes are not drawn: they enclose the keypoints plus this fraction of the image size per side.
DEFAULT_BOX_PADDING = 0.03
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff"}
LINE_SHAPES = {"line", "linestrip", "polyline"}


def orientation(image):
    """EXIF orientation of an image that was just opened (1 = upright), without decoding its pixels.

    A PNG may also hold EXIF after its pixels, so Pillow decodes the whole picture when there is none before
    them. The chunk headers already show whether anything follows.
    """
    if image.format == "PNG" and image.fp is not None and not image.is_animated:
        position = image.fp.tell()
        image.fp.seek(image.tile[0][2] - 8)
        while len(head := image.fp.read(8)) == 8 and head[4:] == b"IDAT":
            image.fp.seek(int.from_bytes(head[:4], "big") + 4, os.SEEK_CUR)
        image.fp.seek(position)
        if len(head) < 8 or head[4:] == b"IEND":
            return Image.Image.getexif(image).get(274, 1)
    return image.getexif().get(274, 1)


def _images_by_stem(folder):
    """Image files of one folder by name without suffix, from a single listing."""
    images = {}
    with os.scandir(folder) as entries:
        for entry in entries:
            path = Path(entry.path)
            if path.suffix.lower() in IMAGE_SUFFIXES and entry.is_file():
                images.setdefault(path.stem, []).append(path)
    return images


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


def _direction(points):
    """Which way the points of an object run: right or left, down or up, or None when they go back and forth."""
    xs, ys = map(list, zip(*points))
    level = max(xs) - min(xs) > max(ys) - min(ys)
    values, onward, back = (xs, "right", "left") if level else (ys, "down", "up")
    return onward if values == sorted(values) else back if values == sorted(values, reverse=True) else None


def _load_pair(path, task, classes, keypoints, box_padding=DEFAULT_BOX_PADDING, rename=None, listings=None):
    data = json.loads(path.read_text(encoding="utf-8"))
    listings = {} if listings is None else listings
    if path.parent not in listings:
        listings[path.parent] = _images_by_stem(path.parent)
    candidates = listings[path.parent].get(path.stem, [])
    if len(candidates) != 1:
        raise ValueError(f"{path}: expected exactly one matching image, found {len(candidates)}")
    image_path = candidates[0]
    with Image.open(image_path) as image:
        width, height = image.size
        if orientation(image) != 1:
            raise ValueError(f"{image_path}: normalize EXIF orientation before importing")
    if (data.get("imageWidth"), data.get("imageHeight")) != (width, height):
        raise ValueError(f"{path}: annotation dimensions do not match the image")
    objects = []
    groups = {}
    directions = Counter()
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
        elif kind in LINE_SHAPES and len(points) == keypoints:
            objects.append((class_id, _box(points, width, height, box_padding), points))
            directions["line", _direction(points)] += 1
        elif kind in LINE_SHAPES:
            raise ValueError(f"{path}: a line has {len(points)} points, but keypoints per instance is {keypoints}")
        else:
            raise ValueError(f"{path}: unsupported pose shape {kind!r}; use points or lines")
    for (class_id, group), points in groups.items():
        if len(points) != keypoints:
            raise ValueError(f"{path}: point group {group} has {len(points)} points, "
                             f"but keypoints per instance is {keypoints}")
        points.sort(key=lambda p: (p[0], p[1]))
        objects.append((class_id, _box(points, width, height, box_padding), points))
        directions["group", _direction(points)] += 1
    return image_path, width, height, objects, directions


def _flip_orders(directions, keypoints):
    """The keypoint order of a flipped image per kind of flip, and how many lines were drawn against the others.

    Ultralytics reorders the points of a flipped image with such a table. Where the order names the place of a
    point (first = left end), it must be reversed, or mirrored images teach the two ends swapped. Grouped points
    are always sorted from left to right; lines keep the direction in which they were drawn, so nearly all of
    them must agree. Points that run from top to bottom keep their order in a mirrored image, but are reversed
    when the image is turned upside down.
    """
    lines = sum(count for (kind, _), count in directions.items() if kind == "line")
    groups = sum(directions.values()) - lines
    right, left = directions["line", "right"], directions["line", "left"]
    against = left if groups else min(right, left)
    along = right if groups else max(right, left)
    reverse = lines + groups > 0 and along >= 0.9 * lines and (not groups or directions["group", "right"] > groups / 2)
    upright = max(sum(directions[kind, way] for kind in ("line", "group")) for way in ("down", "up"))
    turn = lines + groups > 0 and upright >= 0.9 * (lines + groups)
    kept = list(range(keypoints))
    return {"horizontal": kept[::-1] if reverse else kept, "vertical": kept[::-1] if turn else kept}, against


def _chosen_order(orders, horizontal, vertical):
    """The table for the flips that are used. Ultralytics has only one, for both kinds."""
    used = [orders[name] for name, on in (("horizontal", horizontal), ("vertical", vertical)) if on]
    if len(used) == 2 and used[0] != used[1]:
        raise ValueError("The keypoints of these labels all run the same way, so horizontal and vertical flips cannot be "
                         "combined: one of them would swap the ends. Set the vertical flip to 0% and start again")
    return used[0] if used else orders["horizontal"]


def check_flips(dataset, horizontal, vertical):
    """Refuse flips that would swap the keypoints of a dataset that this app prepared earlier."""
    dataset = Path(dataset)
    manifest = dataset.with_name("manifest.json")
    if not dataset.is_file() or not manifest.is_file():
        return
    data = json.loads(manifest.read_text(encoding="utf-8"))
    orders = data.get("flip_orders") if isinstance(data, dict) else None
    if not orders:
        return
    import yaml

    if (horizontal or vertical) and (yaml.safe_load(dataset.read_text(encoding="utf-8")).get("flip_idx")
                                     != _chosen_order(orders, horizontal, vertical)):
        raise ValueError("This dataset was prepared for other flips, so these would swap the ends of its keypoints. "
                         "Set the vertical flip to 0%, or train from the labeled images")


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
    # Images imported with their subfolders lie deeper: images/images/tile.png after importing a task's folder.
    for folder in image.parents:
        if folder.name != "images":
            continue
        path = folder.parent / ".aikensa" / "image-tiles.json"
        if path not in manifests:
            if path.is_file():
                data = json.loads(path.read_text(encoding="utf-8"))
                if not isinstance(data, dict) or not isinstance(data.get("tiles"), dict):
                    raise ValueError(f"Invalid image tile manifest: {path}")
                manifests[path] = data["tiles"]
            else:
                manifests[path] = {}
        entry = manifests[path].get(image.relative_to(folder).as_posix())
        if entry is None:
            continue
        if not isinstance(entry, dict) or not isinstance(entry.get("original"), str) or not entry["original"]:
            raise ValueError(f"Missing tile source for {image.name}: {path}")
        return Path(entry["original"])
    return image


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


def split_order(sources, seed=42):
    """Source images in the order in which they are held back for validation.

    Ordered by a hash of their file names, images keep their side when others are added; only the few at the
    border can move, because the number of validation images is exact. Shuffling the list would move many images
    a model was already trained on into validation. Only the name counts: the folder changes when a project is
    moved, and paths of a dataset from Windows keep their backslashes on Linux. Images with the same name, such
    as part_01/left.png and part_02/left.png, are told apart by as many of their folders as it takes; by the
    name alone they would all go to the same side.
    """
    parts = {source: re.split(r"[\\/]", str(source)) for source in sources}
    names, depth = {}, 1
    while len(names) < len(parts):
        tails = {source: "/".join(items[-depth:]) for source, items in parts.items() if source not in names}
        shared = Counter(tails.values())
        names.update((source, tail) for source, tail in tails.items()
                     if shared[tail] == 1 or depth >= len(parts[source]))
        depth += 1
    return sorted(parts, key=lambda source: (
        hashlib.sha256(f"{seed}:{names[source]}".encode("utf-8", "surrogatepass")).digest(), str(source)))


def annotation_paths(source, excluded_dir=None):
    source = Path(source).resolve()
    if not source.is_dir():
        raise ValueError("Source must be an existing directory")
    excluded = Path(excluded_dir).resolve() if excluded_dir else None
    found = []
    for folder, subfolders, files in os.walk(source):
        folder = Path(folder)
        if excluded is not None and (folder == excluded or excluded in folder.parents):
            subfolders.clear()
            continue
        found.extend(folder / name for name in files if fnmatch.fnmatch(name, "*.json"))
    return sorted(found)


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


def _points_per_object(shapes):
    """How many keypoint objects have how many points: a line is one object, single points belong to their group."""
    counts, groups = Counter(), Counter()
    for shape in shapes:
        kind, points = shape.get("shape_type"), shape.get("points")
        if kind == "point" and shape.get("group_id") is not None:
            groups[shape["label"], shape["group_id"]] += 1
        elif kind == "point":
            counts[1] += 1
        elif kind in LINE_SHAPES and isinstance(points, list):
            counts[len(points)] += 1
    counts.update(groups.values())
    return counts


def label_summary(source, excluded_dir=None):
    paths = annotation_paths(source, excluded_dir)
    labels, keypoints, examples, unchecked, overlapping = Counter(), Counter(), {}, 0, 0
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
            names = examples.setdefault(shape["label"], [])
            if len(names) < 3 and path.stem not in names:
                names.append(path.stem)
        keypoints.update(_points_per_object(data["shapes"]))
    return {"images": len(paths), "classes": sorted(labels), "labels": dict(labels),
            "unchecked": unchecked, "overlapping": overlapping, "keypoints": dict(keypoints),
            "examples": examples}


def _cover_classes(order, split, carried):
    """Move single source images so that every class is both trained and validated, where it has enough images.

    A class without validation images is left out of the scores, so they would look perfect without it. An image
    is moved only if no class on it loses its last image on the side it leaves; the test images stay.
    """
    def on(label, side):
        return [source for source in order if split[source] == side and label in carried[source]]

    for label in sorted(set().union(*carried.values())):
        for start, end in (("train", "val"), ("val", "train")):
            if on(label, end):
                continue
            # The image nearest to the other side, so that few images change sides when others are added.
            for source in on(label, start)[::1 if end == "val" else -1]:
                if all(len(on(other, start)) > 1 for other in carried[source]):
                    split[source] = end
                    break


def export_labelme(source, destination, task, classes, keypoints=1,
                   validation_fraction=0.1, seed=42, tile_size=None, overlap=0.2,
                   test_fraction=0.0, excluded_dir=None, box_padding=DEFAULT_BOX_PADDING, rename=None,
                   horizontal_flip=True, vertical_flip=False):
    """Write a new YOLO dataset, splitting source images before tiling.

    horizontal_flip, vertical_flip: the flips the dataset will be trained with. They decide the order of the
    keypoints in a flipped image, and some orders do not allow both.
    """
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
    listings = {}
    pairs = [_load_pair(path, task, classes, keypoints, box_padding, rename, listings) for path in paths]
    if task == "pose":
        flip_orders, against = _flip_orders(sum((pair[4] for pair in pairs), Counter()), keypoints)
        flip_order = _chosen_order(flip_orders, horizontal_flip, vertical_flip)
    by_source, manifests = {}, {}
    for index, (image, *_) in enumerate(pairs):
        by_source.setdefault(original_image(image, manifests), []).append(index)
    order = split_order(by_source, seed)
    if len(order) < minimum_sources:
        raise ValueError("At least two labeled source images are needed, or three when using a test split")
    val_count = max(1, round(len(order) * validation_fraction))
    test_count = max(1, round(len(order) * test_fraction)) if test_fraction else 0
    if not test_fraction:
        val_count = min(len(order) - 1, val_count)
    if val_count + test_count >= len(order):
        raise ValueError("Not enough labeled images for the requested train, validation and test splits")
    split_of = {source: "val" if at < val_count else "test" if at < val_count + test_count else "train"
                for at, source in enumerate(order)}
    carried = {source: {item[0] for index in group for item in pairs[index][3]} for source, group in by_source.items()}
    _cover_classes(order, split_of, carried)
    validation, test = ({index for source, group in by_source.items() if split_of[source] == side for index in group}
                        for side in ("val", "test"))
    counts = {"train": 0, "val": 0, "discarded_partial_tiles": 0}
    positive = {"train": 0, "val": 0}
    if test_fraction:
        counts["test"] = positive["test"] = 0
    plans = []
    for index, (image_path, width, height, objects, _) in enumerate(pairs):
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
    validated = set().union(*(carried[source] for source in order if split_of[source] == "val"))
    if len(validated) < len(classes):
        counts["val_missing"] = [name for class_id, name in enumerate(classes) if class_id not in validated]
    if task == "pose" and keypoints > 1:
        counts["flip_idx"] = flip_order
        if against:
            counts["lines_against"] = against
    destination.mkdir(parents=True)
    for split in splits:
        (destination / "images" / split).mkdir(parents=True)
        (destination / "labels" / split).mkdir(parents=True)
    for index, image_path, split, tw, th, tiles in plans:
        with Image.open(image_path) as image:
            # A PNG that is used whole is copied: encoding it again takes far longer and changes no pixel.
            whole = image.format == "PNG" and image.mode in {"RGB", "L"} and (tw, th) == image.size
            if whole:
                try:
                    image.verify()  # nothing decodes the pixels here, so a cut-off file would go unnoticed
                except (OSError, SyntaxError) as exc:
                    raise ValueError(f"{image_path}: the image file is damaged ({exc})") from exc
            else:
                image = ImageOps.exif_transpose(image).convert("RGB")
            for x, y, labels in tiles:
                name = f"image_{index:06d}_x{x}_y{y}"
                target = destination / "images" / split / (name + ".png")
                if whole:
                    shutil.copyfile(image_path, target)
                else:
                    image.crop((x, y, x + tw, y + th)).save(target)
                (destination / "labels" / split / (name + ".txt")).write_text(
                    "\n".join(labels) + ("\n" if labels else ""), encoding="utf-8")
    config = {"path": str(destination), "train": "images/train", "val": "images/val",
              "names": {i: name for i, name in enumerate(classes)}}
    if test_fraction:
        config["test"] = "images/test"
    if task == "pose":
        config["kpt_shape"] = [keypoints, 3]
        config["flip_idx"] = flip_order
    # JSON is a subset of YAML and avoids a second serialization dependency.
    (destination / "dataset.yaml").write_text(json.dumps(config, indent=2), encoding="utf-8")
    manifest = {"source": str(source), "task": task, "classes": classes, **({"renamed": rename} if rename else {}),
                "keypoints": keypoints if task == "pose" else None,
                "seed": seed, "validation_fraction": validation_fraction, "test_fraction": test_fraction,
                "tile_size": tile_size, "overlap": overlap, "counts": counts,
                "box_padding": box_padding if task == "pose" else None,
                **({"flip_orders": flip_orders} if task == "pose" else {}),
                "validation_sources": [str(paths[i].relative_to(source)) for i in sorted(validation)],
                "test_sources": [str(paths[i].relative_to(source)) for i in sorted(test)]}
    (destination / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return counts
