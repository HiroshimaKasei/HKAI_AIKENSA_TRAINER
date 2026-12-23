"""Project-local training jobs and run history."""

import csv
import json
import math
import subprocess
import sys
import threading
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from aikensa_trainer import augmentation as augment_settings
from aikensa_trainer import processes
from aikensa_trainer.settings import training_workers


def gpu_status():
    import torch

    if not torch.cuda.is_available():
        return {"available": False, "cuda": torch.version.cuda,
                "message": "CUDA is not available to PyTorch. Check the NVIDIA driver and CUDA-enabled PyTorch installation."}
    try:
        torch.ones(1, device="cuda:0").add_(1).cpu()
        free, total = torch.cuda.mem_get_info(0)
    except RuntimeError as exc:
        return {"available": False, "cuda": torch.version.cuda,
                "message": f"CUDA kernel check failed. Update your NVIDIA driver or install a compatible PyTorch build: {exc}"}
    capability = torch.cuda.get_device_capability(0)
    return {"available": True, "name": torch.cuda.get_device_name(0),
            "free_mib": free // 1048576, "total_mib": total // 1048576,
            "cuda": torch.version.cuda, "compute": f"{capability[0]}.{capability[1]}"}


def project_root(project):
    root = Path(project).expanduser().resolve()
    if not root.is_dir():
        raise ValueError("Choose an existing project folder")
    return root


def _classification_augmentation(data):
    if not isinstance(data, dict) or data.get("policy") not in ("randaugment", "autoaugment", "augmix", "off"):
        raise ValueError("Choose a classification augmentation policy")
    values = {}
    for key in ("horizontal", "vertical", "erasing", "crop", "color"):
        value = data.get(key)
        if type(value) not in (int, float) or not 0 <= value <= 100:
            raise ValueError("Augmentation settings must be between 0 and 100%")
        values[key] = value / 100
    policy = data["policy"] if data["policy"] != "off" else None
    return {"auto_augment": policy, "fliplr": values["horizontal"], "flipud": values["vertical"],
            "erasing": values["erasing"], "scale": values["crop"],
            "hsv_h": 0, "hsv_s": values["color"], "hsv_v": values["color"]}


def model_info(path):
    """Task, classes, image size and keypoints of a checkpoint, read in a process of its own."""
    file = Path(path).expanduser().resolve() if isinstance(path, str) and path.strip() else None
    if file is None or not file.is_file() or file.suffix.lower() != ".pt":
        raise ValueError("Choose an existing .pt model file")
    with processes.start_process([sys.executable, "-m", "aikensa_trainer.model_info", str(file)],
                                 cwd=str(Path(__file__).resolve().parent.parent), stdout=subprocess.PIPE,
                                 stderr=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace",
                                 creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)) as reader:
        try:
            output, _ = reader.communicate(timeout=180)
        except subprocess.TimeoutExpired:
            processes.end_process(reader)
            raise ValueError("The model could not be read in time") from None
    try:
        answer = json.loads(output.strip().splitlines()[-1])
    except (IndexError, ValueError):
        raise ValueError("The model could not be read. It may be damaged or not a YOLO model") from None
    if "error" in answer:
        raise ValueError(f"The model could not be read: {answer['error']}")
    return {"path": str(file), **answer}


def retrain_settings(data, task, labeled, model):
    """Classes of a retraining: the old model's in their order, then the new ones, and labels meant as an old class."""
    if task not in {"detect", "pose"} or labeled is None:
        raise ValueError("Retraining with fixed classes needs a labeled image folder in a detection or keypoint task")
    if not Path(model).is_file():
        raise ValueError("Choose the existing .pt model to retrain")
    if not isinstance(data, dict):
        raise ValueError("Invalid retraining settings")
    names, added, rename = data.get("names"), data.get("added", []), data.get("rename", {})
    if (not isinstance(names, list) or not names or not isinstance(added, list) or not isinstance(rename, dict) or
            any(not isinstance(name, str) or not name.strip() for name in [*names, *added]) or
            len({*names, *added}) != len(names) + len(added)):
        raise ValueError("Classes must be unique non-empty names")
    if any(label in names or label in added or target not in names for label, target in rename.items()):
        raise ValueError("A label can only be matched to a class of the old model")
    return {"names": names, "added": added, "rename": rename}


def start_training(data):
    root = project_root(data["project"])
    task = data["task"]
    experiment = _resolve_experiment(root, data.get("experiment"))
    if task not in {"detect", "pose", "classify"}:
        raise ValueError("Unsupported training task")
    workflow_file = root / ".aikensa" / "workflow.json"
    if workflow_file.is_file():
        workflow = json.loads(workflow_file.read_text(encoding="utf-8"))
        if not isinstance(workflow, dict) or workflow.get("task") not in {"detect", "pose", "classify"}:
            raise ValueError("Invalid workflow metadata")
        if task != workflow["task"]:
            raise ValueError(f"This workflow is configured for {workflow['task']} training")
    labeled, class_folders = data.get("labeled"), data.get("class_folders")
    augmentation = data.get("augmentation")
    if augmentation is not None:
        augmentation = (_classification_augmentation(augmentation) if task == "classify"
                        else augment_settings.validate_builtin(augmentation))
    effects = data.get("effects")
    if effects is not None:
        effects = augment_settings.validate_effects(effects)
        if effects:
            augment_settings.check_effects(effects)
    image_area = data.get("image_area")
    if image_area is not None and (task != "classify" or image_area not in {"whole", "center"}):
        raise ValueError("Choose the whole image or the centered square for classification")
    if image_area == "whole" and augmentation is not None:
        augmentation["scale"] = 0.0  # A random crop could cut the defect out of an NG image.
    preset = data.get("augmentation_preset")
    if preset is not None and preset not in {"off", "light", "standard", "strong", "custom"}:
        raise ValueError("Unknown augmentation preset")
    if labeled is not None:
        if not isinstance(labeled, dict) or task not in {"detect", "pose"} or class_folders is not None:
            raise ValueError("Labeled images support detection and pose training")
        if not isinstance(labeled["source"], str) or not labeled["source"].strip():
            raise ValueError("Choose an existing labeled image folder")
        source = Path(labeled["source"]).expanduser().resolve()
        excluded = root / ".aikensa"
        if not source.is_dir() or source == excluded or excluded in source.parents:
            raise ValueError("Choose an existing image folder outside the project .aikensa folder")
        classes = [name.strip() for name in labeled["classes"].split(",")]
        if not classes or any(not name for name in classes) or len(set(classes)) != len(classes):
            raise ValueError("Classes must be unique non-empty names")
        train_percent = float(labeled["train_percent"])
        val_percent = float(labeled["val_percent"])
        test_percent = float(labeled["test_percent"])
        if (not 0 < train_percent < 100 or not 0 < val_percent < 100 or
                not 0 <= test_percent < 100 or abs(train_percent + val_percent + test_percent - 100) > 1e-6):
            raise ValueError("Train and validation percentages must be positive and all splits must total 100%")
        keypoints = int(labeled["keypoints"])
        tile_size = int(labeled["tile_size"]) if labeled["tile_size"] else None
        overlap = float(labeled["overlap"])
        if keypoints < 1 or (tile_size is not None and tile_size < 1) or not 0 <= overlap < 1:
            raise ValueError("Invalid keypoint count, tile size, or overlap")
        # Pose boxes come from the keypoints plus a margin, given in percent of the image size.
        padding = labeled.get("box_padding")
        box_padding = 3.0 if padding in (None, "") else float(padding)
        if not math.isfinite(box_padding) or not 0 < box_padding <= 50:
            raise ValueError("Keypoint box padding must be more than 0% and at most 50% of the image size")
        labeled = {"source": str(source), "classes": classes, "keypoints": keypoints,
                   "validation_fraction": val_percent / 100, "test_fraction": test_percent / 100,
                   "tile_size": tile_size, "overlap": overlap, "excluded_dir": str(excluded),
                   "box_padding": box_padding / 100}
    elif class_folders is not None:
        if task != "classify":
            raise ValueError("Class folders support classification training")
        from aikensa_trainer.classification import folder_config

        class_folders = folder_config(class_folders, root)
    else:
        dataset = Path(data["dataset"]).expanduser().resolve()
        if task == "classify":
            if not (dataset / "train").is_dir() or not (dataset / "val").is_dir():
                raise ValueError("Classification dataset must contain train and val folders")
        elif not dataset.is_file() or dataset.suffix.lower() not in {".yaml", ".yml"}:
            raise ValueError("Select a YOLO dataset YAML file")
    model = data["model"].strip()
    if not model or (not Path(model).is_file() and (Path(model).name != model or not model.endswith(".pt"))):
        raise ValueError("Choose a local .pt file or an Ultralytics pretrained .pt model name")
    if Path(model).is_file():
        model = str(Path(model).resolve())
    retrain = data.get("retrain")
    if retrain is not None:
        retrain = retrain_settings(retrain, task, labeled, model)
        labeled.update(classes=[*retrain["names"], *retrain["added"]], rename=retrain["rename"])
    epochs, imgsz, batch = int(data["epochs"]), int(data["imgsz"]), int(data["batch"])
    if not 1 <= epochs <= 10000 or not 32 <= imgsz <= 4096 or not 1 <= batch <= 128:
        raise ValueError("Invalid epochs, image size, or batch size")
    device = data["device"]
    if device not in {"cpu", "0"}:
        raise ValueError("Select CPU or GPU 0")
    gpu = gpu_status()
    if device == "0" and not gpu["available"]:
        raise ValueError(gpu["message"])
    workers = training_workers()
    run_id = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:8]
    run_dir = root / ".aikensa" / "runs" / run_id
    if labeled is not None:
        dataset = run_dir / "dataset" / "dataset.yaml"
    elif class_folders is not None:
        dataset = run_dir / "dataset"
    run_dir.mkdir(parents=True)
    job = {"id": run_id, "task": task, "dataset": str(dataset), "model": model,
           "epochs": epochs, "imgsz": imgsz, "batch": batch, "device": device, "workers": workers,
           "status": "starting", "created": datetime.now(timezone.utc).isoformat(),
           "experiment": experiment}
    if labeled is not None:
        job["labeled"] = labeled
    if retrain is not None:
        job["retrain"] = retrain
    if class_folders is not None:
        job["class_folders"] = class_folders
    if augmentation is not None:
        job["augmentation"] = augmentation
    if image_area is not None:
        job["image_area"] = image_area
    if effects is not None:
        job["effects"] = effects
    if preset is not None:
        job["augmentation_preset"] = preset
    (run_dir / "job.json").write_text(json.dumps(job, indent=2), encoding="utf-8")
    log = (run_dir / "worker.log").open("w", encoding="utf-8")
    try:
        process = processes.start_process([sys.executable, "-m", "aikensa_trainer.worker", str(run_dir)],
                                          job_path=run_dir / "job.json",
                                          cwd=str(Path(__file__).resolve().parent.parent),
                                          stdout=log, stderr=subprocess.STDOUT,
                                          creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except OSError:
        job["status"] = "failed"
        (run_dir / "job.json").write_text(json.dumps(job, indent=2), encoding="utf-8")
        raise
    finally:
        log.close()
    # A worker that dies without writing its status (closed console, native crash) marks the run failed.
    threading.Thread(target=processes.watch_job, args=(process, run_dir / "job.json"), daemon=True).start()
    return {"id": run_id, "pid": process.pid}


def _started(run):
    """Start time of a run, from its record or else from its id; imported runs have neither and count last."""
    try:
        return datetime.fromisoformat(run["created"]).timestamp()
    except (KeyError, TypeError, ValueError):
        pass
    try:
        return datetime.strptime(str(run.get("id"))[:15], "%Y%m%d-%H%M%S").replace(tzinfo=timezone.utc).timestamp()
    except ValueError:
        return math.inf


def _number_runs(result):
    """Count each sub-project's runs from the oldest: "Run 1", "Run 2" in Results and in export names."""
    groups = {}
    for run in result:
        groups.setdefault(run["experiment"].casefold(), []).append(run)
    for members in groups.values():
        members.sort(key=lambda run: (_started(run), str(run.get("id"))))
        for number, run in enumerate(members, start=1):
            run.update(number=number, group_size=len(members))


def _read_run(path):
    return processes.close_lost_job(path, json.loads(path.read_text(encoding="utf-8")),
                                    " Weights saved until then can still be used.")


def runs(project):
    root = project_root(project) / ".aikensa" / "runs"
    result = []
    if not root.is_dir():
        return result
    for path in sorted(root.glob("*/job.json"), reverse=True):
        try:
            job = _read_run(path)
            # Runs from before sub-projects existed are shown under Default; their files are not changed.
            if not isinstance(job.get("experiment"), str) or not job["experiment"]:
                job["experiment"] = DEFAULT_EXPERIMENT
            output = Path(job["external_output"]) if "external_output" in job else path.parent / "output"
            for key in ("best", "last"):
                weights = output / "weights" / f"{key}.pt"
                # A last.pt that was cut off by a stop or a full disk cannot be tried, retrained or exported.
                usable = zipfile.is_zipfile(weights) if key == "last" else weights.is_file()
                job[key] = str(weights) if usable else None
            csv_path = output / "results.csv"
            if csv_path.is_file():
                with csv_path.open(encoding="utf-8-sig", newline="") as stream:
                    rows = list(csv.DictReader(stream))
                if rows:
                    job["metrics"] = {key.strip(): value.strip() for key, value in rows[-1].items() if key and value}
            result.append(job)
        except (OSError, ValueError, json.JSONDecodeError) as exc:
            result.append({"id": path.parent.name, "status": "unreadable", "error": str(exc),
                           "experiment": DEFAULT_EXPERIMENT})
    _number_runs(result)
    return result


def _live_progress(directory):
    try:
        return json.loads((directory / "progress.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None  # nothing reported yet


def running_trainings():
    """Every training this app runs now, in whichever task, and the number of its other running jobs."""
    paths, others = processes.running_jobs()
    trainings = []
    for path in paths:
        try:
            job = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if job.get("status") in ACTIVE_STATUSES:
            progress = _live_progress(path.parent) or {}
            trainings.append({"project": str(path.parents[3]), "id": job.get("id"), "model": job.get("model"),
                              "epoch": progress.get("epoch"), "epochs": job.get("epochs")})
    return {"trainings": trainings, "jobs": len(others)}


def run_progress(project, run=None):
    """The run the Train page shows: the newest active one, else the given one with its final status.

    "running" lists what the app runs in every task; it is also asked for without an open project.
    """
    running = running_trainings()
    if not project:
        return {"run": None, "running": running}
    root = project_root(project) / ".aikensa" / "runs"
    shown = None
    for path in sorted(root.glob("*/job.json"), reverse=True) if root.is_dir() else ():
        try:
            job = _read_run(path)
        except (OSError, ValueError):
            continue  # Results lists unreadable runs
        active = job.get("status") in ACTIVE_STATUSES
        if not active and (shown is not None or path.parent.name != run):
            continue
        shown = {key: job.get(key) for key in ("id", "status", "error", "error_code", "model", "experiment", "epochs", "imgsz",
                                               "batch", "batch_used", "workers", "retrain", "dataset_counts")}
        shown["progress"] = _live_progress(path.parent)
        if active:
            break
    return {"run": shown, "running": running}


def import_run(project, folder, experiment=None):
    import yaml

    root = project_root(project)
    experiment = _resolve_experiment(root, experiment)
    source = Path(folder).resolve()
    if not (source / "weights" / "best.pt").is_file() or not (source / "args.yaml").is_file():
        raise ValueError("Select an Ultralytics run folder containing args.yaml and weights/best.pt")
    for existing in runs(project):
        if existing.get("external_output") == str(source):
            raise ValueError("This run is already imported into the project")
    try:
        args = yaml.safe_load((source / "args.yaml").read_text(encoding="utf-8"))
    except yaml.YAMLError as exc:
        raise ValueError(f"Invalid run args.yaml: {exc}") from exc
    if not isinstance(args, dict):
        raise ValueError("Invalid run args.yaml")
    run_id = "import-" + uuid.uuid4().hex[:8]
    directory = root / ".aikensa" / "runs" / run_id
    directory.mkdir(parents=True)
    job = {"id": run_id, "status": "imported", "task": args.get("task", "unknown"),
           "model": str(args.get("model", "unknown")), "dataset": str(args.get("data", "unknown")),
           "external_output": str(source), "experiment": experiment}
    for key in ("imgsz", "epochs", "batch"):
        if type(args.get(key)) is int:
            job[key] = args[key]
    (directory / "job.json").write_text(json.dumps(job, indent=2), encoding="utf-8")
    return {"id": run_id}


# ---- Sub-projects: named groups of runs that share one task's images and labels ----
DEFAULT_EXPERIMENT = "Default"
ACTIVE_STATUSES = {"starting", "preparing", "running"}


def experiment_name(value):
    """Normalise a sub-project name: 1-60 printable characters, inner whitespace collapsed."""
    if value is None or value == "":
        return DEFAULT_EXPERIMENT
    if not isinstance(value, str):
        raise ValueError("Sub-project names must be text")
    name = " ".join(value.split())
    if not 1 <= len(name) <= 60 or any(ord(character) < 32 or ord(character) == 127 for character in name):
        raise ValueError("Sub-project names need 1 to 60 characters")
    return name


def _experiments_path(root):
    return root / ".aikensa" / "experiments.json"


def _saved_experiments(root):
    path = _experiments_path(root)
    if not path.is_file():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    if (not isinstance(data, dict) or not isinstance(data.get("experiments"), list) or
            any(not isinstance(item, dict) or not isinstance(item.get("name"), str) for item in data["experiments"])):
        raise ValueError(f"Invalid sub-project list: {path}")
    return data["experiments"]


def _run_experiments(root):
    """Sub-project of each run, read from job.json alone (no metrics or logs)."""
    names = []
    for path in sorted((root / ".aikensa" / "runs").glob("*/job.json")):
        try:
            job = json.loads(path.read_text(encoding="utf-8"))
            name = job.get("experiment") if isinstance(job, dict) else None
            names.append(name if isinstance(name, str) and name else DEFAULT_EXPERIMENT)
        except (OSError, ValueError):
            names.append(DEFAULT_EXPERIMENT)
    return names


def experiments(project):
    """Saved sub-projects in creation order, then any only known from runs; Default when nothing else exists."""
    root = project_root(project)
    counts = {}
    for name in _run_experiments(root):
        counts[name] = counts.get(name, 0) + 1
    result, seen = [], set()

    def add(name, created=None):
        if name.casefold() in seen:
            return
        seen.add(name.casefold())
        runs_count = sum(count for key, count in counts.items() if key.casefold() == name.casefold())
        result.append({"name": name, "runs": runs_count, "created": created})

    if any(name.casefold() == DEFAULT_EXPERIMENT.casefold() for name in counts):
        add(DEFAULT_EXPERIMENT)
    for item in _saved_experiments(root):
        add(item["name"], item.get("created"))
    for name in counts:
        add(name)
    if not result:
        add(DEFAULT_EXPERIMENT)
    return result


def _resolve_experiment(root, value):
    """Reuse the existing spelling of a sub-project name, so "baseline" joins "Baseline"."""
    name = experiment_name(value)
    known = [item["name"] for item in _saved_experiments(root)] + _run_experiments(root)
    return next((item for item in known if item.casefold() == name.casefold()), name)


def create_experiment(project, name):
    root = project_root(project)
    if not isinstance(name, str) or not name.strip():
        raise ValueError("Enter a sub-project name")
    name = experiment_name(name)
    if any(item["name"].casefold() == name.casefold() for item in experiments(project)):
        raise ValueError("A sub-project with this name already exists")
    saved = _saved_experiments(root)
    saved.append({"name": name, "created": datetime.now(timezone.utc).isoformat()})
    from aikensa_trainer.worker import replace_file

    path = _experiments_path(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps({"experiments": saved}, ensure_ascii=False, indent=2), encoding="utf-8")
    replace_file(temporary, path)
    return {"name": name, "experiments": experiments(project)}


def move_run(project, run_id, experiment):
    """Put a finished run into another sub-project; active runs are left to their worker."""
    root = project_root(project)
    runs_root = (root / ".aikensa" / "runs").resolve()
    directory = (runs_root / str(run_id)).resolve()
    path = directory / "job.json"
    if directory.parent != runs_root or not path.is_file():
        raise ValueError("Training run not found")
    job = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(job, dict):
        raise ValueError("Training run is unreadable")
    if job.get("status") in ACTIVE_STATUSES:
        raise ValueError("Wait until the run finishes before moving it")
    job["experiment"] = _resolve_experiment(root, experiment)
    from aikensa_trainer.worker import write_job

    write_job(path, job)
    return {"id": job.get("id", run_id), "experiment": job["experiment"]}

