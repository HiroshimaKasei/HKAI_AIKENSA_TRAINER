"""Project creation and non-destructive image import."""

import json
import os
import shutil
import threading
from pathlib import Path

from aikensa_trainer.dataset import IMAGE_SUFFIXES
from aikensa_trainer.training import project_root

IMPORT_LOCK = threading.Lock()
RESERVED_NAMES = {"CON", "PRN", "AUX", "NUL", *(f"COM{i}" for i in range(1, 10)),
                  *(f"LPT{i}" for i in range(1, 10))}


def create_project(parent, name):
    if not isinstance(parent, str) or not parent.strip():
        raise ValueError("Choose an existing parent folder")
    parent = Path(parent).expanduser().resolve()
    if not parent.is_dir():
        raise ValueError("Choose an existing parent folder")
    if (not isinstance(name, str) or not name or name in {".", ".."} or
            name != name.strip() or name.endswith(".") or
            any(c in '<>:"/\\|?*' or ord(c) < 32 for c in name) or
            name.split(".")[0].upper() in RESERVED_NAMES):
        raise ValueError("Enter a valid Windows folder name for the project")
    root = parent / name
    try:
        root.mkdir()
    except FileExistsError as exc:
        raise ValueError("A project folder with this name already exists") from exc
    (root / "images").mkdir()
    (root / ".aikensa").mkdir()
    with (root / ".aikensa" / "project.json").open("x", encoding="utf-8") as stream:
        json.dump({"name": name, "version": 1}, stream, ensure_ascii=False, indent=2)
    return {"project": str(root), "images": str(root / "images")}


def import_images(project, source):
    root = project_root(project)
    if not isinstance(source, str) or not source.strip():
        raise ValueError("Choose an existing source image folder")
    source = Path(source).expanduser().resolve()
    if not source.is_dir():
        raise ValueError("Choose an existing source image folder")
    image_folder = root / "images"
    if image_folder.is_symlink():
        raise ValueError("The project images folder cannot be a symbolic link")
    destination = image_folder.resolve()
    if source == destination or source in destination.parents or destination in source.parents:
        raise ValueError("Source and project images folder must not overlap")

    def raise_walk_error(error):
        raise error

    with IMPORT_LOCK:
        inputs = []
        targets = set()
        stems = set()
        for folder, _, files in os.walk(source, onerror=raise_walk_error):
            for name in sorted(files, key=str.casefold):
                path = Path(folder) / name
                if path.suffix.lower() not in IMAGE_SUFFIXES:
                    continue
                relative = path.relative_to(source)
                target = destination / relative
                if destination not in target.resolve().parents:
                    raise ValueError(f"Import target escapes the project images folder: {relative}")
                name_key = str(relative).casefold()
                stem_key = (str(relative.parent).casefold(), relative.stem.casefold())
                if name_key in targets or stem_key in stems:
                    raise ValueError(f"Imported images have conflicting names: {relative}")
                targets.add(name_key)
                stems.add(stem_key)
                if target.parent.exists():
                    if any(item.stem.casefold() == target.stem.casefold() and
                           (item.suffix.lower() in IMAGE_SUFFIXES or item.suffix.lower() == ".json")
                           for item in target.parent.iterdir() if item.is_file()):
                        raise ValueError(f"An image or annotation with this name already exists: {relative}")
                inputs.append((path, target))
        if not inputs:
            raise ValueError("No supported images found in the selected folder")
        copied = []
        try:
            for path, target in inputs:
                target.parent.mkdir(parents=True, exist_ok=True)
                with path.open("rb") as src, target.open("xb") as dst:
                    copied.append(target)
                    shutil.copyfileobj(src, dst)
        except OSError:
            for target in reversed(copied):
                target.unlink()
            raise
    return {"images": str(destination), "count": len(inputs)}
