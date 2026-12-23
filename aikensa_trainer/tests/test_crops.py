import json
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer import crop_worker
from aikensa_trainer.crops import assign, export_classification, item_image, list_batches, load_batch, start_crops


class CropTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.batch = "a" * 32
        self.path = self.root / ".aikensa" / "crops" / self.batch
        self.path.mkdir(parents=True)
        self.items = []
        for i in range(8):
            name = f"crop_{i:08d}.png"
            Image.new("RGB", (10, 10)).save(self.path / name)
            self.items.append({"file": name, "source": f"source_{i // 2}.png",
                               "label": "ok" if i % 2 == 0 else "ng"})
        (self.path / "batch.json").write_text(json.dumps({"status": "completed", "items": self.items}))

    def tearDown(self):
        self.temp.cleanup()

    def test_review_and_source_separated_export(self):
        assign(self.root, self.batch, 0, "ok")
        self.assertTrue(item_image(self.root, self.batch, 0))
        target = self.root / "dataset"
        result = export_classification(self.root, self.batch, target)
        self.assertEqual(result["train"] + result["val"], 8)
        manifest = json.loads((target / "aikensa-manifest.json").read_text())
        val = set(manifest["validation_sources"])
        for item in self.items:
            split = "val" if item["source"] in val else "train"
            self.assertTrue((target / split / item["label"] / item["file"]).is_file())
        self.assertTrue((target / "train" / "ok").is_dir())
        self.assertTrue((target / "val" / "ng").is_dir())

    def test_unreviewed_and_invalid_class_are_rejected(self):
        assign(self.root, self.batch, 0, None)
        with self.assertRaisesRegex(ValueError, "every crop"):
            export_classification(self.root, self.batch, self.root / "dataset")
        with self.assertRaises(ValueError):
            assign(self.root, self.batch, 0, "../unsafe")
        self.assertFalse((self.root / "dataset").exists())

    def test_discarded_crops_not_exported(self):
        assign(self.root, self.batch, 0, "__discard__")
        result = export_classification(self.root, self.batch, self.root / "dataset")
        self.assertEqual(result["train"] + result["val"], 7)
        self.assertFalse(list((self.root / "dataset").rglob(self.items[0]["file"])))

    def test_no_overwrite(self):
        target = self.root / "dataset"
        target.mkdir()
        with self.assertRaisesRegex(ValueError, "new destination"):
            export_classification(self.root, self.batch, target)

    def test_sahi_settings_validation_and_yolo_default(self):
        source = self.root / "source"
        source.mkdir()
        model = self.root / "model.pt"
        model.write_bytes(b"checkpoint")
        base = {"project": str(self.root), "source": str(source), "model": str(model),
                "confidence": ".25", "device": "cpu"}
        sahi = {**base, "method": "sahi", "slice_width": "1920", "slice_height": "512",
                "overlap_width": ".2", "overlap_height": "0"}
        with patch("aikensa_trainer.crops.gpu_status", return_value={"available": False}), \
             patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.crops.subprocess.Popen"):
            batch = load_batch(self.root, start_crops(sahi)["id"])
            self.assertEqual((batch["method"], batch["slice_width"], batch["slice_height"]), ("sahi", 1920, 512))
            self.assertEqual((batch["overlap_width"], batch["overlap_height"]), (.2, 0))
            self.assertEqual(load_batch(self.root, start_crops(base)["id"])["method"], "yolo")
            for bad in ({"slice_width": 0}, {"slice_height": 1.5},
                        {"overlap_width": "1"}, {"overlap_height": "-.1"}):
                with self.assertRaises(ValueError):
                    start_crops({**sahi, **bad})
            with self.assertRaisesRegex(ValueError, "YOLO or SAHI"):
                start_crops({**base, "method": "other"})

    def test_crop_worker_sahi_uses_full_image_coordinates(self):
        source = self.root / "source"
        source.mkdir()
        Image.new("RGB", (100, 80), "red").save(source / "image.png")
        job = {"source": str(source), "model": "model.pt", "device": "0", "confidence": .3,
               "method": "sahi", "slice_width": 32, "slice_height": 24,
               "overlap_width": .2, "overlap_height": 0, "items": []}
        (self.path / "batch.json").write_text(json.dumps(job))
        yolo = Mock(task="detect")
        detection = types.SimpleNamespace(bbox=types.SimpleNamespace(to_xyxy=lambda: [55.2, 35.1, 80.4, 60.8]))
        sliced = Mock(return_value=types.SimpleNamespace(object_prediction_list=[detection]))
        wrapper = Mock()
        auto = types.SimpleNamespace(from_pretrained=Mock(return_value=wrapper))
        with patch.dict("sys.modules", {"ultralytics": types.SimpleNamespace(YOLO=Mock(return_value=yolo)),
                                       "sahi": types.SimpleNamespace(AutoDetectionModel=auto),
                                       "sahi.predict": types.SimpleNamespace(get_sliced_prediction=sliced)}):
            crop_worker.main(self.path)
        batch = json.loads((self.path / "batch.json").read_text())
        self.assertEqual(batch["status"], "completed")
        self.assertEqual(batch["items"][0]["box"], [55, 35, 81, 61])
        with Image.open(self.path / batch["items"][0]["file"]) as crop:
            self.assertEqual(crop.size, (26, 26))
        self.assertEqual(auto.from_pretrained.call_args.kwargs["device"], "cuda:0")
        self.assertEqual(sliced.call_args.kwargs["slice_width"], 32)
        self.assertEqual(sliced.call_args.kwargs["overlap_height_ratio"], 0)
        yolo.predict.assert_not_called()

    def test_an_import_that_was_cut_off_does_not_block_the_others(self):
        unfinished = self.path.parent / ("b" * 32)
        unfinished.mkdir()
        Image.new("RGB", (10, 10)).save(unfinished / "image_00000000.png")
        self.assertEqual([len(batch["items"]) for batch in list_batches(self.root)], [8])
        self.assertTrue((unfinished / "image_00000000.png").is_file())


if __name__ == "__main__":
    unittest.main()
