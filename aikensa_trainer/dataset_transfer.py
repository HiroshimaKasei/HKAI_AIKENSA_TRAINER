"""Move a task's dataset to another machine: one zip with its images, annotations and class assignments.

The archive holds the same files as the task folder, plus aikensa-dataset.json. Training runs, weights and
jobs stay behind. Paths of originals inside the tile and batch records are kept as written: they are only
compared with each other, so tiles of one image stay in one training split on the other machine too.
"""

import json
import os
import re
import shutil
import stat
import tempfile
import zipfile
import zlib
from datetime import datetime
from pathlib import Path

from aikensa_trainer import crops, import_progress, labeling
from aikensa_trainer.dataset import IMAGE_SUFFIXES
from aikensa_trainer.projects import IMPORT_LOCK, RESERVED_NAMES, _create_workflow, list_workflows
from aikensa_trainer.training import project_root

FORMAT, VERSION = "aikensa-dataset", 1
MANIFEST = "aikensa-dataset.json"
EXTENSION = ".aikensa.zip"
TILES = ".aikensa/image-tiles.json"
BATCH = re.compile(r"\.aikensa/crops/([0-9a-f]{32})/([^/]+)")


def _task(root):
    marker = root / ".aikensa" / "workflow.json"
    if not marker.is_file():
        raise ValueError("Open the task whose dataset you want to export")
    # The folder may have been renamed since the task was created.
    # On Ubuntu that name may hold characters no folder can have on Windows, and the import refuses them.
    name = re.sub(r'[<>:"/\\|?*]', "-", root.name)
    return name, json.loads(marker.read_text(encoding="utf-8"))["task"]


def _collect(root):
    """Files of the dataset as (path, name in the archive), and what the page reports about them."""
    files, labeled = [], 0
    _, images = labeling.folder_images(str(root / "images"))
    total = len(images)
    for image in images:
        files.append((image, image.relative_to(root).as_posix()))
        sidecar = image.with_suffix(".json")
        if sidecar.is_file():
            files.append((sidecar, sidecar.relative_to(root).as_posix()))
            labeled += 1
    if (root / TILES).is_file():
        files.append((root / TILES, TILES))
    for batch in crops.list_batches(str(root)):
        if batch.get("status") != "completed":
            continue
        folder = crops.batch_path(str(root), batch["id"])
        for name in ["batch.json", *(item["file"] for item in batch["items"])]:
            files.append((folder / name, (folder / name).relative_to(root).as_posix()))
        total += len(batch["items"])
        labeled += sum(bool(item.get("label")) for item in batch["items"])
    return files, {"images": total, "labeled": labeled}


def _free_name(folder, name, suffix=""):
    taken = {path.name.casefold() for path in folder.iterdir()} if folder.is_dir() else set()
    candidate, number = name + suffix, 2
    while candidate.casefold() in taken:
        candidate, number = f"{name}-{number}{suffix}", number + 1
    return candidate


def _check_space(folder, needed):
    if shutil.disk_usage(folder).free < needed + (64 << 20):
        raise ValueError(f"Not enough free disk space in {folder}: {needed >> 20} MB are needed")


def export_dataset(project, destination):
    root = project_root(project)
    name, task = _task(root)
    owner = root.parent.parent.name  # <project>/workflows/<task>
    if not isinstance(destination, str) or not destination.strip():
        raise ValueError("Choose a folder for the exported dataset")
    folder = Path(destination).expanduser().resolve()
    if not folder.is_dir():
        raise ValueError("Choose an existing folder for the exported dataset")
    if folder == root or root in folder.parents:
        raise ValueError("Choose a folder outside this task")
    files, counts = _collect(root)
    if not counts["images"]:
        raise ValueError("This task has no images to export")
    _check_space(folder, sum(path.stat().st_size for path, _ in files))
    manifest = {"format": FORMAT, "version": VERSION, "project": owner, "name": name, "task": task,
                "created": datetime.now().isoformat(timespec="seconds"), **counts}
    # A cancelled or failed export must not leave something that looks like a complete dataset.
    handle, partial = tempfile.mkstemp(prefix=".aikensa-export-", suffix=".part", dir=folder)
    os.close(handle)
    os.chmod(partial, 0o644)  # Linux makes temporary files private; the export is meant to be passed on.
    partial = Path(partial)
    try:
        with zipfile.ZipFile(partial, "w", strict_timestamps=False) as archive:
            archive.writestr(MANIFEST, json.dumps(manifest, ensure_ascii=False, indent=2))
            for index, (path, inside) in enumerate(files):
                import_progress.report("exporting", index, len(files))
                # Images are compressed already; only the text files get smaller.
                archive.write(path, inside, zipfile.ZIP_DEFLATED if path.suffix == ".json" else zipfile.ZIP_STORED)
        # Long Japanese names could exceed the 255 bytes Linux allows for a file name.
        stem = f"{owner}_{name}".encode("utf-8")[:200].decode("utf-8", errors="ignore")
        target = folder / _free_name(folder, f"{stem}_{datetime.now():%Y%m%d}", EXTENSION)
        os.replace(partial, target)
    finally:
        partial.unlink(missing_ok=True)
    return {"path": str(target), "name": name, "task": task, "size": target.stat().st_size, **counts}


def _valid_part(part):
    """A file or folder name that Windows and Linux can both store."""
    return (part not in {"", ".", ".."} and not part.endswith((" ", ".")) and
            not any(c in '<>:"\\|?*' or ord(c) < 32 for c in part) and
            part.split(".")[0].upper() not in RESERVED_NAMES)


def _allowed(name):
    if not all(_valid_part(part) for part in name.split("/")):
        return False
    batch = BATCH.fullmatch(name)
    suffix = Path(name).suffix.lower()
    if batch:
        return batch.group(2) == "batch.json" or suffix in IMAGE_SUFFIXES
    return name in {MANIFEST, TILES} or (name.startswith("images/") and (suffix in IMAGE_SUFFIXES or suffix == ".json"))


def _read_manifest(archive):
    try:
        info = archive.getinfo(MANIFEST)
        data = json.loads(archive.read(info).decode("utf-8")) if info.file_size < 1 << 20 else None
    except (KeyError, ValueError):
        data = None
    if not isinstance(data, dict) or data.get("format") != FORMAT:
        raise ValueError("This is not a dataset exported by AIKENSA Trainer")
    if type(data.get("version")) is not int or data["version"] > VERSION:
        raise ValueError("This dataset was exported by a newer AIKENSA Trainer. Update this machine first")
    if data.get("task") not in {"detect", "pose", "classify"} or not isinstance(data.get("name"), str):
        raise ValueError("The dataset file has invalid task information")
    # Files exported before the project was recorded do not say where they come from.
    data["project"] = data.get("project") if isinstance(data.get("project"), str) else None
    return data


def _members(archive):
    members, seen = [], set()
    for info in archive.infolist():
        if info.is_dir():
            continue
        # Only the files an export writes, and nothing that could land outside the new task.
        if (not _allowed(info.filename) or stat.S_ISLNK(info.external_attr >> 16) or
                info.filename.casefold() in seen):
            raise ValueError(f"The dataset file contains an unexpected entry: {info.filename}")
        seen.add(info.filename.casefold())
        if info.filename != MANIFEST:
            members.append(info)
    return members


def _check_records(root):
    """The records other parts of the app rely on, before the task becomes visible."""
    tiles = root / TILES
    if tiles.is_file():
        data = json.loads(tiles.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or not isinstance(data.get("tiles"), dict):
            raise ValueError("The dataset file has an invalid tile record")
    folder = root / ".aikensa" / "crops"
    for batch in folder.iterdir() if folder.is_dir() else ():
        record = batch / "batch.json"
        data = json.loads(record.read_text(encoding="utf-8")) if record.is_file() else None
        if (not isinstance(data, dict) or data.get("id") != batch.name or data.get("status") != "completed" or
                not isinstance(data.get("items"), list) or
                any(not isinstance(item, dict) or not isinstance(item.get("source"), str) or
                    not isinstance(item.get("file"), str) or not _valid_part(item["file"]) or "/" in item["file"] or
                    not (batch / item["file"]).is_file() for item in data["items"])):
            raise ValueError("The dataset file has an invalid class record")


def import_dataset(project, file):
    """Add an exported dataset to a project as a new task. Existing tasks are never changed."""
    root = project_root(project)
    list_workflows(str(root))  # refuses a task folder as the project
    path = Path(file).expanduser().resolve() if isinstance(file, str) and file.strip() else None
    if path is None or not path.is_file():
        raise ValueError("Choose an exported dataset file")
    directory = root / "workflows"
    directory.mkdir(exist_ok=True)
    try:
        with zipfile.ZipFile(path) as archive:
            manifest = _read_manifest(archive)
            members = _members(archive)
            _check_space(directory, sum(info.file_size for info in members))
            with tempfile.TemporaryDirectory(prefix=".aikensa-import-", dir=directory) as staging:
                name = _free_name(directory, manifest["name"])
                created = Path(_create_workflow(Path(staging), name, manifest["task"])["path"])
                for index, info in enumerate(members):
                    import_progress.report("importing", index, len(members))
                    target = created.joinpath(*info.filename.split("/"))
                    target.parent.mkdir(parents=True, exist_ok=True)
                    with archive.open(info) as source, target.open("xb") as stream:
                        shutil.copyfileobj(source, stream, 1 << 20)  # also checks the stored checksum
                _check_records(created)
                _, counts = _collect(created)
                if not counts["images"]:
                    raise ValueError("The dataset file contains no images")
                with IMPORT_LOCK:
                    destination = directory / name
                    if destination.exists():
                        raise ValueError("A task with this name already exists")
                    created.rename(destination)
    except (zipfile.BadZipFile, zlib.error, EOFError, NotImplementedError, RuntimeError) as exc:
        raise ValueError(f"The dataset file is damaged or not a dataset. Copy it again: {exc}") from exc
    return {"name": name, "task": manifest["task"], "path": str(destination), "project": manifest["project"], **counts}
