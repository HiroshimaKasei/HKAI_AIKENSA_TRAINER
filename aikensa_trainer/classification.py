"""Organize reviewed images and prepare source-separated classification datasets."""

import hashlib
import json
import random
import re
import shutil
import uuid
from collections import Counter
from pathlib import Path

from PIL import Image

from aikensa_trainer import crops, import_progress
from aikensa_trainer.dataset import IMAGE_SUFFIXES, original_image
from aikensa_trainer.projects import RESERVED_NAMES, choose_images, is_added_original, tiled_import_source, tiling_kind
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


def assign_many(project, changes):
    """Set the class of many images at once: [{"batch", "item", "label"}]. Everything is checked before writing."""
    if not isinstance(changes, list) or not changes:
        raise ValueError("Select at least one image")
    batches = {}
    for change in changes:
        if not isinstance(change, dict) or not isinstance(change.get("batch"), str) or type(change.get("item")) is not int:
            raise ValueError("Invalid image selection")
        label = change.get("label")
        if label is not None and label != "__discard__":
            _class_name(label)
        batches.setdefault(change["batch"], {})[change["item"]] = label
    for batch, labels in batches.items():
        items = crops.load_batch(project, batch)["items"]
        if any(not 0 <= item < len(items) for item in labels):
            raise ValueError("Image not found")
    for batch, labels in batches.items():
        crops.assign_items(project, batch, labels)
    return {"count": len(changes)}


def suggested_class(name, taken=()):
    """A valid class name close to a folder name."""
    base = re.sub(r"[^A-Za-z0-9_-]+", "_", name).strip("_")[:50]
    if not base or base.upper() in RESERVED_NAMES:
        base = "class"
    taken, label, number = {item.casefold() for item in taken}, base, 2
    while label.casefold() in taken:
        label, number = f"{base}_{number}", number + 1
    return label


def _count_images(folder):
    return sum(1 for path in folder.rglob("*") if path.suffix.lower() in IMAGE_SUFFIXES and path.is_file())


def scan_class_folders(folder, parent=False):
    """Class folders to import: the folder itself, or with parent=True each direct subfolder that has images."""
    if not isinstance(folder, str) or not folder.strip():
        raise ValueError("Choose an image folder")
    root = Path(folder.strip()).expanduser().resolve()
    if not root.is_dir():
        raise ValueError(f"Folder does not exist: {root}")
    candidates = (sorted((path for path in root.iterdir() if path.is_dir() and not path.name.startswith(".")),
                         key=lambda path: path.name.casefold()) if parent else [root])
    folders = []
    for path in candidates:
        count = _count_images(path)
        if count or not parent:
            folders.append({"label": suggested_class(path.name, [row["label"] for row in folders]),
                            "folder": str(path), "count": count})
    return {"folders": folders}


def _digest(path):
    result = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(1 << 20):
            result.update(block)
    return result.hexdigest()


def import_class_folders(project, rows):
    """Copy already sorted images into the workspace with their folder's class assigned.

    A picture that is already in the workspace is not copied again: without a class it gets the class of
    its folder, and a class that a person gave it is kept. The same picture in two of the class folders
    is imported once without a class, so that a person decides.
    """
    root = project_root(project)
    folders = _class_rows(rows, root, minimum=1)
    items = _folder_items(folders)
    if not items:
        raise ValueError("No supported images found in the class folders")
    existing = {}  # file size -> images already in the workspace; only equal sizes need comparing
    for batch in crops.list_batches(project):
        if batch["status"] != "completed":
            continue
        for index, item in enumerate(batch["items"]):
            file = crops.batch_path(project, batch["id"]) / Path(item["file"]).name
            if file.is_file():
                existing.setdefault(file.stat().st_size, []).append((file, batch["id"], index, item.get("label")))
    batch = uuid.uuid4().hex
    directory = root / ".aikensa" / "crops" / batch
    directory.mkdir(parents=True)
    try:
        result, seen, digests = [], {}, {}
        for position, item in enumerate(items):
            import_progress.report("checking", position, len(items))
            file = item["file"]
            digest = _digest(file)
            entry = seen.get(digest)
            if entry is not None:
                if entry["label"] not in (None, item["label"]):
                    entry["label"], entry["conflict"] = None, True
                continue
            entry = seen[digest] = {"label": item["label"]}
            for stored, stored_batch, index, label in existing.get(file.stat().st_size, []):
                if stored not in digests:
                    digests[stored] = _digest(stored)
                if digests[stored] == digest:
                    entry.setdefault("stored", []).append((stored_batch, index, label))
            if "stored" in entry:
                continue
            name = f"image_{len(result):08d}{file.suffix.lower()}"
            shutil.copy2(file, directory / name)
            entry["item"] = {"file": name, "source": item["source"], "label": None}
            result.append(entry)
        for entry in result:
            entry["item"]["label"] = entry["label"]
        if result:
            data = {"id": batch, "source": " + ".join(row["folder"] for row in folders), "method": "import",
                    "status": "completed", "items": [entry["item"] for entry in result]}
            (directory / "batch.json").write_text(json.dumps(data, indent=2), encoding="utf-8")
        else:
            directory.rmdir()
    except Exception:
        shutil.rmtree(directory, ignore_errors=True)
        raise
    changes = [{"batch": stored_batch, "item": index, "label": entry["label"]} for entry in seen.values()
               if entry["label"] for stored_batch, index, label in entry.get("stored", []) if not label]
    if changes:
        assign_many(project, changes)
    return {"id": batch if result else None, "count": len(result), "assigned": len(changes),
            "skipped": len(items) - len(result) - len(changes),
            "conflicts": sum(1 for entry in seen.values() if entry.get("conflict")),
            "classes": dict(Counter(entry["label"] for entry in result if entry["label"]))}


def class_summary(project):
    """What training would use: images and distinct source images per class."""
    classes, unassigned, discarded = {}, 0, 0
    for batch in crops.list_batches(project):
        if batch["status"] != "completed":
            continue
        for item in batch["items"]:
            label = item.get("label")
            if not label:
                unassigned += 1
            elif label == "__discard__":
                discarded += 1
            else:
                entry = classes.setdefault(label, {"images": 0, "sources": set()})
                entry["images"] += 1
                entry["sources"].add(item["source"])
    return {"classes": [{"label": label, "images": entry["images"], "sources": len(entry["sources"])}
                        for label, entry in sorted(classes.items(), key=lambda pair: ({"OK": 0, "NG": 1}.get(pair[0].upper(), 2),
                                                                                  pair[0].casefold()))],
            "unassigned": unassigned, "discarded": discarded}


def _added_sources(project, kind):
    """Images already imported in this preparation. Batches from before it was recorded do not count."""
    return {item["source"] for batch in crops.list_batches(project)
            if batch["status"] == "completed" and batch.get("prepared") == kind for item in batch["items"]}


def import_images(project, source, tiling=None, percent=100, *, _source_label=None, _prepared="full"):
    if tiling is not None:
        root = project_root(project)
        if isinstance(source, str) and source.strip():
            source_path = Path(source).expanduser().resolve()
            storage = (root / ".aikensa").resolve()
            if source_path == storage or storage in source_path.parents:
                raise ValueError("Choose a folder outside the workspace storage")
        kind = tiling_kind(tiling)
        added = is_added_original(_added_sources(project, kind))
        with tiled_import_source(source, tiling, lambda inputs: choose_images(inputs, percent, added)) as tiled:
            result = import_images(project, tiled["images"], _prepared=kind,
                                   _source_label=str(Path(source).expanduser().resolve()))
            result.update(source_count=tiled["source_count"], tile_count=tiled["tile_count"],
                          tile_width=tiled["width"], tile_height=tiled["height"])
            return result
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
    images = choose_images(images, percent, is_added_original(_added_sources(project, _prepared)))
    batch = uuid.uuid4().hex
    directory = root / ".aikensa" / "crops" / batch
    directory.mkdir(parents=True)
    try:
        items, manifests = [], {}
        for i, image in enumerate(images):
            import_progress.report("copying", i, len(images))
            with Image.open(image) as opened:
                opened.verify()
            name = f"image_{i:08d}{image.suffix.lower()}"
            shutil.copy2(image, directory / name)
            items.append({"file": name, "source": str(original_image(image, manifests)), "label": None})
        data = {"id": batch, "source": _source_label or str(source), "method": "import", "prepared": _prepared,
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


def _assigned_items(project, target):
    """Assigned images of all completed batches, and how many still have no class."""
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
        raise ValueError("Assign at least one image to a class first")
    return items, unreviewed


def export_organized(project, destination=""):
    target = _destination(project, "organized", destination)
    items, unreviewed = _assigned_items(project, target)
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


def _read_manifest(source):
    manifest = source / "aikensa-classification.json"
    if manifest.exists():
        data = json.loads(manifest.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or data.get("version") != 1 or not isinstance(data.get("items"), list):
            raise ValueError("Invalid classification manifest")
        return data["items"]
    return None


def _organized_items(source):
    items = _read_manifest(source)
    if items is None:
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


def _split_percentages(train, val, test):
    train, val, test = float(train), float(val), float(test)
    if (not 0 < train < 100 or not 0 < val < 100 or not 0 <= test < 100
            or abs(train + val + test - 100) > 1e-6):
        raise ValueError("Train and validation percentages must be positive and all splits must total 100%")
    return {"train": train, "val": val, **({"test": test} if test else {})}


def folder_config(data, workspace):
    folders = _class_rows(data.get("folders") if isinstance(data, dict) else None, workspace, minimum=2)
    percentages = _split_percentages(data["train_percent"], data["val_percent"], data["test_percent"])
    return {"folders": folders, "percentages": percentages}


def _class_rows(rows, workspace, minimum):
    if not isinstance(rows, list) or len(rows) < minimum:
        raise ValueError("Choose image folders for at least two classes" if minimum > 1 else "Add at least one class folder")
    folders, paths, labels = [], [], set()
    storage = (workspace / ".aikensa").resolve()
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("label"), str):
            raise ValueError("Enter a label for every class folder")
        label = _class_name(row["label"].strip())
        if label.casefold() in labels:
            raise ValueError("Each class label must be unique")
        if not isinstance(row.get("folder"), str) or not row["folder"].strip():
            raise ValueError(f"Choose an image folder for class {label}")
        path = Path(row["folder"].strip()).expanduser().resolve()
        if not path.is_dir():
            raise ValueError(f"Image folder for class {label} does not exist: {path}")
        if path == storage or path in storage.parents or storage in path.parents:
            raise ValueError("Choose class folders outside the workspace's internal storage")
        if any(path == other or path in other.parents or other in path.parents for other in paths):
            raise ValueError("Choose separate, non-overlapping folders for each class")
        paths.append(path)
        labels.add(label.casefold())
        folders.append({"label": label, "folder": str(path)})
    return folders


def _folder_items(folders):
    items, seen, manifests, tiles = [], set(), {}, {}
    for row in folders:
        folder = Path(row["folder"])
        parent = folder.parent
        if parent not in manifests:
            manifests[parent] = {
                (parent / item["path"]).resolve(): item["source"]
                for item in _read_manifest(parent) or []
                if isinstance(item, dict) and isinstance(item.get("path"), str)
                and isinstance(item.get("source"), str) and item["source"]
            }
        sources = manifests[parent]
        for path in sorted(folder.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in IMAGE_SUFFIXES:
                continue
            file = path.resolve()
            if folder not in file.parents:
                continue
            if file in seen:
                continue
            seen.add(file)
            try:
                with Image.open(file) as image:
                    image.verify()
            except (OSError, Image.DecompressionBombError) as exc:
                raise ValueError(f"Could not read image for class {row['label']}: {file}") from exc
            source = sources.get(file) or str(original_image(file, tiles))
            items.append({"label": row["label"], "source": source, "file": file})
    return items


def _folder_assignment(items, labels, percentages):
    by_label = {label: set() for label in labels}
    for item in items:
        by_label[item["label"]].add(item["source"])
    splits = list(percentages)
    for label, sources in by_label.items():
        if len(sources) < len(splits):
            raise ValueError(f"Class {label} needs at least {len(splits)} distinct source images")
    rng = random.Random(42)
    groups = set().union(*by_label.values())
    if len(groups) == sum(map(len, by_label.values())):
        assignment = {}
        for sources in by_label.values():
            order = sorted(sources)
            rng.shuffle(order)
            val_count = min(len(order) - len(splits) + 1, max(1, round(len(order) * percentages["val"] / 100)))
            test_count = (min(len(order) - val_count - 1, max(1, round(len(order) * percentages["test"] / 100)))
                          if "test" in percentages else 0)
            assignment.update((source, "val" if i < val_count else "test" if i < val_count + test_count else "train")
                              for i, source in enumerate(order))
        return assignment

    # A source can supply crops for several classes. Seed every class in each split
    # before filling the remaining capacity, while keeping all crops from a source together.
    ordered = [sorted(sources) for sources in sorted(by_label.values(), key=len)]
    for _ in range(100):
        assignment = {}
        for sources in ordered:
            missing = set(splits) - {assignment.get(source) for source in sources}
            unused = [source for source in sources if source not in assignment]
            if len(unused) < len(missing):
                break
            rng.shuffle(unused)
            assignment.update(zip(unused, (split for split in splits if split in missing)))
        else:
            counts = Counter(assignment.values())
            remaining = sorted(groups - assignment.keys())
            rng.shuffle(remaining)
            for source in remaining:
                split = max(splits, key=lambda name: len(groups) * percentages[name] / 100 - counts[name])
                assignment[source] = split
                counts[split] += 1
            return assignment
    raise ValueError("Could not place every class in each split while keeping crops from each source together")


def prepare_folder_dataset(config, target):
    folders = config["folders"]
    labels = sorted(row["label"] for row in folders)
    items = _folder_items(folders)
    percentages = config["percentages"]
    assignment = _folder_assignment(items, labels, percentages)
    return _write_dataset(target, items, labels, percentages, assignment)


def prepare_assigned(project, train_percent=80, val_percent=20, test_percent=0):
    """Training snapshot of the images assigned in the workspace, split within each class."""
    target = _destination(project, "datasets", "")
    percentages = _split_percentages(train_percent, val_percent, test_percent)
    items, unreviewed = _assigned_items(project, target)
    labels = sorted({item["label"] for item in items})
    if len(labels) < 2:
        raise ValueError("Classification requires at least two classes")
    assignment = _folder_assignment(items, labels, percentages)
    return {**_write_dataset(target, items, labels, percentages, assignment), "unreviewed": unreviewed}


def prepare_dataset(project, source, destination="", train_percent=80, val_percent=20, test_percent=0):
    if not isinstance(source, str) or not source.strip():
        raise ValueError("Choose a classified image folder")
    source = Path(source).expanduser().resolve()
    if not source.is_dir():
        raise ValueError("Choose an existing classified image folder")
    target = _destination(project, "datasets", destination)
    if target.exists() or target == source or source in target.parents:
        raise ValueError("Choose a new dataset folder outside the classified image folder")
    percentages = _split_percentages(train_percent, val_percent, test_percent)
    val, test = percentages["val"], percentages.get("test", 0)
    items, labels = _organized_items(source)
    if len(labels) < 2:
        raise ValueError("Classification requires at least two classes")
    sources = sorted({item["source"] for item in items})
    splits = list(percentages)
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
    return _write_dataset(target, items, labels, splits, assignment)


def _write_dataset(target, items, labels, splits, assignment):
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
