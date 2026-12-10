import base64
import io
import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from aikensa_trainer import classification, crops


class ClassificationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.source = self.root / "incoming"
        self.source.mkdir()
        for i in range(5):
            Image.new("RGB", (20, 20), (i, 0, 0)).save(self.source / f"{i}.png")

    def tearDown(self):
        self.temp.cleanup()

    def test_import_organize_and_prepare_preserves_sources(self):
        first = classification.import_images(str(self.root), str(self.source))
        second = classification.import_images(str(self.root), str(self.source))
        for batch, label in ((first["id"], "OK"), (second["id"], "NG")):
            for index in range(4):
                classification.assign(str(self.root), batch, index, label)
        classification.assign(str(self.root), second["id"], 4, "__discard__")
        result = classification.export_organized(str(self.root))
        organized = Path(result["destination"])
        self.assertEqual((result["count"], result["unreviewed"]), (8, 1))
        self.assertEqual(len(list((organized / "OK").glob("*.png"))), 4)
        self.assertEqual(len(list((organized / "NG").glob("*.png"))), 4)
        self.assertEqual(len(list(self.source.glob("*.png"))), 5)
        with self.assertRaisesRegex(ValueError, "never overwritten"):
            classification.export_organized(str(self.root), str(organized))
        prepared = classification.prepare_dataset(str(self.root), str(organized), train_percent=75, val_percent=25)
        self.assertEqual(prepared["counts"], {"train": 6, "val": 2})
        dataset = Path(prepared["destination"])
        manifest = json.loads((dataset / "aikensa-manifest.json").read_text())
        split_by_source = {}
        for item in manifest["items"]:
            split_by_source.setdefault(item["source"], set()).add(item["split"])
            self.assertTrue((dataset / item["path"]).is_file())
        self.assertTrue(all(len(splits) == 1 for splits in split_by_source.values()))
        self.assertTrue((dataset / "train" / "OK").is_dir())
        self.assertTrue((dataset / "val" / "NG").is_dir())
        self.assertTrue(crops.item_thumbnail(str(self.root), first["id"], 0).startswith("data:image/jpeg;base64,"))

    def test_class_folder_import_and_split_validation(self):
        source = self.root / "classes"
        for label in ("OK", "CLIPHANIRE"):
            folder = source / label
            folder.mkdir(parents=True)
            for i in range(3):
                Image.new("RGB", (10, 10)).save(folder / f"{i}.png")
        result = classification.prepare_dataset(str(self.root), str(source),
                                                train_percent=34, val_percent=33, test_percent=33)
        self.assertEqual(result["counts"], {"train": 2, "val": 2, "test": 2})
        with self.assertRaisesRegex(ValueError, "total 100"):
            classification.prepare_dataset(str(self.root), str(source), train_percent=80, val_percent=30)
        with self.assertRaisesRegex(ValueError, "outside"):
            classification.prepare_dataset(str(self.root), str(source), str(source / "nested"))

    def test_mapped_class_folders_keep_crop_sources_together_after_relabeling(self):
        export = self.root / "crops"
        items, folders = [], []
        for folder_name, label in (("ORANGECLIP", "OK"), ("BROWNCLIP", "NG")):
            folder = export / folder_name
            (folder / "nested").mkdir(parents=True)
            folders.append({"folder": str(folder), "label": label})
            for image_id in range(3):
                file = folder / "nested" / f"{image_id}.png"
                Image.new("RGB", (16, 16)).save(file)
                items.append({"label": folder_name, "source": f"photo-{image_id}",
                              "path": file.relative_to(export).as_posix()})
        (export / "aikensa-classification.json").write_text(json.dumps({"version": 1, "items": items}))
        options = {"folders": folders, "train_percent": 80, "val_percent": 10, "test_percent": 10}
        config = classification.folder_config(options, self.root)
        result = classification.prepare_folder_dataset(config, self.root / "dataset")
        self.assertEqual(result["counts"], {"train": 2, "val": 2, "test": 2})
        dataset = Path(result["destination"])
        manifest = json.loads((dataset / "aikensa-manifest.json").read_text())["items"]
        for i in range(3):
            grouped = [item for item in manifest if item["source"] == f"photo-{i}"]
            self.assertEqual({item["label"] for item in grouped}, {"OK", "NG"})
            self.assertEqual(len({item["split"] for item in grouped}), 1)
        with self.assertRaisesRegex(ValueError, "non-overlapping"):
            classification.folder_config({**options, "folders": [folders[0], {"label": "NG", "folder": str(export)}]},
                                         self.root)

    def test_reassign_discard_invalid_names_and_empty_export(self):
        batch = classification.import_images(str(self.root), str(self.source))["id"]
        with self.assertRaisesRegex(ValueError, "Assign at least"):
            classification.export_organized(str(self.root))
        with self.assertRaisesRegex(ValueError, "Invalid classification class"):
            classification.assign(str(self.root), batch, 0, "CON")
        classification.assign(str(self.root), batch, 0, "OK")
        classification.assign(str(self.root), batch, 0, "NG")
        classification.assign(str(self.root), batch, 0, None)
        self.assertIsNone(crops.load_batch(str(self.root), batch)["items"][0]["label"])

    def test_manifest_rejects_escape_and_missing_sources(self):
        folder = self.root / "organized"
        folder.mkdir()
        (folder / "aikensa-classification.json").write_text(json.dumps({
            "version": 1, "items": [{"label": "OK", "path": "../incoming/0.png", "source": "a"},
                                    {"label": "NG", "path": "../incoming/1.png", "source": "b"}]}))
        with self.assertRaisesRegex(ValueError, "Invalid image"):
            classification.prepare_dataset(str(self.root), str(folder))

    def test_imported_jpeg_works_in_existing_crop_preview(self):
        Image.new("RGB", (10, 10)).save(self.source / "photo.jpg")
        batch = classification.import_images(str(self.root), str(self.source))["id"]
        data = crops.load_batch(str(self.root), batch)
        index = next(i for i, item in enumerate(data["items"]) if item["source"].endswith("photo.jpg"))
        with Image.open(io.BytesIO(base64.b64decode(crops.item_image(str(self.root), batch, index)))) as image:
            self.assertEqual(image.format, "PNG")


if __name__ == "__main__":
    unittest.main()
