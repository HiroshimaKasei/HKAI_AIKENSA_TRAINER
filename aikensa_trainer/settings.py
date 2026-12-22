"""Per-user application preferences, independent of the web server port."""

import json
import os
import tempfile
import threading
from pathlib import Path


def data_folder():
    """Per-user folder for settings, the running session, logs and the window's storage."""
    if os.name == "nt" or os.environ.get("LOCALAPPDATA"):
        return Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData" / "Local") / "AIKENSA Trainer"
    return Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share") / "aikensa-trainer"


SETTINGS_PATH = data_folder() / "settings.json"
LOCK = threading.Lock()
KEYS = {"project_parent", "import_folder", "language", "theme", "train_workers"}
# Processes that load images while the model trains. Each one needs memory of its own, so the default is small.
DEFAULT_WORKERS, MAX_WORKERS = 2, 16


def _valid_workers(value):
    return value.isascii() and value.isdigit() and int(value) <= MAX_WORKERS


def _read():
    if not SETTINGS_PATH.exists():
        return {}
    data = json.loads(SETTINGS_PATH.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or set(data) - KEYS:
        raise ValueError(f"Invalid settings file: {SETTINGS_PATH}")
    if any(not isinstance(value, str) for value in data.values()):
        raise ValueError(f"Invalid settings file: {SETTINGS_PATH}")
    if ("language" in data and data["language"] not in {"en", "ja"} or
            "theme" in data and data["theme"] not in {"light", "dark"} or
            "train_workers" in data and not _valid_workers(data["train_workers"])):
        raise ValueError(f"Invalid settings file: {SETTINGS_PATH}")
    return data


def load_settings():
    with LOCK:
        return _read()


def training_workers():
    return int(load_settings().get("train_workers", DEFAULT_WORKERS))


def save_settings(changes):
    if not isinstance(changes, dict) or not changes or set(changes) - KEYS:
        raise ValueError("Invalid settings")
    changes = changes.copy()
    for key, value in changes.items():
        if not isinstance(value, str):
            raise ValueError(f"Invalid setting: {key}")
        if key in {"project_parent", "import_folder"} and value:
            path = Path(value).expanduser().resolve()
            if not path.is_dir():
                raise ValueError(f"Choose an existing folder for {key}")
            changes[key] = str(path)
        if key == "language" and value not in {"en", "ja"}:
            raise ValueError("Invalid language")
        if key == "theme" and value not in {"light", "dark"}:
            raise ValueError("Invalid theme")
        if key == "train_workers" and not _valid_workers(value):
            raise ValueError(f"Data loading workers must be a whole number from 0 to {MAX_WORKERS}")
    with LOCK:
        data = _read()
        data.update(changes)
        SETTINGS_PATH.parent.mkdir(parents=True, exist_ok=True)
        temp_path = None
        try:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=SETTINGS_PATH.parent,
                                             prefix=".settings-", suffix=".tmp", delete=False) as stream:
                temp_path = Path(stream.name)
                json.dump(data, stream, ensure_ascii=False, indent=2)
            os.replace(temp_path, SETTINGS_PATH)
        finally:
            if temp_path is not None and temp_path.exists():
                temp_path.unlink()
    return data
