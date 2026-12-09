import csv
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from aikensa_trainer.training import import_run, runs, start_training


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


if __name__ == "__main__":
    unittest.main()
