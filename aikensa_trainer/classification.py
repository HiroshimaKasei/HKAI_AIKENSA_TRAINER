"""Organize reviewed images and prepare source-separated classification datasets."""

import json
import random
import re
import shutil
import uuid
from pathlib import Path

from PIL import Image

from aikensa_trainer import crops
from aikensa_trainer.dataset import IMAGE_SUFFIXES
from aikensa_trainer.projects import RESERVED_NAMES
from aikensa_trainer.training import project_root


def _class_name(name):
    if (not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,60}", name)
            or name == "__discard__" or name.upper() in RESERVED_NAMES):
        raise ValueError(f"Invalid classification class name: {name!r}")
    return name


def assign(project, batch, item, label):
    if label is not None and label != "__discard__":
        _class_name(label)
    crops.assign(project, batch, item, label)


def import_images(project, source):
    root = project_root(project)
    if not isinstance(source, str) or not source.strip():
        raise ValueError("Choose an image folder to import")
    source = Path(source).expanduser().resolve()
    if not source.is_dir():
        raise ValueError("Choose an existing image folder")
    storage = (root / ".aikensa").resolve()
    if source == storage or storage in source.parents:
        raise ValueError("Choose a folder outside the workspace storage")
    images = sorted(p for p in source.rglob("*")
                    if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES
                    and source in p.resolve().parents and storage not in p.resolve().parents)
    if not images:
        raise ValueError("No supported images found in the selected folder")
    batch = uuid.uuid4().hex
    directory = root / ".aikensa" / "crops" / batch
    directory.mkdir(parents=True)
    try:
        items = []
        for i, image in enumerate(images):
            with Image.open(image) as opened:
                opened.verify()
            name = f"image_{i:08d}{image.suffix.lower()}"
            shutil.copy2(image, directory / name)
            items.append({"file": name, "source": str(image.resolve()), "label": None})
        data = {"id": batch, "source": str(source), "method": "import",
                "status": "completed", "items": items}
        (directory / "batch.json").write_text(json.dumps(data, indent=2), encoding="utf-8")
    except Exception:
        shutil.rmtree(directory)
        raise
    return {"id": batch, "count": len(items)}


def _destination(project, kind, value):
    root = project_root(project)
    if value and not isinstance(value, str):
        raise ValueError("Invalid output folder")
    return (Path(value).expanduser().resolve() if value and value.strip()
            else root / "classification" / kind / uuid.uuid4().hex)


def export_organized(project, destination=""):
    target = _destination(project, "organized", destination)
    items = []
    unreviewed = 0
    labels = {}
    for batch in crops.list_batches(project):
        if batch["status"] != "completed":
            continue
        directory = crops.batch_path(project, batch["id"])
        if target == directory or directory in target.parents:
            raise ValueError("Choose an output folder outside crop batches")
        for item in batch["items"]:
            label = item.get("label")
            if not label:
                unreviewed += 1
                continue
            if label == "__discard__":
                continue
            _class_name(label)
            if label.casefold() in labels and labels[label.casefold()] != label:
                raise ValueError("Class names cannot differ only by case")
            labels[label.casefold()] = label
            filename = item["file"]
            if Path(filename).name != filename:
                raise ValueError("Invalid batch image filename")
            file = directory / filename
            if not file.is_file() or file.suffix.lower() not in IMAGE_SUFFIXES:
                raise ValueError(f"Batch image not found: {file}")
            items.append({"source": item["source"], "label": label,
                          "path": f"{label}/{batch['id']}_{filename}", "file": file})
    if not items:
        raise ValueError("Assign at least one image to a class before exporting")
    if target.exists():
        raise ValueError("Choose a new output folder; existing folders are never overwritten")
    target.mkdir(parents=True)
    try:
        for item in items:
            dest = target / item["path"]
            dest.parent.mkdir(exist_ok=True)
            shutil.copy2(item["file"], dest)
        manifest = [{"source": i["source"], "label": i["label"], "path": i["path"]} for i in items]
        (target / "aikensa-classification.json").write_text(
            json.dumps({"version": 1, "items": manifest}, indent=2), encoding="utf-8")
    except Exception:
        shutil.rmtree(target)
        raise
    return {"destination": str(target), "count": len(items), "unreviewed": unreviewed}


def _organized_items(source):
    manifest = source / "aikensa-classification.json"
    if manifest.exists():
        data = json.loads(manifest.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or data.get("version") != 1 or not isinstance(data.get("items"), list):
            raise ValueError("Invalid classification manifest")
        items = data["items"]
    else:
        items = [{"label": folder.name, "path": str(path.relative_to(source)), "source": str(path.resolve())}
                 for folder in sorted(source.iterdir()) if folder.is_dir()
                 for path in sorted(folder.rglob("*"))
                 if path.is_file() and path.suffix.lower() in IMAGE_SUFFIXES]
    result, labels = [], {}
    for item in items:
        label = _class_name(item["label"])
        if label.casefold() in labels and labels[label.casefold()] != label:
            raise ValueError("Class names cannot differ only by case")
        labels[label.casefold()] = label
        relative = Path(item["path"])
        path = (source / relative).resolve()
        if (relative.is_absolute() or source not in path.parents or not path.is_file()
                or path.suffix.lower() not in IMAGE_SUFFIXES or not isinstance(item["source"], str)
                or not item["source"]):
            raise ValueError("Invalid image or source in classification manifest")
        result.append({"label": label, "source": item["source"], "file": path})
    return result, sorted(labels.values())


def prepare_dataset(project, source, destination="", train_percent=80, val_percent=20, test_percent=0):
    if not isinstance(source, str) or not source.strip():
        raise ValueError("Choose a classified image folder")
    source = Path(source).expanduser().resolve()
    if not source.is_dir():
        raise ValueError("Choose an existing classified image folder")
    target = _destination(project, "datasets", destination)
    if target.exists() or target == source or source in target.parents:
        raise ValueError("Choose a new dataset folder outside the classified image folder")
    train, val, test = float(train_percent), float(val_percent), float(test_percent)
    if (not 0 < train < 100 or not 0 < val < 100 or not 0 <= test < 100
            or abs(train + val + test - 100) > 1e-6):
        raise ValueError("Train and validation percentages must be positive and all splits must total 100%")
    items, labels = _organized_items(source)
    if len(labels) < 2:
        raise ValueError("Classification requires at least two classes")
    sources = sorted({item["source"] for item in items})
    splits = ["train", "val"] + (["test"] if test else [])
    for label in labels:
        if len({item["source"] for item in items if item["label"] == label}) < len(splits):
            raise ValueError(f"Class {label} needs at least {len(splits)} distinct source images")
    val_count = max(1, round(len(sources) * val / 100))
    test_count = max(1, round(len(sources) * test / 100)) if test else 0
    if val_count + test_count >= len(sources):
        raise ValueError("Not enough source images for the requested split")
    rng = random.Random(42)
    for _ in range(3000):
        order = sources[:]
        rng.shuffle(order)
        assignment = {s: ("val" if i < val_count else "test" if i < val_count + test_count else "train")
                      for i, s in enumerate(order)}
        if all(any(item["label"] == label and assignment[item["source"]] == split for item in items)
               for label in labels for split in splits):
            break
    else:
        raise ValueError("Could not produce a source-separated split with every class in each split")
    target.mkdir(parents=True)
    try:
        counts = {split: 0 for split in splits}
        manifest = []
        for i, item in enumerate(items):
            split = assignment[item["source"]]
            folder = target / split / item["label"]
            folder.mkdir(parents=True, exist_ok=True)
            dest = folder / f"{i:08d}{item['file'].suffix.lower()}"
            shutil.copy2(item["file"], dest)
            counts[split] += 1
            manifest.append({"source": item["source"], "label": item["label"],
                             "path": str(dest.relative_to(target)), "split": split})
        (target / "aikensa-manifest.json").write_text(
            json.dumps({"version": 1, "items": manifest}, indent=2), encoding="utf-8")
    except Exception:
        shutil.rmtree(target)
        raise
    return {"destination": str(target), "counts": counts, "classes": labels}
