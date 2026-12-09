import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from aikensa_trainer.crops import assign, export_classification, item_image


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


if __name__ == "__main__":
    unittest.main()
