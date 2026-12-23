"""Export labeled regions as PNG images grouped by class."""

import json
import math
import re
import tempfile
from pathlib import Path, PureWindowsPath

from PIL import Image

from aikensa_trainer.dataset import orientation, original_image
from aikensa_trainer.labeling import _image_path, _validate_shapes


def export_destination(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Choose a crop export folder")
    destination = Path(value.strip()).expanduser().resolve()
    if any(path.exists() and not path.is_dir() for path in (destination, *destination.parents)):
        raise ValueError("The crop export destination must be a folder")
    return destination


def export_size(value):
    if value is None:
        return None
    if (not isinstance(value, list) or len(value) != 2 or
            any(type(dimension) is not int or dimension < 1 for dimension in value)):
        raise ValueError("Crop width and height must be positive whole numbers of pixels")
    width, height = value
    if Image.MAX_IMAGE_PIXELS is not None and width * height > Image.MAX_IMAGE_PIXELS:
        raise ValueError("Crop width and height exceed the image pixel limit")
    return width, height


def open_source(path):
    with Image.open(path) as source:
        if orientation(source) != 1:
            raise ValueError("Normalize the image EXIF orientation before labeling")
        return source.convert("RGB")


def _safe_name(name):
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(" .")
    cleaned = cleaned[:60].rstrip(" .") or "_"
    return "_" + cleaned if PureWindowsPath(cleaned).is_reserved() else cleaned


def _bounds(shape):
    points = shape["points"]
    if shape["shape_type"] == "circle":
        x, y = points[0]
        radius = math.dist(*points)
        return x - radius, y - radius, x + radius, y + radius
    xs, ys = zip(*points)
    return min(xs), min(ys), max(xs), max(ys)


class CropExport:
    def __init__(self, destination, size=None):
        self.destination = destination
        self.size = size
        self.output = None
        self.count = 0
        self.folders = {}
        self.folder_names = set()
        self.items = []
        self.tile_manifests = {}

    def _class_folder(self, label):
        if label not in self.folders:
            stem = name = _safe_name(label)
            suffix = 2
            while name.casefold() in self.folder_names:
                name = f"{stem}_{suffix}"
                suffix += 1
            folder = self.output / name
            folder.mkdir()
            self.folders[label] = folder
            self.folder_names.add(name.casefold())
        return self.folders[label]

    def _crop_box(self, shape, image):
        left, top, right, bottom = _bounds(shape)
        if self.size is not None:
            width, height = self.size
            x = math.floor((left + right - width) / 2 + 0.5)
            y = math.floor((top + bottom - height) / 2 + 0.5)
            # Pillow fills coordinates outside the source with black.
            return x, y, x + width, y + height
        return (max(0, math.floor(left)), max(0, math.floor(top)),
                min(image.width, math.ceil(right)), min(image.height, math.ceil(bottom)))

    def write_image(self, source, image, shapes):
        source = Path(source)
        stem = _safe_name(source.stem)
        original = str(original_image(source, self.tile_manifests)) if shapes else None
        for shape in shapes:
            if shape["shape_type"] not in {"rectangle", "polygon", "circle"}:
                continue
            box = self._crop_box(shape, image)
            if box[2] <= box[0] or box[3] <= box[1]:
                continue
            if self.output is None:
                self.destination.mkdir(parents=True, exist_ok=True)
                self.output = Path(tempfile.mkdtemp(prefix="crops-", dir=self.destination))
            folder = self._class_folder(shape["label"].strip())
            output = folder / f"{stem}_{self.count + 1:08d}.png"
            temporary = output.with_suffix(".tmp")
            try:
                image.crop(box).save(temporary, "PNG")
                temporary.replace(output)
            finally:
                temporary.unlink(missing_ok=True)
            self.count += 1
            self.items.append({"source": original, "label": folder.name,
                               "path": output.relative_to(self.output).as_posix()})

    def write_manifest(self):
        if self.output is not None:
            (self.output / "aikensa-classification.json").write_text(
                json.dumps({"version": 1, "items": self.items}, ensure_ascii=False), encoding="utf-8")

    def result(self):
        result = {"destination": str(self.output) if self.output else None, "crops": self.count}
        if self.size is not None:
            result["crop_size"] = self.size
        return result


def export_image(data):
    source = _image_path(data["image"])
    destination = export_destination(data.get("destination"))
    size = export_size(data.get("crop_size"))
    with open_source(source) as image:
        _validate_shapes(data["shapes"], *image.size)
        export = CropExport(destination, size)
        export.write_image(source, image, data["shapes"])
        export.write_manifest()
    return export.result()
