import json
import sys
import tempfile
import threading
import time
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer import inference_worker, processes, run_results
from aikensa_trainer.projects import create_project


class Values(list):
    """Stand-in for a tensor: .cpu().tolist() returns the values."""

    def cpu(self):
        return self

    def tolist(self):
        return list(self)


def detection_result(boxes, names):
    result = types.SimpleNamespace(
        boxes=types.SimpleNamespace(xyxy=Values(box for box, _, _ in boxes), conf=Values(c for _, c, _ in boxes),
                                    cls=Values(k for _, _, k in boxes)),
        keypoints=None, probs=None, names=names, speed={"preprocess": 1.0, "inference": 5.0, "postprocess": 0.5})
    return result


class FakeYOLO:
    task = "detect"
    names = {0: "part", 1: "scratch"}
    calls = []

    def __init__(self, model, task=None):
        self.task = task or FakeYOLO.task

    def predict(self, image, **options):
        FakeYOLO.calls.append(options)
        if self.task == "classify":
            probs = types.SimpleNamespace(top5=[1, 0], top5conf=Values([0.9, 0.1]))
            return [types.SimpleNamespace(boxes=None, keypoints=None, probs=probs, speed={"inference": 2.0})]
        return [detection_result([([1, 1, 9, 9], 0.91, 0), ([20, 20, 30, 30], 0.12, 1)], self.names)]


class RunResultsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.project = create_project(str(self.root), "project")["project"]
        self.run_dir = Path(self.project) / ".aikensa" / "runs" / "20261211-000000-abcd1234"
        output = self.run_dir / "output"
        (output / "weights").mkdir(parents=True)
        (output / "weights" / "best.pt").write_bytes(b"weights")
        (output / "results.csv").write_text(
            "                  epoch,  train/box_loss,  metrics/precision(B),  metrics/mAP50-95(B),  lr/pg0\n"
            "1, 1.5, 0.4, 0.30, 0.01\n2, 1.1, 0.6, 0.55, 0.01\n3, 0.9, 0.7, 0.50, 0.01\n", encoding="utf-8")
        for name in ("val_batch0_pred.jpg", "results.png", "custom.png", "confusion_matrix_normalized.png"):
            Image.new("RGB", (40, 30), (200, 200, 200)).save(output / name)
        (output / "notes.txt").write_text("not a plot")
        dataset = self.run_dir / "dataset"
        for split in ("train", "val"):
            (dataset / "images" / split).mkdir(parents=True)
            (dataset / "labels" / split).mkdir(parents=True)
        Image.new("RGB", (40, 20)).save(dataset / "images" / "val" / "a.png")
        Image.new("RGB", (40, 20)).save(dataset / "images" / "val" / "b.png")
        (dataset / "labels" / "val" / "a.txt").write_text("0 0.5 0.5 0.5 0.5\n")
        Image.new("RGB", (40, 20)).save(dataset / "images" / "train" / "c.png")
        (dataset / "dataset.yaml").write_text(json.dumps({"path": str(dataset), "train": "images/train", "val": "images/val",
                                                          "names": {"0": "part", "1": "scratch"}}))
        self.job = {"id": self.run_dir.name, "task": "detect", "status": "completed", "dataset": str(dataset / "dataset.yaml"),
                    "model": "yolo11n.pt", "epochs": 3, "imgsz": 64, "batch": 2, "device": "cpu"}
        (self.run_dir / "job.json").write_text(json.dumps(self.job))

    def tearDown(self):
        self.temp.cleanup()

    def start(self, **data):
        request = {"project": self.project, "run": self.run_dir.name, "source": "val", "device": "cpu", "limit": 10, **data}
        process = Mock(pid=1)
        with patch.object(run_results.processes, "start_process", return_value=process) as start, \
                patch.object(run_results.threading, "Thread") as thread:
            result = run_results.start_inference(request)
        self.assertTrue(start.called and thread.called)
        return result

    def test_detail_reports_history_plots_and_dataset_splits(self):
        detail = run_results.run_detail(self.project, self.run_dir.name)
        self.assertEqual(detail["history"]["columns"][:3], ["epoch", "train/box_loss", "metrics/precision(B)"])
        self.assertEqual(detail["history"]["rows"][1], [2.0, 1.1, 0.6, 0.55, 0.01])
        self.assertEqual(detail["plots"], ["results.png", "confusion_matrix_normalized.png", "val_batch0_pred.jpg", "custom.png"])
        self.assertEqual(detail["sources"], {"val": 2, "train": 1})
        self.assertEqual(detail["run"]["best"], str(self.run_dir / "output" / "weights" / "best.pt"))
        self.assertEqual(detail["inference"], [])
        plot = run_results.run_plot(self.project, self.run_dir.name, "results.png")
        self.assertTrue(plot["image"].startswith("data:image/jpeg;base64,"))
        for name in ("notes.txt", "../job.json", "weights/best.pt"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                run_results.run_plot(self.project, self.run_dir.name, name)
        for run in ("../runs", "", "missing", "a/b"):
            with self.subTest(run=run), self.assertRaises(ValueError):
                run_results.run_detail(self.project, run)

    def test_classification_splits_use_class_folders_as_ground_truth(self):
        dataset = self.root / "classes"
        for split, label in (("train", "OK"), ("val", "OK"), ("val", "NG")):
            (dataset / split / label).mkdir(parents=True, exist_ok=True)
            Image.new("RGB", (8, 8)).save(dataset / split / label / f"{split}-{label}.png")
        splits, meta = run_results._dataset_splits({"task": "classify", "dataset": str(dataset)})
        self.assertEqual({key: len(items) for key, items in splits.items()}, {"train": 1, "val": 2})
        self.assertEqual({item["truth_label"] for item in splits["val"]}, {"OK", "NG"})
        self.assertEqual(meta["names"], ["NG", "OK"])
        self.assertEqual(run_results._dataset_splits({"task": "detect", "dataset": "coco8.yaml"}), ({}, {"names": [], "keypoint_dims": 3}))

    def test_inference_validation_and_job_records(self):
        for data, message in (({"device": "gpu"}, "CPU or GPU"), ({"limit": 0}, "Image limit"), ({"limit": 1.5}, "Image limit"),
                              ({"source": "test"}, "no images for that split"), ({"source": "folder"}, "Choose an image"),
                              ({"source": "folder", "path": str(self.root / "missing")}, "existing"),
                              ({"source": "other"}, "Choose which images")):
            with self.subTest(data=data), self.assertRaisesRegex(ValueError, message):
                self.start(**data)
        with patch.object(run_results, "gpu_status", return_value={"available": False, "message": "No CUDA GPU"}), \
                self.assertRaisesRegex(ValueError, "No CUDA GPU"):
            self.start(device="0")
        result = self.start(limit=1)
        folder = self.run_dir / "inference" / result["id"]
        job = json.loads((folder / "job.json").read_text())
        self.assertEqual((job["total"], job["available"], job["status"], job["imgsz"]), (1, 2, "starting", 64))
        images = json.loads((folder / "images.json").read_text())
        self.assertTrue(images[0]["label_path"].endswith(str(Path("labels") / "val" / "a.txt")))
        single = self.start(source="folder", path=str(self.run_dir / "dataset" / "images" / "train" / "c.png"))
        self.assertEqual(json.loads((self.run_dir / "inference" / single["id"] / "job.json").read_text())["total"], 1)
        listed = run_results.run_detail(self.project, self.run_dir.name)["inference"]
        self.assertEqual({entry["id"] for entry in listed}, {result["id"], single["id"]})
        no_weights = dict(self.job, id="20261211-000000-nobest00")
        other = self.run_dir.parent / no_weights["id"]
        other.mkdir()
        (other / "job.json").write_text(json.dumps(no_weights))
        with self.assertRaisesRegex(ValueError, "no trained weights"):
            run_results.start_inference({"project": self.project, "run": no_weights["id"], "source": "val", "device": "cpu"})

    def test_worker_keeps_low_confidence_predictions_and_ground_truth(self):
        result = self.start()
        folder = self.run_dir / "inference" / result["id"]
        (self.run_dir / "dataset" / "images" / "val" / "b.png").write_bytes(b"broken")
        module = types.ModuleType("ultralytics")
        module.YOLO = FakeYOLO
        FakeYOLO.calls = []
        with patch.dict(sys.modules, {"ultralytics": module}), patch.object(inference_worker, "local_yolo_settings"):
            inference_worker.main(str(folder))
        read = run_results.read_inference(self.project, self.run_dir.name, result["id"])
        job, items = read["job"], read["items"]
        self.assertEqual((job["status"], job["processed"], job["failed"], job["classes"]), ("completed", 2, 1, ["part", "scratch"]))
        self.assertEqual(FakeYOLO.calls[0]["conf"], run_results.CONFIDENCE_FLOOR)
        self.assertEqual(FakeYOLO.calls[0]["imgsz"], 64)
        first = items[0]
        self.assertEqual([box["conf"] for box in first["boxes"]], [0.91, 0.12])
        self.assertEqual(first["truth"], {"boxes": [{"cls": 0, "box": [10.0, 5.0, 30.0, 15.0]}]})
        self.assertEqual((first["width"], first["height"], first["ms"]), (40, 20, 6.5))
        self.assertIn("error", items[1])
        self.assertEqual(run_results.read_inference(self.project, self.run_dir.name, result["id"], 1)["items"], items[1:])
        image = run_results.inference_image(self.project, self.run_dir.name, result["id"], 0)
        self.assertEqual((image["width"], image["height"]), (40, 20))
        for index in (-1, 2, "0"):
            with self.subTest(index=index), self.assertRaises(ValueError):
                run_results.inference_image(self.project, self.run_dir.name, result["id"], index)
        with self.assertRaises(ValueError):
            run_results.read_inference(self.project, self.run_dir.name, "../" + result["id"])

    def test_worker_fails_without_falling_back_when_the_model_task_differs(self):
        result = self.start()
        folder = self.run_dir / "inference" / result["id"]
        module = types.ModuleType("ultralytics")

        class WrongTask(FakeYOLO):
            def __init__(self, model, task=None):
                self.task = "pose"

        module.YOLO = WrongTask
        with patch.dict(sys.modules, {"ultralytics": module}), patch.object(inference_worker, "local_yolo_settings"):
            inference_worker.main(str(folder))
        job = json.loads((folder / "job.json").read_text())
        self.assertEqual(job["status"], "failed")
        self.assertIn("pose", job["error"])

    def test_export_copies_weights_and_related_files_without_overwriting(self):
        output = self.run_dir / "output"
        (output / "weights" / "last.pt").write_bytes(b"last")
        (output / "args.yaml").write_text("task: detect\n")
        target = self.root / "exports"
        target.mkdir()
        first = run_results.export_run(self.project, self.run_dir.name, str(target))
        folder = Path(first["destination"])
        self.assertEqual(folder, target / f"{self.run_dir.name}-export")
        self.assertEqual((folder / "best.pt").read_bytes(), b"weights")
        self.assertFalse((folder / "last.pt").exists())
        self.assertTrue((folder / "results.png").is_file() and (folder / "results.csv").is_file())
        self.assertTrue((folder / "dataset.yaml").is_file() and (folder / "README.txt").is_file())
        info = json.loads((folder / "model-info.json").read_text(encoding="utf-8"))
        self.assertEqual((info["task"], info["classes"], info["imgsz"]), ("detect", ["part", "scratch"], 64))
        self.assertIn("best.pt", first["files"])
        second = run_results.export_run(self.project, self.run_dir.name, str(target), include_last=True, include_plots=False)
        folder = Path(second["destination"])
        self.assertEqual(folder.name, f"{self.run_dir.name}-export-2")
        self.assertEqual((folder / "last.pt").read_bytes(), b"last")
        self.assertFalse((folder / "results.png").exists())
        self.assertEqual((target / f"{self.run_dir.name}-export" / "best.pt").read_bytes(), b"weights")
        for destination, message in ((str(self.root / "missing"), "existing folder"), ("", "Choose a folder"),
                                     (str(self.run_dir), "outside the project")):
            with self.subTest(destination=destination), self.assertRaisesRegex(ValueError, message):
                run_results.export_run(self.project, self.run_dir.name, destination)

    def test_classification_predictions_and_pose_ground_truth(self):
        result = types.SimpleNamespace(probs=types.SimpleNamespace(top5=[2, 0], top5conf=Values([0.8, 0.15])))
        self.assertEqual(inference_worker.predictions(result, "classify"),
                         {"top": [{"cls": 2, "conf": 0.8}, {"cls": 0, "conf": 0.15}]})
        label = self.root / "pose.txt"
        label.write_text("0 0.5 0.5 1 1 0.25 0.5 2 0.75 0.5 1\n")
        truth = inference_worker.ground_truth({"label_path": str(label)}, "pose", 100, 50, 3)
        self.assertEqual(truth["boxes"][0]["keypoints"], [[25.0, 25.0, 2.0], [75.0, 25.0, 1.0]])
        self.assertEqual(inference_worker.ground_truth({"label_path": str(self.root / "none.txt")}, "detect", 10, 10), {"boxes": []})
        self.assertEqual(inference_worker.ground_truth({"truth_label": "OK"}, "classify", 10, 10), {"label": "OK"})
        self.assertIsNone(inference_worker.ground_truth({}, "detect", 10, 10))


class StopAndDeleteTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve() / "project"
        create_project(str(self.root.parent), "project")

    def run_folder(self, run_id, **job):
        folder = self.root / ".aikensa" / "runs" / run_id
        (folder / "output" / "weights").mkdir(parents=True)
        (folder / "output" / "weights" / "best.pt").write_bytes(b"weights")
        (folder / "job.json").write_text(json.dumps({"id": run_id, "task": "detect", **job}))
        return folder

    def test_stop_ends_the_worker_tree_and_is_not_reported_as_a_failure(self):
        folder = self.run_folder("live", status="running")
        job = folder / "job.json"
        ready = self.root / "child.pid"
        worker = (
            "import pathlib, subprocess, sys, time\n"
            "child = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(60)'])\n"
            "ready = pathlib.Path(sys.argv[1])\n"
            "ready.with_suffix('.tmp').write_text(str(child.pid))\n"
            "ready.with_suffix('.tmp').replace(ready)\n"
            "time.sleep(60)\n")
        with patch.multiple(processes, _job=None, _workers={}, _closing=False):
            process = processes.start_process([sys.executable, "-c", worker, str(ready)], job_path=job)
            watcher = threading.Thread(target=processes.watch_job, args=(process, job))
            watcher.start()
            try:
                deadline = time.monotonic() + 15
                while not ready.exists() and process.poll() is None and time.monotonic() < deadline:
                    time.sleep(0.025)
                child = int(ready.read_text())
                with self.assertRaisesRegex(ValueError, "Stop the run"):
                    run_results.delete_run(self.root, "live")
                self.assertEqual(run_results.stop_run(self.root, "live"), {"id": "live", "status": "stopped"})
            finally:
                if process.poll() is None:
                    process.kill()
                watcher.join(timeout=10)
            self.assertIsNotNone(process.poll())
            if sys.platform == "win32":
                import psutil
                self.assertFalse(psutil.pid_exists(child))
        saved = json.loads(job.read_text())
        self.assertEqual(saved["status"], "stopped")
        self.assertNotIn("error", saved)
        self.assertTrue((folder / "output" / "weights" / "best.pt").is_file())
        with self.assertRaisesRegex(ValueError, "not training"):
            run_results.stop_run(self.root, "live")

    def test_stop_clears_a_stale_status_and_keeps_a_just_completed_run(self):
        stale = self.run_folder("stale", status="running") / "job.json"
        self.assertEqual(run_results.stop_run(self.root, "stale")["status"], "stopped")
        stale.write_text(json.dumps({"id": "stale", "status": "completed"}))
        self.assertEqual(processes.stop_job(stale), "completed")
        self.assertEqual(json.loads(stale.read_text())["status"], "completed")

    def test_delete_removes_only_that_run(self):
        self.run_folder("old", status="completed")
        kept = self.run_folder("kept", status="completed")
        broken = self.run_folder("broken")
        (broken / "job.json").write_text("{")
        original = self.root.parent / "elsewhere"
        original.mkdir()
        (original / "best.pt").write_bytes(b"weights")
        self.run_folder("import-1", status="imported", external_output=str(original))
        image = self.root / "images" / "a.png"
        image.write_bytes(b"image")
        for run_id in ("old", "broken", "import-1"):
            self.assertEqual(run_results.delete_run(self.root, run_id), {"deleted": run_id})
        self.assertEqual([item.name for item in kept.parent.iterdir()], ["kept"])
        self.assertTrue((kept / "output" / "weights" / "best.pt").is_file())
        self.assertTrue((original / "best.pt").is_file())
        self.assertTrue(image.is_file())
        for bad in ("old", "..", "../..", "", None):
            with self.assertRaises(ValueError):
                run_results.delete_run(self.root, bad)

    def test_delete_waits_for_predictions_and_can_be_repeated_after_a_locked_file(self):
        folder = self.run_folder("busy", status="completed")
        worker = Mock()
        worker.poll.return_value = None
        with patch.dict(processes._workers, {worker: folder / "inference" / "x" / "job.json"}, clear=True):
            with self.assertRaisesRegex(ValueError, "prediction"):
                run_results.delete_run(self.root, "busy")
        with patch("aikensa_trainer.run_results.remove_contents", side_effect=PermissionError("in use")):
            with self.assertRaisesRegex(OSError, "Could not finish"):
                run_results.delete_run(self.root, "busy")
        self.assertTrue((folder / "job.json").is_file())
        run_results.delete_run(self.root, "busy")
        self.assertFalse(folder.exists())


if __name__ == "__main__":
    unittest.main()
