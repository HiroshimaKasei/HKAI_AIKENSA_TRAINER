import base64
import io
import json
import shutil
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
        # A second batch from the same originals, here as one tile each.
        second = classification.import_images(str(self.root), str(self.source), {"width": 20, "height": 20, "overlap_percent": 0})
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

    def folder(self, name, colors):
        path = self.root / "sorted" / name
        (path / "sub").mkdir(parents=True, exist_ok=True)
        for i, color in enumerate(colors):
            Image.new("RGB", (20, 20), color).save((path / "sub" if i % 2 else path) / f"{i}.png")
        return str(path)

    def labels(self):
        return sorted((Path(item["source"]).parts[-1], item["label"]) for batch in crops.list_batches(str(self.root))
                      for item in batch["items"])

    def test_a_share_of_unsorted_images_continues_with_the_images_that_are_left(self):
        folder = self.folder("mixed", [(i, 9, 9) for i in range(10)])
        tiling = {"width": 10, "height": 20, "overlap_percent": 0}
        for prepared, files in ((None, 1), (tiling, 2)):
            counts = [classification.import_images(str(self.root), folder, prepared, share)["count"] for share in (30, 30, 100)]
            self.assertEqual(counts, [3 * files, 3 * files, 4 * files])
            with self.assertRaisesRegex(ValueError, "already been added"):
                classification.import_images(str(self.root), folder, prepared)

    def test_class_folder_import_reports_every_image(self):
        from unittest.mock import patch
        from aikensa_trainer import import_progress
        ok = self.folder("OK", [(0, i, 0) for i in range(3)])
        with patch.object(import_progress, "report") as report:
            classification.import_class_folders(str(self.root), [{"label": "OK", "folder": ok}])
        self.assertEqual([call.args for call in report.call_args_list], [("checking", i, 3) for i in range(3)])

    def test_class_folders_are_imported_with_their_class_and_train_at_once(self):
        ok = self.folder("OK", [(0, i, 0) for i in range(8)])
        ng = self.folder("NG", [(0, 0, i + 1) for i in range(4)])
        scan = classification.scan_class_folders(str(self.root / "sorted"), parent=True)["folders"]
        self.assertEqual([(row["label"], row["count"]) for row in scan], [("NG", 4), ("OK", 8)])
        self.assertEqual(classification.scan_class_folders(ok)["folders"][0]["count"], 8)
        result = classification.import_class_folders(str(self.root), [{"label": "OK", "folder": ok}, {"label": "NG", "folder": ng}])
        self.assertEqual((result["count"], result["classes"], result["conflicts"]), (12, {"OK": 8, "NG": 4}, 0))
        self.assertEqual(len(list(Path(ok).rglob("*.png"))), 8)
        summary = classification.class_summary(str(self.root))
        self.assertEqual(summary, {"classes": [{"label": "OK", "images": 8, "sources": 8}, {"label": "NG", "images": 4, "sources": 4}],
                                   "unassigned": 0, "discarded": 0})
        prepared = classification.prepare_assigned(str(self.root), 75, 25, 0)
        dataset = Path(prepared["destination"])
        self.assertEqual(prepared["counts"], {"train": 9, "val": 3})
        # The split is made within each class, so a small class keeps its share of the validation images.
        self.assertEqual([len(list((dataset / "val" / name).iterdir())) for name in ("OK", "NG")], [2, 1])
        again = classification.import_class_folders(str(self.root), [{"label": "OK", "folder": ok}])
        self.assertEqual((again["id"], again["count"], again["skipped"]), (None, 0, 8))
        self.assertEqual(len(crops.list_batches(str(self.root))), 1)

    def test_class_folders_give_a_class_to_unsorted_images_but_keep_decisions(self):
        batch = classification.import_images(str(self.root), str(self.source))["id"]  # Five pictures without a class.
        classification.assign(str(self.root), batch, 0, "NG")
        classification.assign(str(self.root), batch, 1, "__discard__")
        result = classification.import_class_folders(str(self.root), [{"label": "OK", "folder": str(self.source)}])
        self.assertEqual((result["count"], result["assigned"], result["skipped"]), (0, 3, 2))
        self.assertEqual([label for _, label in self.labels()], ["NG", "__discard__", "OK", "OK", "OK"])

    def test_picture_in_two_class_folders_is_left_for_a_person_to_decide(self):
        rows = [{"label": "OK", "folder": self.folder("OK", [(1, 1, 1), (2, 2, 2)])},
                {"label": "NG", "folder": self.folder("NG", [(1, 1, 1), (3, 3, 3)])}]
        result = classification.import_class_folders(str(self.root), rows)
        self.assertEqual((result["count"], result["conflicts"], result["classes"]), (3, 1, {"OK": 1, "NG": 1}))
        self.assertEqual(classification.class_summary(str(self.root))["unassigned"], 1)

    def test_class_folder_problems_change_nothing(self):
        ok = self.folder("OK", [(1, 1, 1)])
        for rows, message in (([], "at least one"), ([{"label": "O K", "folder": ok}], "Invalid classification"),
                              ([{"label": "OK", "folder": ok + "x"}], "does not exist"),
                              ([{"label": "OK", "folder": ok}, {"label": "ok", "folder": str(self.source)}], "unique"),
                              ([{"label": "OK", "folder": ok}, {"label": "NG", "folder": ok + "/sub"}], "non-overlapping")):
            with self.assertRaisesRegex(ValueError, message):
                classification.import_class_folders(str(self.root), rows)
        (Path(ok) / "broken.png").write_bytes(b"no image")
        with self.assertRaisesRegex(ValueError, "Could not read"):
            classification.import_class_folders(str(self.root), [{"label": "OK", "folder": ok}])
        self.assertEqual(crops.list_batches(str(self.root)), [])

    def test_folder_names_become_valid_unique_classes(self):
        self.assertEqual(classification.suggested_class("OK images"), "OK_images")
        self.assertEqual(classification.suggested_class("\u826f\u54c1"), "class")
        self.assertEqual(classification.suggested_class("ok", ["OK"]), "ok_2")
        self.assertEqual(classification.suggested_class("CON"), "class")

    def test_many_images_change_class_together_or_not_at_all(self):
        batch = classification.import_images(str(self.root), str(self.source))["id"]
        changes = [{"batch": batch, "item": i, "label": "OK"} for i in range(3)]
        self.assertEqual(classification.assign_many(str(self.root), changes), {"count": 3})
        for bad in ({"batch": batch, "item": 9, "label": "NG"}, {"batch": batch, "item": 1, "label": "N G"},
                    {"batch": batch, "item": True, "label": "NG"}):
            with self.assertRaises(ValueError):
                classification.assign_many(str(self.root), [{"batch": batch, "item": 0, "label": "NG"}, bad])
        self.assertEqual([item["label"] for item in crops.load_batch(str(self.root), batch)["items"]], ["OK"] * 3 + [None] * 2)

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

    def split(self, items, percentages):
        assignment = classification._folder_assignment(items, sorted({item["label"] for item in items}), percentages)
        return {source for source, split in assignment.items() if split == "val"}, assignment

    def test_images_keep_their_side_when_others_are_added(self):
        images = [{"source": f"/photos/IMG_{i:04d}.png", "label": "NG" if i % 10 == 0 else "OK"} for i in range(220)]
        # Crops of one photo can belong to both classes.
        shared = images + [{**item, "label": "NG"} for i, item in enumerate(images) if i % 7 == 1]
        for items in (images, shared):
            first = {item["source"] for item in images[:200]}
            before, _ = self.split([item for item in items if item["source"] in first], {"train": 80, "val": 20})
            after, assignment = self.split(items, {"train": 80, "val": 20})
            self.assertEqual((len(before), len(after)), (40, 44))
            self.assertLessEqual(len(before - after), 2)  # only at the border, which moves with the number of images
            self.assertLessEqual(len(after & first - before), 2)
            self.assertEqual({assignment[item["source"]] for item in items if item["label"] == "NG"}, {"train", "val"})

    def test_every_class_is_in_every_split_when_photos_are_shared(self):
        items = [{"source": f"p{i}", "label": label} for i in range(12) for label in ("A", *("B" if i < 3 else "C",))]
        _, assignment = self.split(items, {"train": 70, "val": 20, "test": 10})
        for label in "ABC":
            self.assertEqual({assignment[item["source"]] for item in items if item["label"] == label}, {"train", "val", "test"})

    def test_a_picture_is_added_once_also_from_another_folder(self):
        project = str(self.root)
        classification.import_images(project, str(self.source))
        copy = self.root / "archive" / "day1"
        shutil.copytree(self.source, copy)
        with self.assertRaisesRegex(ValueError, "already been added"):
            classification.import_images(project, str(copy.parent))
        Image.new("RGB", (20, 20), (9, 9, 9)).save(copy / "new.png")
        self.assertEqual(classification.import_images(project, str(copy.parent))["count"], 1)
        # Full images do not stand in the way of tiles, and tiles not in the way of full images.
        whole = {"width": 20, "height": 20, "overlap_percent": 0}
        self.assertEqual(classification.import_images(project, str(copy), whole)["count"], 6)
        tiles = self.root / "tiles-first"
        tiles.mkdir()
        classification.import_images(str(tiles), str(copy), whole)
        self.assertEqual(classification.import_images(str(tiles), str(copy))["count"], 6)

    def test_internal_folders_of_a_project_are_not_imported(self):
        hidden = self.source / "Clips" / ".aikensa" / "runs"
        hidden.mkdir(parents=True)
        Image.new("RGB", (20, 20), (7, 7, 7)).save(hidden / "results.png")
        self.assertEqual(classification.import_images(str(self.root), str(self.source))["count"], 5)

    def test_an_import_that_was_cut_off_does_not_block_the_task(self):
        classification.import_class_folders(str(self.root), [{"label": "OK", "folder": str(self.source)}])
        (self.root / ".aikensa" / "crops" / ("b" * 32)).mkdir()
        self.assertEqual(classification.class_summary(str(self.root))["classes"], [{"label": "OK", "images": 5, "sources": 5}])
        with self.assertRaisesRegex(ValueError, "already been added"):
            classification.import_images(str(self.root), str(self.source))


if __name__ == "__main__":
    unittest.main()
