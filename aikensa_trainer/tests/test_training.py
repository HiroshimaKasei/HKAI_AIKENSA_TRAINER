import csv
import json
import os
import sys
import tempfile
import time
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer import processes
from aikensa_trainer.run_results import delete_run, run_histories
from aikensa_trainer.training import (create_experiment, experiment_name, experiments, import_run, move_run, runs,
                                      model_info, run_progress, start_training)
from aikensa_trainer.model_info import class_list
from aikensa_trainer.worker import LiveProgress, main as run_worker


class TrainingTests(unittest.TestCase):
    def setUp(self):
        workers = patch("aikensa_trainer.training.training_workers", return_value=3)
        workers.start()
        self.addCleanup(workers.stop)
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def test_import_history_and_metrics_without_copying(self):
        source = self.root / "old_run"
        (source / "weights").mkdir(parents=True)
        (source / "weights" / "best.pt").write_bytes(b"weights")
        (source / "args.yaml").write_text("task: detect\nmodel: yolo.pt\ndata: dataset.yaml\n")
        with (source / "results.csv").open("w", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(["epoch", "metrics/mAP50(B)"])
            writer.writerow(["1", "0.75"])
        imported = import_run(self.root, source)
        result = runs(self.root)[0]
        self.assertEqual(result["id"], imported["id"])
        self.assertEqual(result["metrics"]["metrics/mAP50(B)"], "0.75")
        self.assertEqual(result["best"], str(source / "weights" / "best.pt"))
        with self.assertRaisesRegex(ValueError, "already imported"):
            import_run(self.root, source)

    def test_rejects_gpu_unavailable_before_creating_run(self):
        dataset = self.root / "dataset.yaml"
        dataset.write_text("{}")
        with patch("aikensa_trainer.training.gpu_status", return_value={"available": False, "message": "CUDA unavailable"}):
            with self.assertRaisesRegex(ValueError, "CUDA unavailable"):
                start_training({"project": str(self.root), "task": "detect", "dataset": str(dataset),
                                "model": "yolo.pt", "epochs": 1, "imgsz": 640, "batch": 1, "device": "0"})
        self.assertFalse((self.root / ".aikensa").exists())

    def test_malformed_run_config_is_rejected(self):
        source = self.root / "old_run"
        (source / "weights").mkdir(parents=True)
        (source / "weights" / "best.pt").write_bytes(b"weights")
        (source / "args.yaml").write_text("broken: [")
        with self.assertRaisesRegex(ValueError, "Invalid run args.yaml"):
            import_run(self.root, source)

    def test_train_from_saved_labels_prepares_run_and_starts_training(self):
        for i in range(5):
            Image.new("RGB", (50, 50)).save(self.root / f"{i}.png")
            (self.root / f"{i}.json").write_text(json.dumps({
                "imageWidth": 50, "imageHeight": 50,
                "shapes": [{"label": "item", "shape_type": "rectangle", "points": [[5, 5], [20, 20]]}]
            }))
        data = {"project": str(self.root), "task": "detect", "model": "yolo.pt",
                "epochs": 1, "imgsz": 64, "batch": 1, "device": "cpu",
                "labeled": {"source": str(self.root), "classes": "item", "keypoints": 1,
                            "train_percent": 60, "val_percent": 20, "test_percent": 20,
                            "tile_size": "", "overlap": .2}}
        with patch("aikensa_trainer.training.gpu_status", return_value={"available": False}), \
                patch("aikensa_trainer.training.subprocess.Popen", return_value=Mock(pid=123)), \
                patch("aikensa_trainer.processes.watch_job"):
            result = start_training(data)
        run_dir = self.root / ".aikensa" / "runs" / result["id"]
        model = Mock(task="detect")
        with patch.dict(sys.modules, {"ultralytics": types.SimpleNamespace(YOLO=Mock(return_value=model))}), \
                patch.dict(os.environ):
            run_worker(run_dir)
        job = json.loads((run_dir / "job.json").read_text())
        self.assertEqual(job["status"], "completed")
        self.assertEqual((job["workers"], model.train.call_args.kwargs["workers"]), (3, 3))
        self.assertEqual([job["dataset_counts"][k] for k in ("train", "val", "test")], [3, 1, 1])
        self.assertEqual(model.train.call_args.kwargs["data"], str(run_dir / "dataset" / "dataset.yaml"))
        self.assertTrue((run_dir / "dataset" / "images" / "test").is_dir())

    def run_with(self, train, **job):
        directory = self.root / ".aikensa" / "runs" / "live"
        directory.mkdir(parents=True, exist_ok=True)
        (directory / "job.json").write_text(json.dumps({
            "id": "live", "task": "detect", "dataset": "data.yaml", "model": "yolo.pt", "epochs": 2, "imgsz": 64,
            "batch": 1, "device": "cpu", "status": "starting", **job}))
        callbacks = {}
        model = Mock(task="detect", add_callback=lambda event, call: callbacks.setdefault(event, call))
        model.train = lambda **options: train(callbacks)
        with patch.dict(sys.modules, {"ultralytics": types.SimpleNamespace(YOLO=Mock(return_value=model))}), \
                patch.dict(os.environ), patch("traceback.print_exc"):
            run_worker(directory)
        return directory, json.loads((directory / "job.json").read_text())

    def retraining(self):
        """Labels of two kinds, one spelled differently, and an old model with a class nobody labeled."""
        for i in range(4):
            Image.new("RGB", (100, 80)).save(self.root / f"{i}.png")
            (self.root / f"{i}.json").write_text(json.dumps({"imageWidth": 100, "imageHeight": 80, "shapes": [
                {"label": label, "shape_type": "rectangle", "points": [[10 + 20 * n, 10], [20 + 20 * n, 20]]}
                for n, label in enumerate(("BROWNCLIP", "CLIPWHITE", "GREENCLIP"))]}))
        model = self.root / "old.pt"
        model.write_bytes(b"weights")
        return {"project": str(self.root), "task": "detect", "model": str(model), "epochs": 1, "imgsz": 64, "batch": 1,
                "device": "cpu", "labeled": {"source": str(self.root), "classes": "ignored", "keypoints": 1,
                                             "train_percent": 50, "val_percent": 50, "test_percent": 0, "tile_size": "", "overlap": .2},
                "retrain": {"names": ["WHITECLIP", "BROWNCLIP", "HOLE"], "added": ["GREENCLIP"], "rename": {"CLIPWHITE": "WHITECLIP"}}}

    def retrain(self, data, old, new):
        with patch("aikensa_trainer.training.gpu_status", return_value={"available": False}), \
                patch("aikensa_trainer.training.subprocess.Popen", return_value=Mock(pid=1)), \
                patch("aikensa_trainer.processes.watch_job"):
            folder = self.root / ".aikensa" / "runs" / start_training(data)["id"]

        def open_model(path, task=None):
            names = new if Path(path).name == "best.pt" else old
            if isinstance(names, Exception):
                raise names
            return Mock(task="detect", names=dict(enumerate(names)))

        with patch.dict(sys.modules, {"ultralytics": types.SimpleNamespace(YOLO=open_model)}), \
                patch.dict(os.environ), patch("traceback.print_exc"):
            run_worker(folder)
        return folder, json.loads((folder / "job.json").read_text())

    def test_retraining_keeps_the_old_classes_and_adds_new_ones_at_the_end(self):
        data = self.retraining()
        classes = ["WHITECLIP", "BROWNCLIP", "HOLE", "GREENCLIP"]
        folder, job = self.retrain(data, classes[:3], classes)
        self.assertEqual(job["status"], "completed", job.get("error"))
        self.assertEqual(job["retrain"]["result"], classes)
        dataset = json.loads((folder / "dataset" / "dataset.yaml").read_text())
        self.assertEqual(list(dataset["names"].values()), classes)
        rows = next((folder / "dataset" / "labels" / "train").iterdir()).read_text().splitlines()
        self.assertEqual([row.split()[0] for row in rows], ["1", "0", "3"])
        # The labels of the task still have the name the person gave them.
        self.assertIn("CLIPWHITE", (self.root / "0.json").read_text())
        shown = run_progress(str(self.root), job["id"])["run"]
        self.assertEqual(shown["retrain"]["result"], classes)

    def test_retraining_reports_other_classes_and_refuses_a_changed_model(self):
        data = self.retraining()
        old = data["retrain"]["names"]
        self.assertEqual(self.retrain(data, old, ["BROWNCLIP"])[1]["retrain"]["result"], ["BROWNCLIP"])
        unread = self.retrain(data, old, OSError("locked"))[1]
        self.assertEqual((unread["status"], unread["retrain"]["check_error"]), ("completed", "OSError: locked"))
        folder, changed = self.retrain(data, [*old[::-1]], old)
        self.assertEqual(changed["status"], "failed")
        self.assertIn("Choose it again", changed["error"])
        self.assertFalse((folder / "dataset").exists())

    def test_a_prepared_pose_dataset_is_not_trained_with_flips_that_swap_its_ends(self):
        run, prepared = Path(self.root) / "flip-run", Path(self.root) / "prepared"
        run.mkdir()
        prepared.mkdir()
        (prepared / "dataset.yaml").write_text(json.dumps({"flip_idx": [1, 0]}))
        (prepared / "manifest.json").write_text(json.dumps({"flip_orders": {"horizontal": [1, 0], "vertical": [0, 1]}}))
        trainer = Mock(task="pose")
        for flips, status in (({"fliplr": 0.5, "flipud": 0.2}, "failed"), ({"fliplr": 0.0, "flipud": 0.2}, "failed"),
                              ({"fliplr": 0.5, "flipud": 0.0}, "completed"), (None, "completed")):
            job = {"id": "flip-run", "status": "starting", "task": "pose", "model": "yolo26n-pose.pt", "epochs": 1, "imgsz": 64, "batch": 1,
                   "device": "cpu", "dataset": str(prepared / "dataset.yaml"), **({"augmentation": flips} if flips else {})}
            (run / "job.json").write_text(json.dumps(job))
            with self.subTest(flips), patch.dict(sys.modules, {"ultralytics": Mock(YOLO=Mock(return_value=trainer))}), \
                    patch("aikensa_trainer.worker.local_yolo_settings"), patch("traceback.print_exc"):
                run_worker(run)
                job = json.loads((run / "job.json").read_text())
                self.assertEqual(job["status"], status, job.get("error"))
                self.assertEqual("vertical flip" in job.get("error", ""), status == "failed")

    def test_retraining_settings_are_validated_before_a_run_exists(self):
        data = self.retraining()
        good = data["retrain"]
        for change, message in ((["A"], "Invalid"), ({**good, "names": []}, "unique"), ({**good, "names": ["A", "A"]}, "unique"),
                                ({**good, "added": ["HOLE"]}, "unique"), ({**good, "rename": {"X": "GREENCLIP"}}, "matched"),
                                ({**good, "rename": {"HOLE": "WHITECLIP"}}, "matched")):
            with self.assertRaisesRegex(ValueError, message):
                start_training({**data, "retrain": change})
        with self.assertRaisesRegex(ValueError, "existing .pt"):
            start_training({**data, "model": "yolo-not-here.pt"})
        self.assertFalse((self.root / ".aikensa" / "runs").exists())

    def test_model_classes_are_read_in_id_order(self):
        self.assertEqual(class_list({1: "B", 0: "A"}), ["A", "B"])
        for names in ({}, {0: "A", 2: "B"}, {1: "A"}, ["A"], None):
            with self.assertRaisesRegex(ValueError, "class list"):
                class_list(names)
        broken = self.root / "broken.pt"
        broken.write_bytes(b"not a model")
        with self.assertRaisesRegex(ValueError, "could not be read"):
            model_info(str(broken))
        for path in ("", None, str(self.root / "missing.pt"), str(self.root)):
            with self.assertRaisesRegex(ValueError, "existing .pt"):
                model_info(path)

    def test_memory_failure_with_workers_points_to_the_setting(self):
        def fail(_):
            raise RuntimeError("DataLoader worker (pid(s) 1234) exited unexpectedly")

        self.assertIn("lower their number in Settings", self.run_with(fail, workers=4)[1]["error"])
        self.assertNotIn("Settings", self.run_with(fail, workers=0)[1]["error"])

    def test_memory_failures_say_which_memory_and_what_to_change(self):
        class OutOfMemoryError(RuntimeError):
            pass

        def run(error, **job):
            def fail(_):
                raise error

            return self.run_with(fail, **{"device": "0", "imgsz": 1280, "batch": 8, "workers": 2, **job})[1]

        cuda = OutOfMemoryError("CUDA out of memory. Tried to allocate 314.00 MiB. GPU 0 has a total capacity of 7.96 GiB")
        job = run(cuda)
        self.assertEqual((job["status"], job["error_code"]), ("failed", "gpu_oom"))
        self.assertIn("image size 1280 and batch 8. Use", job["error"])
        self.assertNotIn("Tried to allocate", job["error"])  # the original text is in worker.log
        self.assertEqual(run_progress(str(self.root), "live")["run"]["error_code"], "gpu_oom")
        for error in (MemoryError(), RuntimeError("bad allocation"), MemoryError("Unable to allocate 45.0 MiB for an array"),
                      RuntimeError("DefaultCPUAllocator: not enough memory: you tried to allocate 9 bytes."),
                      OSError(12, "Cannot allocate memory"), RuntimeError("Couldn't open shared file mapping: <x>, error code: <1455>")):
            job = run(error)
            self.assertEqual(job["error_code"], "ram_oom", error)
            self.assertIn("lower their number in Settings", job["error"])
        for error in (ValueError("No labels found"), RuntimeError("Caught ValueError in DataLoader worker process 0.")):
            job = run(error)
            self.assertNotIn("error_code", job)
            self.assertEqual(job["error"], f"{type(error).__name__}: {error}")

    def test_a_batch_reduced_for_lack_of_gpu_memory_is_recorded(self):
        for fails in (False, True):
            def train(call):
                trainer = types.SimpleNamespace(start_epoch=0, epoch=0, epochs=2, train_loader=[0] * 3, batch_size=8)
                call["on_train_start"](trainer)
                for trainer.batch_size in (8, 4, 2):
                    call["on_train_epoch_start"](trainer)
                shown = run_progress(str(self.root))["run"]
                self.assertEqual((shown["batch"], shown["progress"]["batch_used"]), (8, 2))
                if fails:
                    raise RuntimeError("CUDA out of memory.")

            job = self.run_with(train, batch=8, device="0")[1]
            self.assertEqual((job["batch"], job["batch_used"]), (8, 2))
            self.assertEqual("batch 8 (reduced to 2)" in job.get("error", ""), fails)

    def test_a_training_that_ended_with_the_pc_is_shown_as_failed(self):
        def make(run_id, age, **job):
            folder = self.root / ".aikensa" / "runs" / run_id
            folder.mkdir(parents=True)
            for name, data in (("job.json", {"id": run_id, "status": "running", **job}), ("progress.json", {"epoch": 41})):
                (folder / name).write_text(json.dumps(data))
                os.utime(folder / name, (time.time() - age,) * 2)
            return folder

        lost = make("20261221-180000-aaaa", 36000)
        make("20261222-090000-bbbb", 36000, status="completed")
        self.assertEqual(run_progress(self.root, "20261222-090000-bbbb")["run"]["status"], "completed")
        job = next(run for run in runs(self.root) if run["id"].endswith("aaaa"))
        self.assertEqual((job["status"], job["error_code"]), ("failed", "interrupted"))
        self.assertEqual(json.loads((lost / "job.json").read_text())["status"], "failed")
        self.assertEqual(delete_run(self.root, lost.name), {"deleted": lost.name})
        # A run that is still being written belongs to another PC; one with a worker here is only slow.
        fresh, slow = make("20261222-100000-cccc", 5), make("20261222-110000-dddd", 36000)
        worker = Mock()
        worker.poll.return_value = None
        with patch.dict(processes._workers, {worker: slow.resolve() / "job.json"}, clear=True):
            self.assertEqual({run["id"][-4:]: run["status"] for run in runs(self.root)},
                             {"bbbb": "completed", "cccc": "running", "dddd": "running"})
        os.utime(fresh / "job.json", (time.time() - 36000,) * 2)  # progress.json still changes
        self.assertEqual(run_progress(self.root)["run"]["id"], fresh.name)

    def test_running_trainings_of_every_task_are_listed_without_predictions(self):
        task = self.root / "workflows" / "Clips"
        folder = task / ".aikensa" / "runs" / "one"
        folder.mkdir(parents=True)
        (folder / "job.json").write_text(json.dumps({"id": "one", "status": "running", "model": "yolo26m.pt", "epochs": 150}))
        (folder / "progress.json").write_text(json.dumps({"epoch": 41}))
        workers = {Mock(**{"poll.return_value": code}): path for code, path in (
            (None, folder / "job.json"), (None, folder / "inference" / "x" / "job.json"), (None, None), (0, folder / "job.json"))}
        with patch.dict(processes._workers, workers, clear=True):
            for project in (str(self.root), ""):  # the question before closing is also asked without an open project
                self.assertEqual(run_progress(project)["running"], {"jobs": 1, "trainings": [
                    {"project": str(task), "id": "one", "model": "yolo26m.pt", "epoch": 41, "epochs": 150}]})
        with patch.dict(processes._workers, clear=True):
            self.assertEqual(run_progress(self.root), {"run": None, "running": {"jobs": 0, "trainings": []}})

    def test_a_worker_ended_by_linux_points_to_the_memory(self):
        path = self.root / "job.json"
        process = Mock(**{"wait.return_value": -9})
        with patch.object(processes, "os", types.SimpleNamespace(name="posix")), \
                patch.object(processes, "signal", types.SimpleNamespace(SIGKILL=9)):
            for job, code, advice in (({"epochs": 5}, "ram_oom", True), ({}, None, False)):
                path.write_text(json.dumps({"status": "running", **job}))
                processes.watch_job(process, path)
                saved = json.loads(path.read_text())
                self.assertEqual((saved["status"], saved.get("error_code")), ("failed", code))
                self.assertIn("memory was full", saved["error"])
                self.assertEqual("Data loading workers" in saved["error"], advice)
            path.write_text(json.dumps({"status": "stopped", "epochs": 5}))  # stopped by the user
            processes.watch_job(process, path)
            self.assertEqual(json.loads(path.read_text()), {"status": "stopped", "epochs": 5})

    def test_live_progress_follows_epochs_batches_and_validation(self):
        seen = []

        def snapshot():
            shown = run_progress(str(self.root))["run"]
            seen.append((shown["status"], shown["progress"] and tuple(shown["progress"].get(k) for k in ("phase", "epoch", "batch", "batches"))))

        def train(call):
            snapshot()
            trainer = types.SimpleNamespace(start_epoch=0, epoch=0, epochs=2, train_loader=[0] * 3, tloss={"box_loss": 1.5},
                                            metrics={"metrics/mAP50(B)": 0.5, "val/box_loss": 2})
            validator = types.SimpleNamespace(dataloader=[0] * 4)
            call["on_train_start"](trainer)
            for trainer.epoch in range(2):
                call["on_train_epoch_start"](trainer)
                for _ in trainer.train_loader:
                    call["on_train_batch_end"](trainer)
                snapshot()
                call["on_val_start"](validator)
                call["on_val_batch_end"](validator)
                snapshot()
                call["on_fit_epoch_end"](trainer)
            trainer.metrics = None  # a problem in the display does not stop the training
            call["on_fit_epoch_end"](trainer)

        with patch("aikensa_trainer.worker.LiveProgress", lambda path: LiveProgress(path, interval=0)):
            directory, job = self.run_with(train)
        self.assertEqual(job["status"], "completed")
        self.assertEqual(seen, [("running", None), ("running", ("training", 1, 3, 3)), ("running", ("validating", 1, 1, 4)),
                                ("running", ("training", 2, 3, 3)), ("running", ("validating", 2, 1, 4))])
        progress = json.loads((directory / "progress.json").read_text())
        self.assertEqual((progress["losses"], progress["metrics"]), ({"box_loss": 1.5}, {"metrics/mAP50(B)": 0.5}))
        self.assertGreaterEqual(progress["epoch_seconds"], 0)
        # Without an active run only the run the page asks for is shown, with its final status.
        self.assertIsNone(run_progress(str(self.root))["run"])
        self.assertEqual(run_progress(str(self.root), "live")["run"]["status"], "completed")

    def test_pose_box_padding_is_stored_as_a_fraction_and_validated(self):
        base = {"project": str(self.root), "task": "pose", "model": "yolo-pose.pt",
                "epochs": 1, "imgsz": 64, "batch": 1, "device": "cpu"}
        labeled = {"source": str(self.root), "classes": "item", "keypoints": 1,
                   "train_percent": 80, "val_percent": 20, "test_percent": 0, "tile_size": "", "overlap": .2}
        for i in range(4):
            Image.new("RGB", (200, 100)).save(self.root / f"{i}.png")
            (self.root / f"{i}.json").write_text(json.dumps({
                "imageWidth": 200, "imageHeight": 100,
                "shapes": [{"label": "item", "shape_type": "point", "points": [[100, 50]]}]}))
        for padding, expected in (("10", 0.1), (None, 0.03), ("", 0.03)):
            settings = dict(labeled) if padding is None else {**labeled, "box_padding": padding}
            with patch("aikensa_trainer.training.gpu_status", return_value={"available": False}), \
                    patch("aikensa_trainer.training.subprocess.Popen", return_value=Mock(pid=123)), \
                    patch("aikensa_trainer.processes.watch_job"):
                result = start_training({**base, "labeled": settings})
            job = json.loads((self.root / ".aikensa" / "runs" / result["id"] / "job.json").read_text())
            self.assertAlmostEqual(job["labeled"]["box_padding"], expected)
            if padding == "10":
                # The worker builds the dataset with that margin: 10% of 200 x 100 px each side.
                run_dir = self.root / ".aikensa" / "runs" / result["id"]
                model = Mock(task="pose")
                with patch.dict(sys.modules, {"ultralytics": types.SimpleNamespace(YOLO=Mock(return_value=model))}), \
                        patch.dict(os.environ):
                    run_worker(run_dir)
                row = next((run_dir / "dataset" / "labels" / "train").iterdir()).read_text().split()
                self.assertEqual(row[:5], ["0", "0.500000", "0.500000", "0.200000", "0.200000"])
        runs = len(list((self.root / ".aikensa" / "runs").iterdir()))
        for padding in ("0", "-1", "51", "nan", "wide"):
            with self.assertRaises(ValueError):
                start_training({**base, "labeled": {**labeled, "box_padding": padding}})
        self.assertEqual(len(list((self.root / ".aikensa" / "runs").iterdir())), runs)

    def test_rejects_bad_split_before_creating_run(self):
        data = {"project": str(self.root), "task": "detect",
                "labeled": {"source": str(self.root), "classes": "item", "keypoints": 1,
                            "train_percent": 80, "val_percent": 10, "test_percent": 20,
                            "tile_size": "", "overlap": .2}}
        with self.assertRaisesRegex(ValueError, "total 100"):
            start_training(data)
        self.assertFalse((self.root / ".aikensa").exists())

    def test_train_from_explicit_class_folders_passes_augmentation_to_classifier(self):
        folders = []
        for label in ("OK", "NG"):
            folder = self.root / f"incoming-{label}"
            folder.mkdir()
            for i in range(2):
                Image.new("RGB", (32, 32)).save(folder / f"{i}.png")
            folders.append({"label": label, "folder": str(folder)})
        data = {"project": str(self.root), "task": "classify", "model": "yolo.pt",
                "epochs": 1, "imgsz": 32, "batch": 2, "device": "cpu",
                "class_folders": {"folders": folders, "train_percent": 80, "val_percent": 20, "test_percent": 0},
                "augmentation": {"policy": "off", "horizontal": 25, "vertical": 10,
                                 "erasing": 5, "crop": 20, "color": 15}}
        with patch("aikensa_trainer.training.gpu_status", return_value={"available": False}), \
                patch("aikensa_trainer.training.subprocess.Popen", return_value=Mock(pid=123)), \
                patch("aikensa_trainer.processes.watch_job"):
            result = start_training(data)
        run_dir = self.root / ".aikensa" / "runs" / result["id"]
        model = Mock(task="classify")
        with patch.dict(sys.modules, {"ultralytics": types.SimpleNamespace(YOLO=Mock(return_value=model))}), \
                patch.dict(os.environ):
            run_worker(run_dir)
        job = json.loads((run_dir / "job.json").read_text())
        self.assertEqual(job["status"], "completed")
        self.assertEqual(job["dataset_counts"], {"train": 2, "val": 2})
        for split in ("train", "val"):
            self.assertEqual({path.name for path in (run_dir / "dataset" / split).iterdir()}, {"OK", "NG"})
        self.assertEqual(model.train.call_args.kwargs["data"], str(run_dir / "dataset"))
        augmentation = {"auto_augment": None, "fliplr": .25, "flipud": .10, "erasing": .05,
                        "scale": .20, "hsv_h": 0, "hsv_s": .15, "hsv_v": .15}
        self.assertEqual({key: model.train.call_args.kwargs[key] for key in augmentation}, augmentation)

    def test_whole_image_classification_is_recorded_and_turns_random_crop_off(self):
        dataset = self.root / "prepared"
        for split in ("train", "val"):
            (dataset / split).mkdir(parents=True)
        data = {"project": str(self.root), "task": "classify", "dataset": str(dataset), "model": "yolo.pt",
                "epochs": 1, "imgsz": 32, "batch": 2, "device": "cpu", "image_area": "whole",
                "augmentation": {"policy": "off", "horizontal": 0, "vertical": 0, "erasing": 0, "crop": 50, "color": 0}}
        with patch("aikensa_trainer.training.gpu_status", return_value={"available": False}), \
                patch("aikensa_trainer.training.subprocess.Popen", return_value=Mock(pid=123)), \
                patch("aikensa_trainer.processes.watch_job"):
            run = start_training(data)["id"]
            with self.assertRaisesRegex(ValueError, "whole image"):
                start_training({**data, "image_area": "left"})
            with self.assertRaisesRegex(ValueError, "whole image"):
                start_training({**data, "task": "detect", "augmentation": None})
        job = json.loads((self.root / ".aikensa" / "runs" / run / "job.json").read_text())
        self.assertEqual((job["image_area"], job["augmentation"]["scale"]), ("whole", 0))


if __name__ == "__main__":
    unittest.main()


class SubProjectTests(unittest.TestCase):
    def setUp(self):
        workers = patch("aikensa_trainer.training.training_workers", return_value=3)
        workers.start()
        self.addCleanup(workers.stop)
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def run_folder(self, run_id, **job):
        folder = self.root / ".aikensa" / "runs" / run_id
        (folder / "output").mkdir(parents=True)
        (folder / "job.json").write_text(json.dumps({"id": run_id, "task": "detect", **job}))
        return folder

    def test_old_runs_show_under_default_without_changing_files(self):
        folder = self.run_folder("20260101-000000-aaaa", status="completed")
        before = (folder / "job.json").read_text()
        self.assertEqual(experiments(self.root), [{"name": "Default", "runs": 1, "created": None}])
        self.assertEqual(runs(self.root)[0]["experiment"], "Default")
        self.assertEqual((folder / "job.json").read_text(), before)
        self.assertFalse((self.root / ".aikensa" / "experiments.json").exists())

    def test_create_list_and_name_rules(self):
        self.assertEqual([item["name"] for item in experiments(self.root)], ["Default"])
        create_experiment(self.root, "  Box   margin 8% ")
        create_experiment(self.root, "Baseline")
        listed = experiments(self.root)
        self.assertEqual([item["name"] for item in listed], ["Box margin 8%", "Baseline"])
        self.assertTrue(all(item["runs"] == 0 and item["created"] for item in listed))
        for name in ("baseline", "", "   ", "x" * 61, "bell\x07", 5):
            with self.assertRaises(ValueError):
                create_experiment(self.root, name)
        self.assertEqual(experiment_name(None), "Default")
        self.run_folder("20260101-000000-bbbb", status="completed", experiment="baseline run")
        self.run_folder("20260101-000000-cccc", status="completed")
        self.assertEqual([(item["name"], item["runs"]) for item in experiments(self.root)],
                         [("Default", 1), ("Box margin 8%", 0), ("Baseline", 0), ("baseline run", 1)])

    def test_training_and_imports_join_the_existing_spelling(self):
        create_experiment(self.root, "Baseline")
        for i in range(2):
            Image.new("RGB", (40, 40)).save(self.root / f"{i}.png")
            (self.root / f"{i}.json").write_text(json.dumps({"imageWidth": 40, "imageHeight": 40, "shapes": [
                {"label": "item", "shape_type": "rectangle", "points": [[5, 5], [20, 20]]}]}))
        data = {"project": str(self.root), "task": "detect", "model": "yolo.pt", "epochs": 1, "imgsz": 64,
                "batch": 1, "device": "cpu", "experiment": " baseline ",
                "labeled": {"source": str(self.root), "classes": "item", "keypoints": 1, "train_percent": 50,
                            "val_percent": 50, "test_percent": 0, "tile_size": "", "overlap": .2}}
        with patch("aikensa_trainer.training.gpu_status", return_value={"available": False}), \
                patch("aikensa_trainer.training.subprocess.Popen", return_value=Mock(pid=1)), \
                patch("aikensa_trainer.processes.watch_job"):
            started = start_training(data)
            with self.assertRaises(ValueError):
                start_training({**data, "experiment": "x" * 61})
        job = json.loads((self.root / ".aikensa" / "runs" / started["id"] / "job.json").read_text())
        self.assertEqual(job["experiment"], "Baseline")
        source = self.root / "old"
        (source / "weights").mkdir(parents=True)
        (source / "weights" / "best.pt").write_bytes(b"w")
        (source / "args.yaml").write_text("task: detect\nmodel: yolo.pt\n")
        imported = import_run(self.root, source, "New idea")
        self.assertEqual(next(r for r in runs(self.root) if r["id"] == imported["id"])["experiment"], "New idea")
        self.assertEqual([(item["name"], item["runs"]) for item in experiments(self.root)],
                         [("Baseline", 1), ("New idea", 1)])

    def test_move_finished_runs_only_and_read_histories(self):
        done = self.run_folder("20260101-000000-dddd", status="completed", experiment="Default")
        self.run_folder("20260101-000000-eeee", status="running")
        create_experiment(self.root, "Margin")
        self.assertEqual(move_run(self.root, "20260101-000000-dddd", "margin")["experiment"], "Margin")
        self.assertEqual(json.loads((done / "job.json").read_text())["experiment"], "Margin")
        with self.assertRaisesRegex(ValueError, "finishes"):
            move_run(self.root, "20260101-000000-eeee", "Margin")
        for bad in ("../outside", "missing"):
            with self.assertRaisesRegex(ValueError, "not found"):
                move_run(self.root, bad, "Margin")
        with (done / "output" / "results.csv").open("w", newline="") as stream:
            csv.writer(stream).writerows([["epoch", " metrics/mAP50(B)"], ["1", "0.5"], ["2", "0.7"]])
        histories = run_histories(self.root, ["20260101-000000-dddd", "20260101-000000-eeee"])["histories"]
        self.assertEqual(histories["20260101-000000-dddd"], {"columns": ["epoch", "metrics/mAP50(B)"],
                                                             "rows": [[1.0, 0.5], [2.0, 0.7]]})
        self.assertEqual(histories["20260101-000000-eeee"], {"columns": [], "rows": []})
        for bad in ("one", ["x"] * 13, [1], ["missing"], ["../outside"]):
            with self.assertRaises(ValueError):
                run_histories(self.root, bad)

