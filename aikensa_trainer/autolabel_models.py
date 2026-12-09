"""Download supported annotation checkpoints to the user's persistent cache."""

import shutil
from http.client import HTTPException
from stat import S_ISREG
from urllib.request import urlopen

from filelock import FileLock

from aikensa_trainer import settings


ULTRALYTICS_RELEASE = "https://github.com/ultralytics/assets/releases/download/v8.4.0"
SAM_HUGE_URL = "https://dl.fbaipublicfiles.com/segment_anything/sam_vit_h_4b8939.pth"

# Published asset sizes, in bytes. SAM Huge uses Meta's original checkpoint.
SAM_MODELS = {
    "mobile_sam.pt": 40728226,
    "sam_b.pt": 375042383,
    "sam_l.pt": 1249524607,
    "sam_h.pt": 2564550879,
    "sam2_t.pt": 78064050,
    "sam2_s.pt": 92278178,
    "sam2_b.pt": 161894082,
    "sam2_l.pt": 449203114,
    "sam2.1_t.pt": 78105722,
    "sam2.1_s.pt": 92319866,
    "sam2.1_b.pt": 161935802,
    "sam2.1_l.pt": 449239354,
}
YOLOE_MODELS = {
    "yoloe-11s-seg.pt": 27803986,
    "yoloe-11m-seg.pt": 60276714,
    "yoloe-11l-seg.pt": 70982416,
    "yoloe-26n-seg.pt": 11710443,
    "yoloe-26s-seg.pt": 31072171,
    "yoloe-26m-seg.pt": 70443185,
    "yoloe-26l-seg.pt": 79417413,
    "yoloe-26x-seg.pt": 171640453,
    "yoloe-v8s-seg.pt": 31135890,
    "yoloe-v8m-seg.pt": 65800690,
    "yoloe-v8l-seg.pt": 107405586,
}
PRETRAINED_MODELS = SAM_MODELS | YOLOE_MODELS


def _cached(path, size):
    try:
        info = path.stat()
    except FileNotFoundError:
        return False
    return S_ISREG(info.st_mode) and info.st_size == size


def prepare(name):
    if not isinstance(name, str) or name not in PRETRAINED_MODELS:
        raise ValueError("Choose a supported SAM or YOLOE model")
    size = PRETRAINED_MODELS[name]
    cache = settings.SETTINGS_PATH.parent / "models"
    destination = cache / name
    if _cached(destination, size):
        return destination
    cache.mkdir(parents=True, exist_ok=True)
    with FileLock(cache / f"{name}.lock"):
        if _cached(destination, size):
            return destination
        partial = cache / f"{name}.part"
        url = SAM_HUGE_URL if name == "sam_h.pt" else f"{ULTRALYTICS_RELEASE}/{name}"
        try:
            with urlopen(url, timeout=60) as response, partial.open("wb") as target:
                shutil.copyfileobj(response, target, length=1024 * 1024)
            if not _cached(partial, size):
                raise OSError("Downloaded file size does not match the published checkpoint")
            partial.replace(destination)
        except (OSError, HTTPException) as exc:
            raise OSError(f"Could not download {name}: {exc}") from exc
        finally:
            partial.unlink(missing_ok=True)
    return destination
