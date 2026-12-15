import csv
import json
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer.training import import_run, runs, start_training
from aikensa_trainer.worker import main as run_worker


class TrainingTests(unittest.TestCase):
    def setUp(self):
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
        self.assertEqual([job["dataset_counts"][k] for k in ("train", "val", "test")], [3, 1, 1])
        self.assertEqual(model.train.call_args.kwargs["data"], str(run_dir / "dataset" / "dataset.yaml"))
        self.assertTrue((run_dir / "dataset" / "images" / "test").is_dir())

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


if __name__ == "__main__":
    unittest.main()
