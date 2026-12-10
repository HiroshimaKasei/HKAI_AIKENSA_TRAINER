"""Run YOLO training outside the web server."""

import json
import os
import sys
import traceback
from pathlib import Path


def write_job(path, job):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(job, indent=2), encoding="utf-8")
    os.replace(temporary, path)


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


def main(run_dir):
    directory = Path(run_dir)
    path = directory / "job.json"
    job = json.loads(path.read_text(encoding="utf-8"))
    try:
        if "labeled" in job:
            from aikensa_trainer.dataset import export_labelme

            job["status"] = "preparing"
            write_job(path, job)
            settings = job["labeled"]
            job["dataset_counts"] = export_labelme(
                source=settings["source"], destination=directory / "dataset", task=job["task"],
                classes=settings["classes"], keypoints=settings["keypoints"],
                validation_fraction=settings["validation_fraction"], test_fraction=settings["test_fraction"],
                tile_size=settings["tile_size"], overlap=settings["overlap"], excluded_dir=settings["excluded_dir"])
            write_job(path, job)
        elif "class_folders" in job:
            from aikensa_trainer.classification import prepare_folder_dataset

            job["status"] = "preparing"
            write_job(path, job)
            result = prepare_folder_dataset(job["class_folders"], Path(job["dataset"]))
            job["dataset_counts"] = result["counts"]
            write_job(path, job)
        local_yolo_settings(directory)
        from ultralytics import YOLO

        model = YOLO(job["model"], task=job["task"])
        if model.task != job["task"]:
            raise ValueError(f"Selected model task is {model.task}, not {job['task']}")
        job["status"] = "running"
        write_job(path, job)
        model.train(data=job["dataset"], epochs=job["epochs"], imgsz=job["imgsz"],
                    batch=job["batch"], device=job["device"], project=str(directory),
                    name="output", exist_ok=False, workers=0, plots=True, **job.get("augmentation", {}))
        job["status"] = "completed"
    except Exception as exc:
        job["status"] = "failed"
        job["error"] = f"{type(exc).__name__}: {exc}"
        traceback.print_exc()
    write_job(path, job)


if __name__ == "__main__":
    main(sys.argv[1])
