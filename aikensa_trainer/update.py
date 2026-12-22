"""Start-up checks of the desktop app: fast-forward update and installed packages.

``python -m aikensa_trainer.update`` exits with 1 when a package is missing or too old.
"""

import os
import subprocess
import sys
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REMOTES = {
    "https://github.com/HiroshimaKasei/HKAI_AIKENSA_TRAINER.git",
    "https://github.com/HiroshimaKasei/HKAI_AIKENSA_TRAINER",
    "git@github.com:HiroshimaKasei/HKAI_AIKENSA_TRAINER.git",
}


def _git(root, *args, timeout=15):
    # Never prompt: the app has no console to answer in.
    return subprocess.run(
        ["git", "-c", "credential.interactive=never", *args], cwd=root, capture_output=True, text=True,
        encoding="utf-8", errors="replace", timeout=timeout, stdin=subprocess.DEVNULL,
        env={**os.environ, "GIT_TERMINAL_PROMPT": "0"}, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))


def pull_update(root=ROOT):
    """Fast-forward a clean checkout of the expected repository. Returns a result code; never changes local work."""
    try:
        top = _git(root, "rev-parse", "--show-toplevel")
        if top.returncode or Path(top.stdout.strip()).resolve() != Path(root).resolve():
            return "no_source"
        if _git(root, "remote", "get-url", "origin").stdout.strip() not in REMOTES:
            return "no_source"
        changes = _git(root, "status", "--porcelain", "--untracked-files=normal", timeout=30)
        if changes.returncode or changes.stdout.strip():
            return "local_changes"
        upstream = _git(root, "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}")
        if upstream.returncode or not upstream.stdout.startswith("origin/"):
            return "no_source"
        before = _git(root, "rev-parse", "HEAD").stdout
        if _git(root, "pull", "--ff-only", "--no-rebase", timeout=120).returncode:
            return "failed"
        return "current" if _git(root, "rev-parse", "HEAD").stdout == before else "updated"
    except FileNotFoundError:
        return "no_git"
    except (OSError, subprocess.TimeoutExpired):
        return "failed"


def missing_packages(requirements=None):
    """Names of required packages that are absent or too old (metadata only, so it is quick).

    A version above the upper bound is left alone: it works on existing installations.
    """
    from packaging.requirements import Requirement
    from packaging.version import Version

    path = requirements or Path(__file__).with_name("requirements.txt")
    missing = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.split(" #")[0].strip()
        if not line or line.startswith("#"):
            continue
        requirement = Requirement(line)
        if requirement.marker is not None and not requirement.marker.evaluate():
            continue  # for another operating system
        try:
            installed = version(requirement.name)
        except PackageNotFoundError:
            installed = None
        minimums = [Version(item.version) for item in requirement.specifier if item.operator == ">="]
        if installed is None or any(Version(installed) < minimum for minimum in minimums):
            missing.append(requirement.name)
    # PyTorch is installed separately, from the CUDA wheel index.
    for name in ("torch", "torchvision"):
        try:
            version(name)
        except PackageNotFoundError:
            missing.append(name)
    return missing


if __name__ == "__main__":
    names = missing_packages()
    if names:
        print("Missing or outdated: " + ", ".join(names), flush=True)
    sys.exit(1 if names else 0)
