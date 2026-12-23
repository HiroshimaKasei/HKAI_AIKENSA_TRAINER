"""One click from a finished training to a model file in the user's download folder.

The app runs on the user's own machine, so an export is a plain copy: it works the same in the Windows
window, the Ubuntu window and a browser, and needs no save dialog.
"""

import filecmp
import json
import math
import os
import re
import shutil
import subprocess
import threading
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from aikensa_trainer.projects import RESERVED_NAMES
from aikensa_trainer.run_results import _dataset_splits, _plots, _run
from aikensa_trainer.training import ACTIVE_STATUSES, DEFAULT_EXPERIMENT, _started, project_root

WINDOWS = os.name == "nt"
# Leaves room for " (12).pt" within the 255 bytes Linux allows; a Japanese character takes three.
NAME_BYTES = 200
_lock = threading.Lock()
_exported = set()  # files this session wrote: the only ones it opens a folder for


# ---- Where: the download folder the desktop is set to ----
def _windows_downloads():
    """The Downloads folder of Windows, also when the user moved it to another drive or OneDrive."""
    import ctypes

    class FolderId(ctypes.Structure):
        _fields_ = [("a", ctypes.c_uint32), ("b", ctypes.c_uint16), ("c", ctypes.c_uint16), ("d", ctypes.c_ubyte * 8)]

    # FOLDERID_Downloads {374DE290-123F-4565-9164-39C4925E467B}
    folder = FolderId(0x374DE290, 0x123F, 0x4565, (ctypes.c_ubyte * 8)(0x91, 0x64, 0x39, 0xC4, 0x92, 0x5E, 0x46, 0x7B))
    path = ctypes.c_void_p()
    shell, ole = ctypes.WinDLL("shell32"), ctypes.WinDLL("ole32")
    shell.SHGetKnownFolderPath.argtypes = [ctypes.POINTER(FolderId), ctypes.c_uint32, ctypes.c_void_p,
                                           ctypes.POINTER(ctypes.c_void_p)]
    ole.CoTaskMemFree.argtypes = [ctypes.c_void_p]
    try:
        if shell.SHGetKnownFolderPath(ctypes.byref(folder), 0, None, ctypes.byref(path)) == 0:
            return Path(ctypes.wstring_at(path.value))
    finally:
        ole.CoTaskMemFree(path)
    return None


def _linux_downloads():
    """The download folder set in the desktop's user-dirs.dirs; it is ~/ダウンロード on a Japanese Ubuntu."""
    config = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config") / "user-dirs.dirs"
    try:
        found = re.findall(r'^\s*XDG_DOWNLOAD_DIR="(.*)"\s*$', config.read_text(encoding="utf-8"), re.M)
    except (OSError, UnicodeDecodeError):
        return None
    if not found:
        return None
    # Only $HOME/... and absolute paths are valid there; other characters are escaped with a backslash.
    value = found[-1]
    if value.startswith("$HOME"):
        folder = Path.home() / re.sub(r"\\(.)", r"\1", value[5:]).strip("/")
    elif value.startswith("/"):
        folder = Path(re.sub(r"\\(.)", r"\1", value))
    else:
        return None
    # The home folder itself means that no download folder is set.
    return None if folder == Path.home() else folder


def downloads_folder():
    folder = (_windows_downloads() if WINDOWS else _linux_downloads()) or Path.home() / "Downloads"
    try:
        folder.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise ValueError(f"The download folder cannot be used: {folder} ({exc.strerror or exc})") from exc
    return folder


# ---- What it is called ----
def _part(name):
    """A project, task or sub-project name without what Windows or Linux refuse in a file name."""
    return re.sub(r'\s*[<>:"/\\|?*\x00-\x1f\x7f]+\s*', "-", name).strip(" .-")


def model_name(project, run):
    """<project>_<task>_<sub-project>, and the start time when the sub-project has several runs.

    "Default" is left out: nobody chose that name. "Run 2" would not do: deleting a run renumbers the others.
    """
    root = project_root(project)
    in_task = (root / ".aikensa" / "workflow.json").is_file() and root.parent.name == "workflows"
    names, when = [root.parent.parent.name, root.name] if in_task else [root.name], ""
    if run["experiment"].casefold() != DEFAULT_EXPERIMENT.casefold():
        names.append(run["experiment"])
    if run["group_size"] > 1:
        started = _started(run)
        when = "_" + (datetime.fromtimestamp(started).strftime("%Y-%m-%d_%H-%M") if math.isfinite(started) else _part(str(run["id"])))
    name = "_".join(filter(None, map(_part, names))) or "model"
    if name.split(".")[0].upper() in RESERVED_NAMES:
        name = f"model_{name}"
    # A long name is shortened before the time, which tells the runs apart.
    return name.encode("utf-8")[:NAME_BYTES - len(when.encode("utf-8"))].decode("utf-8", errors="ignore").rstrip(" .") + when


# ---- The export itself ----
def _weights(output):
    """last.pt, or best.pt when a run has no usable last.pt (imported, or stopped while it was being saved)."""
    for name in ("last.pt", "best.pt"):
        path = output / "weights" / name
        # A checkpoint is a zip archive with its directory at the end, so a cut-off file is recognized.
        if path.is_file() and zipfile.is_zipfile(path):
            return path
    raise ValueError("This run has no trained model to export yet")


def _finished_run(project, run_id):
    directory, output, run = _run(project, run_id)
    if run.get("status") in ACTIVE_STATUSES:
        raise ValueError("This training is still running. Export its model when it has finished, or stop it first")
    return directory, output, run


def _copy_as(source, folder, name):
    """Copy a file under a free name in the folder; an identical copy that is already there is used again."""
    stem, suffix = os.path.splitext(name)
    for number in range(1000):
        target = folder / (f"{stem} ({number}){suffix}" if number else name)
        if not target.exists():
            break
        if target.is_file() and filecmp.cmp(source, target, shallow=False):
            return target, True
    else:
        raise ValueError(f"Too many files called {name} in {folder}")
    # Never leave half a model under a name that looks complete.
    partial = folder / f".aikensa-export-{uuid.uuid4().hex}.part"
    try:
        with source.open("rb") as reader, partial.open("xb") as writer:
            shutil.copyfileobj(reader, writer, 1 << 20)
        os.replace(partial, target)
    except OSError as exc:
        raise ValueError(f"The model could not be saved in {folder}: {exc.strerror or exc}") from exc
    finally:
        partial.unlink(missing_ok=True)
    return target, False


def export_model(project, run_id):
    """Copy the run's last.pt into the download folder, named after its project, task and sub-project."""
    _, output, run = _finished_run(project, run_id)
    source = _weights(output)
    folder = downloads_folder()
    with _lock:
        target, existed = _copy_as(source, folder, model_name(project, run) + ".pt")
        _exported.add(str(target))
    return {"path": str(target), "folder": str(folder), "name": target.name, "weights": source.name,
            "size": target.stat().st_size, "existed": existed}


def export_files(project, run_id, destination):
    """Copy everything worth keeping of a run into a new folder; nothing existing is overwritten."""
    _, output, run = _finished_run(project, run_id)
    if not isinstance(destination, str) or not destination.strip():
        raise ValueError("Choose a folder to export into")
    parent = Path(destination).expanduser().resolve()
    if not parent.is_dir():
        raise ValueError("Choose an existing folder to export into")
    storage = project_root(project) / ".aikensa"
    if parent == storage or storage in parent.parents:
        raise ValueError("Choose a folder outside the project's .aikensa folder")
    weights = _weights(output).name
    name = model_name(project, run)
    for number in range(1000):
        target = parent / (f"{name} ({number})" if number else name)
        try:
            target.mkdir()
            break
        except FileExistsError:
            continue
    else:
        raise ValueError(f"Too many folders called {name} in {parent}")
    try:
        files = _fill_folder(target, output, run, weights)
    except OSError as exc:  # do not leave half an export that looks complete
        shutil.rmtree(target, ignore_errors=True)
        raise ValueError(f"The files could not be saved in {parent}: {exc.strerror or exc}") from exc
    with _lock:
        _exported.add(str(target))
    return {"path": str(target), "folder": str(parent), "name": target.name, "files": files}


def _fill_folder(target, output, run, weights):
    """Write the files of export_files; weights is the usable model file, last.pt or best.pt."""
    files = []

    def copy(source, name=None):
        if source.is_file():
            shutil.copy2(source, target / (name or source.name))
            files.append(name or source.name)

    models = list(dict.fromkeys((weights, "best.pt")))  # not a last.pt that was cut off
    for source in (*(output / "weights" / name for name in models), output / "args.yaml",
                   output / "results.csv", *(output / plot for plot in _plots(output))):
        copy(source)
    _, meta = _dataset_splits(run)
    dataset = Path(run["dataset"]) if isinstance(run.get("dataset"), str) else None
    if dataset is not None and dataset.is_file() and run.get("task") in {"detect", "pose"}:
        copy(dataset, "dataset.yaml")
    info = {"run": run["id"], "task": run.get("task"), "base_model": run.get("model"), "classes": meta["names"],
            "imgsz": run.get("imgsz"), "epochs": run.get("epochs"), "batch": run.get("batch"),
            "device": run.get("device"), "created": run.get("created"), "dataset": run.get("dataset"),
            "dataset_counts": run.get("dataset_counts"), "final_metrics": run.get("metrics"),
            "augmentation_preset": run.get("augmentation_preset"), "augmentation": run.get("augmentation"),
            "robustness_effects": run.get("effects"),
            "exported": datetime.now(timezone.utc).isoformat(), "files": sorted(files)}
    (target / "model-info.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")
    (target / "README.txt").write_text(
        f"AIKENSA Trainer export of run {run['id']} ({run.get('task')}).\n\n"
        + ("last.pt is the model after the last epoch, best.pt the one with the best validation score.\n"
           "Load either with Ultralytics:\n\n" if weights == "last.pt" and "best.pt" in files else
           f"This run has only {weights}. Load it with Ultralytics:\n\n") +
        "    from ultralytics import YOLO\n"
        f"    model = YOLO(\"{weights}\")\n"
        f"    results = model.predict(\"image.png\", imgsz={run.get('imgsz') or 640}, conf=0.25)\n\n"
        "model-info.json lists the classes, training settings and final validation metrics.\n",
        encoding="utf-8")
    return sorted(files + ["model-info.json", "README.txt"])


# ---- Afterwards ----
def show_in_folder(path):
    """Open the file manager with an exported file selected."""
    if not isinstance(path, str) or path not in _exported:
        raise ValueError("Only files exported since the app was started can be shown")
    target = Path(path)
    if not target.exists():
        raise ValueError(f"The exported file is no longer there: {target}")
    if WINDOWS:
        # One string: Explorer needs the quotes around the path only, which a list of arguments would not give.
        subprocess.Popen(f'explorer.exe /select,"{target}"')
        return {"ok": True}
    # Files, Nemo, Dolphin and Thunar all answer this; GVariant text needs its own escaping.
    uri = target.as_uri().replace("'", "%27")
    try:
        shown = subprocess.run(
            ["gdbus", "call", "--session", "--timeout", "5", "--dest", "org.freedesktop.FileManager1",
             "--object-path", "/org/freedesktop/FileManager1", "--method", "org.freedesktop.FileManager1.ShowItems",
             f"['{uri}']", ""], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            timeout=10).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        shown = False
    if not shown:
        try:
            subprocess.Popen(["xdg-open", str(target.parent)], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, start_new_session=True)
        except OSError as exc:
            raise ValueError(f"No file manager could be opened. The file is in {target.parent}") from exc
    return {"ok": True}
