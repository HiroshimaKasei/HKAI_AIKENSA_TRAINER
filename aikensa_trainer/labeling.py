"""Local image browsing and loss-aware LabelMe annotation persistence."""

import base64
import hashlib
import io
import json
import math
import os
import tempfile
import threading
from pathlib import Path

from PIL import Image

from aikensa_trainer.dataset import IMAGE_SUFFIXES, box_iou, orientation, overlapping_pairs
from aikensa_trainer.worker import replace_file

SAVE_LOCK = threading.Lock()
# Set in a sidecar when a model run saved labels into it; any save from the editor removes it.
MODEL_KEY = "aikensaModelLabels"
SHAPE_COUNTS = {"rectangle": (2, 2), "point": (1, 1), "line": (2, 2),
                "linestrip": (2, None), "polyline": (2, None),
                "polygon": (3, None), "circle": (2, 2)}


def _image_path(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Select an image")
    path = Path(value).expanduser().resolve()
    if not path.is_file() or path.suffix.lower() not in IMAGE_SUFFIXES:
        raise ValueError("Select a supported image file")
    # Names first: is_file() asks the disk, which is slow for every file of a large folder.
    matches = [p for p in path.parent.iterdir() if p.stem.casefold() == path.stem.casefold()
               and p.suffix.lower() in IMAGE_SUFFIXES and p.is_file()]
    if len(matches) != 1:
        raise ValueError("Multiple images share this basename; rename them before labeling")
    return path


def browse_folder(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Select an image folder")
    path = Path(value).expanduser().resolve()
    if not path.is_dir():
        raise ValueError("Image folder does not exist")
    entries = []
    for item in sorted(path.iterdir(), key=lambda p: (not p.is_dir(), p.name.casefold())):
        if item.is_dir():
            entries.append({"name": item.name, "path": str(item), "directory": True})
        elif item.is_file() and item.suffix.lower() in IMAGE_SUFFIXES:
            sidecar = item.with_suffix(".json")
            data = _sidecar_data(sidecar)
            entries.append({"name": item.name, "path": str(item), "directory": False,
                            "labeled": sidecar.is_file(), "unchecked": MODEL_KEY in data,
                            "overlap": bool(overlapping_pairs(data.get("shapes") or []))})
    return {"folder": str(path), "parent": str(path.parent) if path.parent != path else None,
            "entries": entries}


def _sidecar_data(sidecar):
    """A sidecar's content for the explorer, or {} when there is none or it cannot be read."""
    try:
        data = json.loads(sidecar.read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) and isinstance(data.get("shapes", []), list) else {}


def _image_folder(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Select an image folder")
    root = Path(value).expanduser().resolve()
    if not root.is_dir():
        raise ValueError("Image folder does not exist")
    return root


def folder_images(value):
    """Every supported image in a folder and its subfolders, without hidden (.aikensa) folders."""
    root = _image_folder(value)
    images = []
    for path in root.rglob("*"):
        relative = path.relative_to(root).parts
        if any(part.startswith(".") for part in relative[:-1]):
            continue
        if path.is_file() and path.suffix.lower() in IMAGE_SUFFIXES and not relative[-1].startswith("."):
            images.append(path)
    return root, sorted(images, key=lambda path: str(path).casefold())


def image_count(value):
    """The images of folder_images and how many have labels, from the file names only: pages ask for this often."""
    root = _image_folder(value)
    total = labeled = 0
    for _, folders, names in os.walk(root):
        folders[:] = [name for name in folders if not name.startswith(".")]
        present = {os.path.normcase(name) for name in names}
        for name in names:
            stem, suffix = os.path.splitext(name)
            if suffix.lower() in IMAGE_SUFFIXES and not name.startswith("."):
                total += 1
                labeled += os.path.normcase(stem + ".json") in present
    return {"folder": str(root), "total": total, "labeled": labeled}


def _write_sidecar(sidecar, data):
    raw = json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False).encode("utf-8")
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(dir=sidecar.parent, prefix=".aikensa-label-",
                                         suffix=".tmp", delete=False) as stream:
            temp_path = Path(stream.name)
            stream.write(raw)
        replace_file(temp_path, sidecar)
    finally:
        if temp_path is not None and temp_path.exists():
            temp_path.unlink()
    return hashlib.sha256(raw).hexdigest()


def _same_place(a, b, width, height):
    """A suggestion would repeat an existing shape. A box already on the object counts whatever its label,
    so a model never puts a second label on an object a person or an earlier run has labeled."""
    if a["shape_type"] == "rectangle" and b["shape_type"] == "rectangle":
        return box_iou(a, b) >= 0.5
    if a["label"] != b["label"] or a["shape_type"] != b["shape_type"] or len(a["points"]) != len(b["points"]):
        return False
    limit = 0.02 * math.hypot(width, height)
    return all(math.dist(p, q) <= limit for p, q in zip(a["points"], b["points"]))


def add_model_shapes(value, shapes, *, only_unlabeled, model):
    """Save a model's shapes into an image's sidecar without asking.

    Returns "labeled" (only_unlabeled and the image already has a sidecar: nothing written), "none"
    (nothing new: no suggestions, or each repeats a shape that is already there) or "saved". Existing
    shapes are kept. An image without new shapes is never saved, so it is not marked as having no objects.
    """
    path = _image_path(value)
    with SAVE_LOCK:
        with Image.open(path) as image:
            if orientation(image) != 1:
                raise ValueError("Normalize the image EXIF orientation before labeling")
            width, height = image.size
        _validate_shapes(shapes, width, height)
        sidecar = path.with_suffix(".json")
        if only_unlabeled and sidecar.exists():
            return "labeled"
        data, _ = _read_annotation(sidecar, width, height)
        existing = data["shapes"] if data is not None else []
        new = []
        for candidate in shapes:
            if not any(_same_place(candidate, other, width, height) for other in existing + new):
                new.append(candidate)
        if not new:
            return "none"
        if data is None:
            data = {"version": "6.3.0", "flags": {}, "imagePath": path.name,
                    "imageData": None, "imageHeight": height, "imageWidth": width}
        previous = data.get(MODEL_KEY) if isinstance(data.get(MODEL_KEY), dict) else {}
        data["shapes"] = existing + new
        data[MODEL_KEY] = {"model": str(model), "added": int(previous.get("added", 0)) + len(new)}
        _write_sidecar(sidecar, data)
    return "saved"


def _image_info(path):
    with Image.open(path) as image:
        if orientation(image) != 1:
            raise ValueError("Normalize the image EXIF orientation before labeling")
        width, height = image.size
        if path.suffix.lower() in {".jpg", ".jpeg", ".png"}:
            encoded = path.read_bytes()
            mime = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
        else:
            buffer = io.BytesIO()
            image.convert("RGB").save(buffer, format="PNG")
            encoded = buffer.getvalue()
            mime = "image/png"
    return width, height, f"data:{mime};base64,{base64.b64encode(encoded).decode('ascii')}"


def _read_annotation(path, width, height):
    if not path.exists():
        return None, None
    raw = path.read_bytes()
    data = json.loads(raw.decode("utf-8-sig"))
    if not isinstance(data, dict) or not isinstance(data.get("shapes"), list):
        raise ValueError("Annotation is not a valid LabelMe object")
    if (data.get("imageWidth"), data.get("imageHeight")) != (width, height):
        raise ValueError("Annotation dimensions do not match the image")
    return data, hashlib.sha256(raw).hexdigest()


def _validate_shapes(shapes, width, height):
    if not isinstance(shapes, list):
        raise ValueError("Shapes must be a list")
    for shape in shapes:
        if not isinstance(shape, dict):
            raise ValueError("Invalid annotation shape")
        kind = shape.get("shape_type")
        if kind not in SHAPE_COUNTS or shape.get("mask") is not None:
            raise ValueError(f"Unsupported LabelMe shape or mask: {kind!r}; file was not modified")
        if not isinstance(shape.get("label"), str) or not shape["label"].strip():
            raise ValueError("Every shape needs a label")
        group = shape.get("group_id")
        if group is not None and (isinstance(group, bool) or not isinstance(group, (int, str))):
            raise ValueError("Group ID must be an integer or text")
        points = shape.get("points")
        minimum, maximum = SHAPE_COUNTS[kind]
        if not isinstance(points, list) or len(points) < minimum or (maximum and len(points) != maximum):
            raise ValueError(f"Incorrect number of points for {kind}")
        for point in points:
            if not isinstance(point, list) or len(point) != 2:
                raise ValueError("Invalid point")
            if any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v)
                   for v in point):
                raise ValueError("Invalid point coordinates")
            if not 0 <= point[0] < width or not 0 <= point[1] < height:
                raise ValueError("Point is outside the image")
        if kind in {"rectangle", "line", "circle"} and points[0] == points[1]:
            raise ValueError(f"{kind} must have non-zero size")
        if kind == "rectangle" and (points[0][0] == points[1][0] or points[0][1] == points[1][1]):
            raise ValueError("Rectangle must have non-zero width and height")


def open_image(value):
    path = _image_path(value)
    width, height, image = _image_info(path)
    data, revision = _read_annotation(path.with_suffix(".json"), width, height)
    shapes = data["shapes"] if data is not None else []
    _validate_shapes(shapes, width, height)
    return {"path": str(path), "width": width, "height": height, "image": image,
            "shapes": shapes, "revision": revision}


def thumbnail(value):
    path = _image_path(value)
    with Image.open(path) as image:
        image.thumbnail((96, 72))
        buffer = io.BytesIO()
        image.convert("RGB").save(buffer, format="JPEG", quality=75)
    return {"image": "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")}


def save_image(value, shapes, revision):
    """Save an image's annotations. shapes None removes the label file again, so the image counts as unlabeled:
    the editor's auto-save asks for it when the user removes everything from a file that auto-save itself created."""
    path = _image_path(value)
    with SAVE_LOCK:
        with Image.open(path) as image:
            if orientation(image) != 1:
                raise ValueError("Normalize the image EXIF orientation before labeling")
            width, height = image.size
        if shapes is not None:
            _validate_shapes(shapes, width, height)
        sidecar = path.with_suffix(".json")
        data, current_revision = _read_annotation(sidecar, width, height)
        if revision != current_revision:
            raise ValueError("Annotation changed on disk; reload before saving")
        if shapes is None:
            sidecar.unlink(missing_ok=True)
            return {"revision": None, "sidecar": str(sidecar)}
        if data is None:
            data = {"version": "6.3.0", "flags": {}, "imagePath": path.name,
                    "imageData": None, "imageHeight": height, "imageWidth": width}
        data["shapes"] = shapes
        data.pop(MODEL_KEY, None)  # Saved by a person: the model's labels count as checked.
        revision = _write_sidecar(sidecar, data)
    return {"revision": revision, "sidecar": str(sidecar)}
