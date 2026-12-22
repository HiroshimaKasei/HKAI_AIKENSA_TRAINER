"""How far a running image import is, so the page can show it while the import request is still open.

An import runs inside its own request thread. The record belongs to that thread, so import functions
report without passing a callback around, and calls outside a tracked import do nothing.
"""

import threading
from contextlib import contextmanager

_current = threading.local()
_running = {}
_lock = threading.Lock()


@contextmanager
def track(project):
    record = {"stage": "reading", "done": 0, "total": 0}
    with _lock:
        _running[project] = record
    _current.record = record
    try:
        yield
    finally:
        _current.record = None
        with _lock:
            if _running.get(project) is record:
                del _running[project]


def report(stage, done, total):
    """Stages: 'cutting' source images, 'copying' finished images, 'checking' images of class folders,
    'exporting' and 'importing' files of a dataset."""
    record = getattr(_current, "record", None)
    if record is not None:
        with _lock:
            record.update(stage=stage, done=done, total=total)


def read(project):
    """The running import of a project; stage is None when none runs or it still waits for its turn."""
    with _lock:
        return dict(_running.get(project) or {"stage": None, "done": 0, "total": 0})
