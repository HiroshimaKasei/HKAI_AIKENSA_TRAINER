"""Read what a trained YOLO checkpoint knows: its task, class list, image size and keypoints.

    python -m aikensa_trainer.model_info <model.pt>

Runs outside the web server, because opening a checkpoint executes code stored in it and loads PyTorch.
The answer is the last line of the output, as JSON.
"""

import json
import sys
import tempfile
from pathlib import Path


def class_list(names):
    """Names in id order. Ids must run from 0 without gaps, as they do in every checkpoint Ultralytics saves."""
    if not isinstance(names, dict) or not names or sorted(names) != list(range(len(names))):
        raise ValueError("The model has no usable class list")
    return [str(names[index]) for index in range(len(names))]


def describe(path):
    from ultralytics import YOLO

    model = YOLO(str(path))
    arguments = (model.ckpt or {}).get("train_args") or {}
    size = arguments.get("imgsz")
    shape = getattr(model.model, "kpt_shape", None) or (getattr(model.model, "yaml", None) or {}).get("kpt_shape")
    return {"task": model.task, "names": class_list(model.names),
            "imgsz": size if type(size) is int else None,
            "keypoints": int(shape[0]) if model.task == "pose" and shape else None}


def main(path):
    from aikensa_trainer.worker import local_yolo_settings

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        local_yolo_settings(Path(folder))
        try:
            answer = describe(path)
        except Exception as exc:
            answer = {"error": f"{type(exc).__name__}: {exc}"}
    print("\n" + json.dumps(answer), flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
