"""Own the worker processes started by the local app."""

import json
import logging
import os
import signal
import subprocess
import threading

from aikensa_trainer.worker import write_job


_lock = threading.Lock()
_workers = {}
_closing = False
_job = None


if os.name == "nt":
    import ctypes
    from ctypes import wintypes

    import psutil

    class _BasicLimits(ctypes.Structure):
        _fields_ = [
            ("ProcessUserTime", ctypes.c_longlong), ("JobUserTime", ctypes.c_longlong),
            ("LimitFlags", wintypes.DWORD), ("MinimumWorkingSet", ctypes.c_size_t),
            ("MaximumWorkingSet", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD),
            ("Affinity", ctypes.c_size_t), ("PriorityClass", wintypes.DWORD),
            ("SchedulingClass", wintypes.DWORD),
        ]

    class _ExtendedLimits(ctypes.Structure):
        _fields_ = [
            ("BasicLimits", _BasicLimits), ("IoCounters", ctypes.c_ulonglong * 6),
            ("ProcessMemoryLimit", ctypes.c_size_t), ("JobMemoryLimit", ctypes.c_size_t),
            ("PeakProcessMemoryUsed", ctypes.c_size_t), ("PeakJobMemoryUsed", ctypes.c_size_t),
        ]

    _kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    _kernel.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    _kernel.CreateJobObjectW.restype = wintypes.HANDLE
    _kernel.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    _kernel.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    _kernel.CloseHandle.argtypes = [wintypes.HANDLE]


def initialize():
    global _job
    if os.name == "nt":
        handle = _kernel.CreateJobObjectW(None, None)
        if not handle:
            raise ctypes.WinError(ctypes.get_last_error())
        limits = _ExtendedLimits()
        limits.BasicLimits.LimitFlags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        if not _kernel.SetInformationJobObject(handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
            error = ctypes.WinError(ctypes.get_last_error())
            _kernel.CloseHandle(handle)
            raise error
        _job = handle


def start_process(args, *, job_path=None, **kwargs):
    with _lock:
        if _closing:
            raise OSError("AIKENSA Trainer is closing")
        for previous in list(_workers):
            if previous.poll() is not None:
                del _workers[previous]
        if _job is not None:
            # Enroll before the virtual-environment launcher can spawn Python.
            kwargs["creationflags"] = kwargs.get("creationflags", 0) | 0x0004  # CREATE_SUSPENDED
        elif os.name != "nt":
            kwargs["start_new_session"] = True
        process = subprocess.Popen(args, **kwargs)
        if _job is not None:
            try:
                if not _kernel.AssignProcessToJobObject(_job, int(process._handle)):
                    raise ctypes.WinError(ctypes.get_last_error())
                psutil.Process(process.pid).resume()
            except (OSError, psutil.Error) as exc:
                process.kill()
                process.wait()
                raise OSError("Could not start a managed AIKENSA process") from exc
        _workers[process] = job_path
        return process


def has_active_job(root):
    with _lock:
        return any(path is not None and root in path.parents and process.poll() is None
                   for process, path in _workers.items())


def _fail_incomplete_job(path, error):
    if path is None:
        return
    job = json.loads(path.read_text(encoding="utf-8"))
    if job.get("status") in {"starting", "preparing", "running"}:
        job.update(status="failed", error=error)
        write_job(path, job)


def watch_job(process, path):
    code = process.wait()
    with _lock:
        try:
            _fail_incomplete_job(path, f"Worker stopped (exit {code}). See worker.log.")
        except (OSError, ValueError):
            logging.exception("Could not update an AIKENSA worker's job status")


def _kill_tree(process):
    if os.name == "nt":
        # The virtual-environment launcher runs the real Python as a child process.
        try:
            root = psutil.Process(process.pid)
            tree = [root, *root.children(recursive=True)]
        except psutil.NoSuchProcess:
            tree = []
        for item in tree:
            try:
                item.kill()
            except psutil.NoSuchProcess:
                pass
        if psutil.wait_procs(tree, timeout=10)[1]:
            raise OSError("The worker did not stop. Try again, or close AIKENSA Trainer.")
    else:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
    process.wait(timeout=10)


def end_process(process):
    """End a helper process that belongs to no job."""
    with _lock:
        if process.poll() is None:
            _kill_tree(process)


def stop_job(path):
    """End one job's worker at the user's request and return the job's final status.

    The lock keeps watch_job from reporting the ended worker as a failure. An active
    status without a worker (the app was killed) is also cleared.
    """
    with _lock:
        process = next((process for process, job_path in _workers.items()
                        if job_path == path and process.poll() is None), None)
        if process is not None:
            _kill_tree(process)
        job = json.loads(path.read_text(encoding="utf-8"))
        if job.get("status") in {"starting", "preparing", "running"}:
            job["status"] = "stopped"
            write_job(path, job)
        return job.get("status")


def stop_all():
    global _closing, _job
    with _lock:
        _closing = True
        workers = {process: path for process, path in _workers.items() if process.poll() is None}
        if _job is not None:
            _kernel.CloseHandle(_job)
            _job = None
        else:
            for process in workers:
                try:
                    if os.name == "nt":
                        process.kill()
                    else:
                        os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
        for process, path in workers.items():
            try:
                process.wait(timeout=5)
                _fail_incomplete_job(path, "AIKENSA Trainer closed before the job finished.")
            except (OSError, ValueError, subprocess.TimeoutExpired):
                logging.exception("Could not finish cleaning up an AIKENSA worker")
        _workers.clear()
