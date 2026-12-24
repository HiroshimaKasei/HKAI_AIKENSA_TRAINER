"""Replace labels in many images of a folder at once, and take the last replacement back."""

import base64
import io
import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

from aikensa_trainer import labeling, processes
from aikensa_trainer.training import project_root

KEEP = 20  # replacements that can be taken back, the newest first


def _storage(root):
    return root / ".aikensa" / "label-changes"


def _folder(root, value):
    """The folder and its label files, each with its image."""
    folder, images = labeling.folder_images(value)
    storage = (root / ".aikensa").resolve()
    if folder == storage or storage in folder.parents:
        raise ValueError("Choose an image folder outside the workspace storage")
    files = {}
    for image in images:
        files.setdefault(image.with_suffix(".json"), image)  # Images that share a name also share the label file.
    return folder, {path: image for path, image in files.items() if path.is_file()}


def _read(path):
    """A label file, or None when it is not one that can be changed safely."""
    try:
        data = json.loads(path.read_bytes().decode("utf-8-sig"))
    except (OSError, ValueError):
        return None
    shapes = data.get("shapes") if isinstance(data, dict) else None
    if not isinstance(shapes, list) or not all(
            isinstance(shape, dict) and isinstance(shape.get("label"), str) for shape in shapes):
        return None
    return data


def _from_model(data):
    """Index of the first shape that a model added and nobody has checked: they follow the shapes that were there."""
    mark = data.get(labeling.MODEL_KEY)
    if mark is None:
        return len(data["shapes"])
    added = mark.get("added") if isinstance(mark, dict) else None
    return max(0, len(data["shapes"]) - added) if isinstance(added, int) else 0


def _records(root):
    return sorted(_storage(root).glob("*.json"))


def _last(root):
    """The newest replacement, without its list of shapes."""
    for path in reversed(_records(root)):
        try:
            record = json.loads(path.read_text(encoding="utf-8"))
            return {key: record[key] for key in ("id", "time", "changes", "count", "images")}
        except (OSError, ValueError, KeyError, TypeError):
            continue
    return None


def usage(project, folder):
    """The labeled images of a folder and its subfolders with their labels, for the choice of what to replace.

    labels: {label: [annotations, those that a model added and nobody has checked]}
    """
    root = project_root(project)
    folder, sidecars = _folder(root, folder)
    files, unreadable = [], []
    for path, image in sidecars.items():
        data = _read(path)
        if data is None:
            unreadable.append(path.name)
            continue
        first, labels = _from_model(data), {}
        for index, shape in enumerate(data["shapes"]):
            counts = labels.setdefault(shape["label"], [0, 0])
            counts[0] += 1
            counts[1] += index >= first
        if labels:
            files.append({"path": str(image), "name": image.relative_to(folder).as_posix(), "labels": labels})
    return {"files": files, "unreadable": unreadable, "last": _last(root)}


def preview(value):
    """A smaller picture of an image with its annotations, to see whether its labels are wrong."""
    path = labeling._image_path(value)
    with Image.open(path) as image:
        width, height = image.size
        image.thumbnail((1400, 1400))
        buffer = io.BytesIO()
        image.convert("RGB").save(buffer, format="JPEG", quality=80)
    data = _read(path.with_suffix(".json"))
    return {"image": "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii"),
            "width": width, "height": height,
            "shapes": [{key: shape.get(key) for key in ("label", "shape_type", "points")} for shape in data["shapes"]] if data else []}


def _refuse_while_used(root):
    """A training that is reading the labels would get some old and some new ones."""
    trainings, others = processes.running_jobs()
    for path in trainings + others:
        if path.parents[3] != root:
            continue
        try:
            job = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if job.get("apply_all") and job.get("status") in processes.ACTIVE:
            raise ValueError("Label all images is still running. Wait until it has finished, or stop it first")
        if "labeled" in job and job.get("status") in {"starting", "preparing"}:
            raise ValueError("A training is reading these labels. Try again when its first epoch has started")


def _checked(changes):
    if not isinstance(changes, dict) or not all(isinstance(new, str) for new in changes.values()):
        raise ValueError("Choose the labels to replace")
    changes = {old: new.strip() for old, new in changes.items()}
    if any(not new or "," in new for new in changes.values()):
        raise ValueError("Labels cannot be empty or contain commas")
    changes = {old: new for old, new in changes.items() if old != new}
    if not changes:
        raise ValueError("Choose the labels to replace")
    return changes


def _set_labels(path, labels):
    """labels: {index: label}. Everything else in the file stays, also the mark for unchecked model labels."""
    data = _read(path)
    if data is None:
        raise ValueError(f"The label file cannot be read: {path}")
    for index, label in labels.items():
        data["shapes"][index]["label"] = label
    labeling._write_sidecar(path, data)


def replace(project, folder, changes, only_model=False, images=None):
    """Give annotations new labels, all at the same time, so two labels can also be exchanged.

    changes: {old label: new label}. only_model: only what a model labeled and nobody has checked yet. images: only
    these images, as usage names them; None means all. Either every file is changed or none.
    """
    root = project_root(project)
    changes = _checked(changes)
    if images is not None and (not isinstance(images, list) or not images or not all(isinstance(path, str) for path in images)):
        raise ValueError("Choose the images whose labels to replace")
    chosen = None if images is None else set(images)
    with labeling.SAVE_LOCK:
        _refuse_while_used(root)
        files, unreadable = [], []
        for path, image in _folder(root, folder)[1].items():
            if chosen is not None and str(image) not in chosen:
                continue
            data = _read(path)
            if data is None:
                unreadable.append(path.name)
                continue
            first = _from_model(data) if only_model else 0
            shapes = [{"index": index, "old": shape["label"], "new": changes[shape["label"]],
                       "type": shape.get("shape_type"), "points": shape.get("points")}
                      for index, shape in enumerate(data["shapes"]) if index >= first and shape["label"] in changes]
            if shapes:
                # Inside the project the path is relative, so that a moved or renamed project can still go back.
                inside = root in path.parents
                files.append((path, {"path": path.relative_to(root).as_posix() if inside else str(path), "shapes": shapes}))
        if not files:
            raise ValueError("There are no annotations with these labels")
        now = datetime.now(timezone.utc)
        record = {"id": f"{now:%Y%m%d-%H%M%S-%f}-{uuid.uuid4().hex[:8]}", "time": now.isoformat(), "changes": changes,
                  "count": sum(len(entry["shapes"]) for _, entry in files), "images": len(files),
                  "files": [entry for _, entry in files]}
        # Written first: if the PC stops halfway, the changes made until then can still be taken back.
        saved = _storage(root) / f"{record['id']}.json"
        saved.parent.mkdir(parents=True, exist_ok=True)
        done = []
        try:
            saved.write_text(json.dumps(record, ensure_ascii=False), encoding="utf-8")
            for path, entry in files:
                _set_labels(path, {shape["index"]: shape["new"] for shape in entry["shapes"]})
                done.append((path, entry))
        except (OSError, ValueError) as exc:
            for path, entry in done:
                _set_labels(path, {shape["index"]: shape["old"] for shape in entry["shapes"]})
            saved.unlink(missing_ok=True)
            raise ValueError(f"No label was changed: {exc}") from exc
        for old in _records(root)[:-KEEP]:
            old.unlink(missing_ok=True)
    return {key: record[key] for key in ("id", "time", "changes", "count", "images")} | {"unreadable": unreadable}


def _find(shapes, wanted, label, used):
    """The shape of a record in the file as it is now; its place in the list may have changed."""
    def same(index):
        shape = shapes[index]
        return (index not in used and shape["label"] == label and shape.get("shape_type") == wanted["type"]
                and shape.get("points") == wanted["points"])

    order = [wanted["index"], *range(len(shapes))] if wanted["index"] < len(shapes) else range(len(shapes))
    return next((index for index in order if same(index)), None)


def undo(project, change):
    """Take back the last replacement. Annotations that were edited or removed since then stay as they are."""
    root = project_root(project)
    with labeling.SAVE_LOCK:
        _refuse_while_used(root)
        records = _records(root)
        if not records or records[-1].stem != change:
            raise ValueError("Only the last replacement can be undone")
        record = json.loads(records[-1].read_text(encoding="utf-8"))
        restored = images = kept = 0
        for entry in record["files"]:
            path = Path(entry["path"]) if os.path.isabs(entry["path"]) else root / entry["path"]
            data = _read(path)
            used, labels = set(), {}
            for shape in entry["shapes"]:
                index = _find(data["shapes"], shape, shape["new"], used) if data is not None else None
                if index is None:
                    # Not reached before the PC stopped, or taken back by an undo that was interrupted.
                    kept += data is None or _find(data["shapes"], shape, shape["old"], used) is None
                    continue
                used.add(index)
                labels[index] = shape["old"]
            if labels:
                _set_labels(path, labels)
                restored, images = restored + len(labels), images + 1
        records[-1].unlink()
    return {"count": restored, "images": images, "kept": kept, "changes": record["changes"]}
