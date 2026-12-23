"""Run YOLO training outside the web server."""

import json
import os
import re
import sys
import time
import traceback
from pathlib import Path


def replace_file(temporary, path, attempts=40):
    """os.replace that waits out Windows sharing errors while the server reads the target."""
    for attempt in range(attempts):
        try:
            os.replace(temporary, path)
            return
        except PermissionError:
            if attempt == attempts - 1:
                raise
            time.sleep(0.05)


def write_job(path, job):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(job, indent=2), encoding="utf-8")
    replace_file(temporary, path)


def local_yolo_settings(directory):
    config = directory / "ultralytics-config"
    settings_dir = config / "Ultralytics"
    settings_dir.mkdir(parents=True, exist_ok=True)
    settings = {"sync": False, "api_key": "", "openai_api_key": "",
                "clearml": False, "comet": False, "dvc": False,
                "mlflow": False, "raytune": False, "tensorboard": False, "wandb": False}
    (settings_dir / "settings.json").write_text(json.dumps(settings), encoding="utf-8")
    os.environ["YOLO_CONFIG_DIR"] = str(config.resolve())
    os.environ.pop("ULTRALYTICS_API_KEY", None)


def effect_arguments(task, effects):
    """Train arguments that apply the robustness effects; fails instead of training without them."""
    if not effects:
        # No effects: detection/pose also switch off Ultralytics' own default blur/grey effects.
        return {} if task == "classify" else {"augmentations": []}
    from aikensa_trainer import augmentation

    augmentation.check_effects(effects)
    transforms = augmentation.build_transforms(effects)
    if task != "classify":
        # Detection/pose: Ultralytics' own Albumentations step. An empty list disables its default effects.
        return {"augmentations": transforms}
    return {"trainer": classification_trainer(effects=transforms)} if transforms else {}


def classification_trainer(effects=(), whole_image=False):
    """Classification trainer with the robustness effects and/or the whole image as model input.

    Ultralytics cuts a centered square out of validation and prediction images, so the ends of a long
    part are never seen. With whole_image every image is resized to the square instead. The validation
    transform is saved in the checkpoint and reused for prediction, also outside this app.
    """
    from torchvision import transforms as T
    from ultralytics.models.yolo.classify import ClassificationTrainer

    from aikensa_trainer import augmentation

    effect = [augmentation.ImageEffects(effects)] if effects else []

    class Trainer(ClassificationTrainer):
        def build_dataset(self, img_path, mode="train", batch=None):
            dataset = super().build_dataset(img_path, mode, batch)
            steps = dataset.torch_transforms.transforms
            resize = [T.Resize((self.args.imgsz, self.args.imgsz))] if whole_image else []
            if mode == "train":
                dataset.torch_transforms = T.Compose([*effect, *resize, *steps])
            elif whole_image:
                # Nested, so that prediction keeps this transform instead of rebuilding the centered square.
                dataset.torch_transforms = T.Compose([T.Compose(resize), *steps[1:]])
            return dataset

    return Trainer


def model_classes(model):
    from aikensa_trainer.model_info import class_list

    return class_list(model.names)


def check_classes(retrain, best):
    """Read the finished model again and keep its class list for the comparison on the page."""
    from ultralytics import YOLO

    try:
        retrain["result"] = model_classes(YOLO(str(best)))
    except Exception as exc:  # the training itself is finished and usable
        retrain["check_error"] = f"{type(exc).__name__}: {exc}"
        traceback.print_exc()


class LiveProgress:
    """Writes progress.json about once a second, so the page can show epochs, batches and losses while training.

    Showing progress must never end a training, so problems here are only logged.
    """

    EVENTS = ("on_train_start", "on_train_epoch_start", "on_train_batch_end", "on_val_start", "on_val_batch_end",
              "on_fit_epoch_end", "on_train_end")

    def __init__(self, path, interval=1.0):
        self.path, self.interval = path, interval
        self.data, self.written, self.epoch_started, self.batch_size = {"epoch": 0}, 0.0, None, None

    def attach(self, model):
        for event in self.EVENTS:
            model.add_callback(event, lambda source, event=event: self.handle(event, source))

    def handle(self, event, source):
        try:
            getattr(self, event)(source)
            now = time.monotonic()
            # Every change of phase is written at once; batches only when the last write is old enough.
            if not event.endswith("batch_end") or now - self.written >= self.interval:
                self.written = now
                write_job(self.path, self.data)
        except Exception:
            traceback.print_exc()

    def on_train_start(self, trainer):
        self.data = {"phase": "training", "epoch": trainer.start_epoch + 1, "epochs": trainer.epochs,
                     "batch": 0, "batches": len(trainer.train_loader)}
        self.batch_size = getattr(trainer, "batch_size", None)

    def on_train_epoch_start(self, trainer):
        self.epoch_started = time.monotonic()
        self.data.update(phase="training", epoch=trainer.epoch + 1, epochs=trainer.epochs, batch=0,
                         batches=len(trainer.train_loader))
        # Without enough GPU memory Ultralytics halves the batch in the first epoch and starts that epoch again.
        batch_size = getattr(trainer, "batch_size", None)
        if batch_size != self.batch_size:
            self.data["batch_used"] = batch_size

    def on_train_batch_end(self, trainer):
        if self.data["batch"] == 0 and "epoch_seconds" not in self.data:
            self.epoch_started = time.monotonic()  # the first batch waits for the workers and the GPU to start
        self.data["batch"] = min(self.data["batch"] + 1, self.data["batches"])
        if time.monotonic() - self.written >= self.interval and trainer.tloss:
            self.data["losses"] = {name: float(value) for name, value in trainer.tloss.items()}

    def on_val_start(self, validator):
        self.data.update(phase="validating", batch=0, batches=len(validator.dataloader))

    def on_val_batch_end(self, validator):
        self.data["batch"] = min(self.data["batch"] + 1, self.data["batches"])

    def on_fit_epoch_end(self, trainer):
        if self.epoch_started is not None:  # not for the final check of the best weights
            self.data["epoch_seconds"] = time.monotonic() - self.epoch_started
            self.epoch_started = None
        self.data["metrics"] = {name: float(value) for name, value in trainer.metrics.items() if name.startswith("metrics/")}

    def on_train_end(self, trainer):
        self.data.update(phase="finishing", batch=0, batches=0)


GPU_MEMORY = re.compile(r"out of memory|CUBLAS_STATUS_ALLOC_FAILED", re.IGNORECASE)
PC_MEMORY = re.compile(r"DataLoader worker \(pid|paging file|shared memory|\bshm\b|WinError 1455|error code: <1455>|\bMemoryError|"
                       r"bad.alloc|Unable to allocate|Cannot allocate memory|not enough memory|Insufficient memory", re.IGNORECASE)


def failure(exc, job, batch_used=None):
    """What job.json says about a failed training: advice when the memory was full, else the error itself."""
    text = f"{type(exc).__name__}: {exc}"
    if job.get("device") == "0" and GPU_MEMORY.search(text):
        batch = f"batch {job.get('batch')}" + (f" (reduced to {batch_used})" if batch_used else "")
        return {"error_code": "gpu_oom",
                "error": f"GPU out of memory with image size {job.get('imgsz')} and {batch}. Use a smaller image size or model, "
                         "a smaller batch, or stop other GPU work. See worker.log."}
    if PC_MEMORY.search(text):
        workers = (f"The {job['workers']} data loading workers need memory too: lower their number in Settings, or use 0. "
                   if job.get("workers") else "")
        return {"error_code": "ram_oom",
                "error": f"The PC may have run out of memory (RAM). {workers}A smaller batch or image size, or closing other "
                         f"programs, also helps. {text}"}
    return {"error": text}


def main(run_dir):
    directory = Path(run_dir)
    path = directory / "job.json"
    job = json.loads(path.read_text(encoding="utf-8"))
    live = LiveProgress(directory / "progress.json")
    built_in = job.get("augmentation") or {}  # what is missing there has the default of Ultralytics
    flips = {"horizontal": built_in.get("fliplr", 0.5) > 0, "vertical": built_in.get("flipud", 0.0) > 0}
    try:
        if job.get("retrain"):
            # Before the dataset is written: its class order is only right for the model it was planned with.
            job["status"] = "preparing"
            write_job(path, job)
            local_yolo_settings(directory)
            from ultralytics import YOLO

            if model_classes(YOLO(job["model"])) != job["retrain"]["names"]:
                raise ValueError("The model to retrain has other classes than when it was chosen. Choose it again")
        if "labeled" in job:
            from aikensa_trainer.dataset import DEFAULT_BOX_PADDING, export_labelme

            job["status"] = "preparing"
            write_job(path, job)
            settings = job["labeled"]
            job["dataset_counts"] = export_labelme(
                source=settings["source"], destination=directory / "dataset", task=job["task"],
                classes=settings["classes"], keypoints=settings["keypoints"],
                validation_fraction=settings["validation_fraction"], test_fraction=settings["test_fraction"],
                tile_size=settings["tile_size"], overlap=settings["overlap"], excluded_dir=settings["excluded_dir"],
                box_padding=settings.get("box_padding", DEFAULT_BOX_PADDING),
                rename=settings.get("rename"),
                horizontal_flip=flips["horizontal"], vertical_flip=flips["vertical"])
            write_job(path, job)
        elif "class_folders" in job:
            from aikensa_trainer.classification import prepare_folder_dataset

            job["status"] = "preparing"
            write_job(path, job)
            result = prepare_folder_dataset(job["class_folders"], Path(job["dataset"]))
            job["dataset_counts"] = result["counts"]
            write_job(path, job)
        elif job["task"] == "pose":
            from aikensa_trainer.dataset import check_flips

            check_flips(job["dataset"], **flips)
        local_yolo_settings(directory)
        from ultralytics import YOLO

        model = YOLO(job["model"], task=job["task"])
        if model.task != job["task"]:
            raise ValueError(f"Selected model task is {model.task}, not {job['task']}")
        job["status"] = "running"
        write_job(path, job)
        extra = dict(job.get("augmentation", {}))
        if job.get("effects") is not None:
            extra.update(effect_arguments(job["task"], job["effects"]))
        if job.get("image_area") == "whole":
            from aikensa_trainer import augmentation

            extra["trainer"] = classification_trainer(augmentation.build_transforms(job.get("effects") or []), True)
            extra["scale"] = 0.0  # no random crop: it could cut a defect out of an image labeled NG
        live.attach(model)
        model.train(data=job["dataset"], epochs=job["epochs"], imgsz=job["imgsz"],
                    batch=job["batch"], device=job["device"], project=str(directory),
                    name="output", exist_ok=False, workers=job.get("workers", 0), plots=True, **extra)
        if job.get("retrain"):
            check_classes(job["retrain"], directory / "output" / "weights" / "best.pt")
        job["status"] = "completed"
    except Exception as exc:
        job.update(failure(exc, job, live.data.get("batch_used")), status="failed")
        traceback.print_exc()
    if live.data.get("batch_used"):
        job["batch_used"] = live.data["batch_used"]
    write_job(path, job)


if __name__ == "__main__":
    main(sys.argv[1])
