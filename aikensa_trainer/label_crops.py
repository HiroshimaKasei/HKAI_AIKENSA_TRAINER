"""Export labeled regions as PNG images grouped by class."""

import math
import re
import tempfile
from pathlib import Path, PureWindowsPath

from PIL import Image

from aikensa_trainer.labeling import _image_path, _validate_shapes


def export_destination(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Choose a crop export folder")
    destination = Path(value.strip()).expanduser().resolve()
    if any(path.exists() and not path.is_dir() for path in (destination, *destination.parents)):
        raise ValueError("The crop export destination must be a folder")
    return destination


def open_source(path):
    with Image.open(path) as source:
        if source.getexif().get(274, 1) != 1:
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
    def __init__(self, destination):
        self.destination = destination
        self.output = None
        self.count = 0
        self.folders = {}
        self.folder_names = set()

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

    def write_image(self, source, image, shapes):
        stem = _safe_name(Path(source).stem)
        for shape in shapes:
            if shape["shape_type"] not in {"rectangle", "polygon", "circle"}:
                continue
            left, top, right, bottom = _bounds(shape)
            box = (max(0, math.floor(left)), max(0, math.floor(top)),
                   min(image.width, math.ceil(right)), min(image.height, math.ceil(bottom)))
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

    def result(self):
        return {"destination": str(self.output) if self.output else None, "crops": self.count}


def export_image(data):
    source = _image_path(data["image"])
    destination = export_destination(data.get("destination"))
    with open_source(source) as image:
        _validate_shapes(data["shapes"], *image.size)
        export = CropExport(destination)
        export.write_image(source, image, data["shapes"])
    return export.result()
