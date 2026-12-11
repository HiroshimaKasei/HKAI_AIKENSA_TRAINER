"""Training data augmentation: validated settings, Albumentations effects and previews.

Two layers are configured:

* Ultralytics built-in augmentation (color, rotation, shift, scale, flips, mosaic, mixup) for detection and pose,
  passed straight to ``model.train``. Classification keeps its own policy settings (see training.py).
* Image-only robustness effects (blur, noise, compression, lighting...) built with Albumentations. They never move
  pixels, so boxes, keypoints and class labels stay valid without any label handling.

Effects are stored in job.json as plain dicts and rebuilt in the training worker. If Albumentations is missing the
worker fails the run instead of training without the requested effects.
"""

import base64
import io
import random
from pathlib import Path

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff", ".webp"}
PREVIEW_LIMIT = 12
PREVIEW_SIZE = 480

# Ultralytics built-in augmentation for detection/pose: (payload key, train argument, maximum, divisor).
BUILTIN = (
    ("hue", "hsv_h", 100, 100),
    ("saturation", "hsv_s", 100, 100),
    ("brightness", "hsv_v", 100, 100),
    ("rotation", "degrees", 180, 1),
    ("translate", "translate", 90, 100),
    ("scale", "scale", 90, 100),
    ("horizontal", "fliplr", 100, 100),
    ("vertical", "flipud", 100, 100),
    ("mosaic", "mosaic", 100, 100),
    ("mixup", "mixup", 100, 100),
)

EFFECTS = ("blur", "motion_blur", "defocus", "gauss_noise", "iso_noise", "jpeg", "downscale",
           "brightness_contrast", "gamma", "clahe", "shadow", "sharpen", "grayscale")


def _odd(value):
    value = max(3, int(round(value)))
    return value if value % 2 else value + 1


def _effect(A, name, strength):
    """Return the Albumentations transform for one effect at strength 1..100 (always applied, p=1)."""
    s = strength / 100
    if name == "blur":
        return A.Blur(blur_limit=(3, _odd(3 + 12 * s)), p=1)
    if name == "motion_blur":
        return A.MotionBlur(blur_limit=(3, _odd(3 + 22 * s)), p=1)
    if name == "defocus":
        return A.Defocus(radius=(1, max(2, round(1 + 7 * s))), alias_blur=(0.1, 0.5), p=1)
    if name == "gauss_noise":
        return A.GaussNoise(std_range=(0.01, 0.01 + 0.19 * s), p=1)
    if name == "iso_noise":
        return A.ISONoise(color_shift=(0.01, 0.01 + 0.09 * s), intensity=(0.1, 0.1 + 0.8 * s), p=1)
    if name == "jpeg":
        return A.ImageCompression(quality_range=(max(5, round(95 - 85 * s)), 95), p=1)
    if name == "downscale":
        return A.Downscale(scale_range=(max(0.1, round(0.95 - 0.75 * s, 2)), 0.95), p=1)
    if name == "brightness_contrast":
        return A.RandomBrightnessContrast(brightness_limit=0.05 + 0.3 * s, contrast_limit=0.05 + 0.35 * s, p=1)
    if name == "gamma":
        return A.RandomGamma(gamma_limit=(round(100 - 50 * s), round(100 + 60 * s)), p=1)
    if name == "clahe":
        return A.CLAHE(clip_limit=(1, 1 + 5 * s), p=1)
    if name == "shadow":
        return A.RandomShadow(num_shadows_limit=(1, 1 + round(2 * s)), shadow_dimension=5,
                              shadow_intensity_range=(0.2, 0.2 + 0.6 * s), p=1)
    if name == "sharpen":
        return A.Sharpen(alpha=(0.1, 0.1 + 0.7 * s), lightness=(0.8, 1.2), p=1)
    if name == "grayscale":
        return A.ToGray(p=1)
    raise ValueError(f"Unknown augmentation effect: {name}")


def validate_builtin(data):
    """Detection/pose built-in augmentation in percent (rotation in degrees) -> Ultralytics train arguments."""
    if not isinstance(data, dict):
        raise ValueError("Augmentation settings must be an object")
    result = {}
    for key, argument, maximum, divisor in BUILTIN:
        value = data.get(key)
        if type(value) not in (int, float) or not 0 <= value <= maximum:
            raise ValueError(f"Augmentation setting {key} must be between 0 and {maximum}")
        result[argument] = value / divisor
    return result


def validate_effects(effects):
    """Return [{name, chance, strength}] with chance 1..100 and strength 1..100; chance 0 drops the effect."""
    if effects is None:
        return []
    if not isinstance(effects, list) or len(effects) > len(EFFECTS):
        raise ValueError("Robustness effects must be a list")
    result, seen = [], set()
    for item in effects:
        if not isinstance(item, dict) or item.get("name") not in EFFECTS:
            raise ValueError("Unknown robustness effect")
        name = item["name"]
        if name in seen:
            raise ValueError(f"Robustness effect {name} is listed twice")
        seen.add(name)
        chance, strength = item.get("chance"), item.get("strength", 50)
        if type(chance) not in (int, float) or not 0 <= chance <= 100:
            raise ValueError("Effect chance must be between 0 and 100%")
        if type(strength) not in (int, float) or not 1 <= strength <= 100:
            raise ValueError("Effect strength must be between 1 and 100")
        if chance > 0:
            result.append({"name": name, "chance": chance, "strength": strength})
    return result


def require_albumentations():
    try:
        import os

        os.environ.setdefault("NO_ALBUMENTATIONS_UPDATE", "1")
        import albumentations as A
    except ImportError as exc:
        raise RuntimeError("Robustness effects need the albumentations package. Start the app with "
                           "Run AIKENSA Trainer.bat to install it, or turn the effects off.") from exc
    return A


def build_transforms(effects):
    """Albumentations transforms for validated effects, each applied independently with its chance."""
    A = require_albumentations()
    transforms = []
    for item in validate_effects(effects):
        transform = _effect(A, item["name"], item["strength"])
        transform.p = item["chance"] / 100
        transforms.append(transform)
    return transforms


def check_effects(effects):
    """Apply every effect once (p=1) so invalid settings fail the job; Ultralytics would only log and skip them."""
    import numpy as np

    A = require_albumentations()
    image = np.random.default_rng(0).integers(0, 255, (96, 96, 3), dtype=np.uint8)
    for item in validate_effects(effects):
        output = _effect(A, item["name"], item["strength"])(image=image)["image"]
        if output.shape != image.shape or output.dtype != image.dtype:
            raise ValueError(f"Robustness effect {item['name']} changed the image size or type")


class ImageEffects:
    """Apply effects to a PIL image (classification training transforms receive PIL RGB images)."""

    def __init__(self, transforms):
        A = require_albumentations()
        self.transform = A.Compose(transforms)

    def __call__(self, image):
        import numpy as np
        from PIL import Image

        return Image.fromarray(self.transform(image=np.asarray(image))["image"])


def _images(folder, limit=2000):
    found = []
    for path in sorted(Path(folder).rglob("*")):
        if ".aikensa" in path.parts or path.suffix.lower() not in IMAGE_SUFFIXES or not path.is_file():
            continue
        found.append(path)
        if len(found) >= limit:
            break
    return found


def preview(data):
    """Augment one image several times with the given effects; returns JPEG data URLs and the effects applied."""
    import numpy as np
    from PIL import Image, ImageOps

    source = data.get("path")
    if not isinstance(source, str) or not source.strip():
        raise ValueError("Choose an image or folder to preview")
    source = Path(source).expanduser()
    if source.is_dir():
        images = _images(source)
        if not images:
            raise ValueError("No images found in that folder")
        index = data.get("index", 0)
        if type(index) is not int or index < 0:
            raise ValueError("Invalid preview image index")
        path, total, index = images[index % len(images)], len(images), index % len(images)
    elif source.is_file() and source.suffix.lower() in IMAGE_SUFFIXES:
        path, total, index = source, 1, 0
    else:
        raise ValueError("Choose an existing image or folder to preview")
    count = data.get("count", 6)
    if type(count) is not int or not 1 <= count <= PREVIEW_LIMIT:
        raise ValueError(f"Preview count must be between 1 and {PREVIEW_LIMIT}")
    effects = validate_effects(data.get("effects"))
    A = require_albumentations()
    with Image.open(path) as image:
        image = ImageOps.exif_transpose(image).convert("RGB")
        width, height = image.size
        image.thumbnail((PREVIEW_SIZE * 2, PREVIEW_SIZE * 2))
        base = np.asarray(image)
    rng = random.Random(data.get("seed") if type(data.get("seed")) is int else None)
    built = [(item["name"], item["chance"] / 100, _effect(A, item["name"], item["strength"])) for item in effects]

    def encode(array):
        output = Image.fromarray(array)
        output.thumbnail((PREVIEW_SIZE, PREVIEW_SIZE))
        buffer = io.BytesIO()
        output.save(buffer, "JPEG", quality=88)
        return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")

    variants = []
    for _ in range(count):
        array, applied = base, []
        for name, chance, transform in built:
            if rng.random() < chance:
                transform.set_random_seed(rng.randrange(2 ** 31))
                array = transform(image=array)["image"]
                applied.append(name)
        variants.append({"image": encode(array), "applied": applied})
    return {"path": str(path), "index": index, "total": total, "width": width, "height": height,
            "original": encode(base), "variants": variants}
