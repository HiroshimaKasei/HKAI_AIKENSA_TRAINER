import json
import os
import tempfile
import unittest
import zipfile
from pathlib import Path

from PIL import Image

from aikensa_trainer import classification
from aikensa_trainer.dataset import export_labelme, original_image
from aikensa_trainer.dataset_transfer import MANIFEST, export_dataset, import_dataset
from aikensa_trainer.labeling import save_image
from aikensa_trainer.projects import create_project, create_workflow, import_images, list_workflows


class DatasetTransferTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.source, self.usb = self.root / "source", self.root / "usb"
        self.source.mkdir()
        self.usb.mkdir()
        for index in range(4):
            Image.new("RGB", (40, 10), (index, 0, 0)).save(self.source / f"strip_{index}.png")
        self.here = create_project(str(self.root), "here")["project"]
        self.there = create_project(str(self.root), "there")["project"]

    def detection(self):
        task = Path(create_workflow(self.here, "Clips", "detect")["path"])
        import_images(str(task), str(self.source), {"width": 20, "height": 10, "overlap_percent": 0})
        shape = {"label": "CLIPWHITE", "shape_type": "rectangle", "points": [[1, 1], [5, 5]]}
        for image in sorted((task / "images").glob("*.png")):
            save_image(str(image), [shape], None)
        return task

    def contents(self, task):
        return {path.relative_to(task).as_posix(): path.read_bytes() for path in task.rglob("*") if path.is_file()
                and path.name not in {"project.json", "workflow.json"}}

    def test_detection_task_trains_on_the_other_machine_with_its_tile_groups(self):
        task = self.detection()
        (task / ".aikensa" / "runs" / "one").mkdir(parents=True)
        (task / ".aikensa" / "runs" / "one" / "best.pt").write_bytes(b"weights")
        exported = export_dataset(str(task), str(self.usb))
        self.assertEqual((exported["images"], exported["labeled"], exported["task"]), (8, 8, "detect"))
        self.assertRegex(Path(exported["path"]).name, r"^here_Clips_\d{8}\.aikensa\.zip$")
        self.assertEqual(len(list(self.usb.iterdir())), 1)  # no partial file
        with zipfile.ZipFile(exported["path"]) as archive:
            self.assertFalse(any("runs" in name for name in archive.namelist()))

        result = import_dataset(self.there, exported["path"])
        self.assertEqual((result["name"], result["project"], result["images"], result["labeled"]), ("Clips", "here", 8, 8))
        expected = {name: data for name, data in self.contents(task).items() if "runs" not in name}
        self.assertEqual(self.contents(Path(result["path"])), expected)
        images = Path(result["path"]) / "images"
        self.assertEqual({original_image(path, {}) for path in images.glob("*.png")}, set(self.source.iterdir()))
        counts = export_labelme(str(images), self.root / "split", "detect", ["CLIPWHITE"])
        self.assertEqual((counts["train"] % 2, counts["val"] % 2), (0, 0))  # both tiles of a strip stay together
        # Existing tasks are never replaced.
        self.assertEqual(import_dataset(self.there, exported["path"])["name"], "Clips-2")
        self.assertEqual([item["name"] for item in list_workflows(self.there)], ["Clips", "Clips-2"])

    def test_a_renamed_task_is_exported_under_its_new_name(self):
        task = self.detection()
        task = task.rename(task.with_name("Clips v2"))
        exported = export_dataset(str(task), str(self.usb))
        self.assertTrue(Path(exported["path"]).name.startswith("here_Clips v2_"))
        self.assertEqual(import_dataset(self.there, exported["path"])["name"], "Clips v2")

    def test_classification_keeps_the_class_of_every_image(self):
        task = create_workflow(self.here, "Sort", "classify")["path"]
        classification.import_class_folders(task, [{"label": "OK", "folder": str(self.source)}])
        before = classification.class_summary(task)
        exported = export_dataset(task, str(self.usb))
        self.assertEqual((exported["images"], exported["labeled"]), (4, 4))
        result = import_dataset(self.there, exported["path"])
        self.assertEqual(classification.class_summary(result["path"]), before)

    def test_export_refuses_what_cannot_be_moved(self):
        task = self.detection()
        empty = create_workflow(self.here, "Empty", "detect")["path"]
        for project, folder, message in ((self.here, self.usb, "Open the task"), (empty, self.usb, "no images"),
                                         (task, task / "images", "outside this task"), (task, self.usb / "no", "existing folder")):
            with self.assertRaisesRegex(ValueError, message):
                export_dataset(str(project), str(folder))
        self.assertEqual(list(self.usb.iterdir()), [])
        first, second = (Path(export_dataset(str(task), str(self.usb))["path"]) for _ in range(2))
        self.assertNotEqual(first, second)
        if os.name != "nt":
            self.assertEqual(first.stat().st_mode & 0o777, 0o644)

    def archive(self, entries, **manifest):
        path = self.usb / "made.zip"
        with zipfile.ZipFile(path, "w") as archive:
            archive.writestr(MANIFEST, json.dumps({"format": "aikensa-dataset", "version": 1, "name": "Made",
                                                   "task": "detect", **manifest}))
            for name, data in entries:
                archive.writestr(name, data)
        return str(path)

    def test_unexpected_archives_are_refused_and_leave_nothing_behind(self):
        good = ("images/a.png", (self.source / "strip_0.png").read_bytes())
        link = zipfile.ZipInfo("images/link.png")
        link.external_attr = 0o120777 << 16
        cases = [([good, (name, b"x")], {}, "unexpected entry") for name in (
            "../evil.png", "images/../../evil.png", "/images/evil.png", "C:/evil.png", "images\\..\\evil.png", "images/run.exe",
            "images/con.png", "images/A.png", ".aikensa/workflow.json", ".aikensa/runs/x/job.json",
            ".aikensa/crops/" + "a" * 32 + "/sub/a.png")]
        cases += [([good, (link, b"/etc/passwd")], {}, "unexpected entry"), ([], {}, "no images"),
                  ([good], {"version": 2}, "newer AIKENSA"), ([good], {"format": "other"}, "not a dataset"),
                  ([good], {"task": "segment"}, "invalid task"), ([good], {"name": "../x"}, "valid folder name"),
                  ([good, (".aikensa/image-tiles.json", "[]")], {}, "tile record"),
                  ([good, (".aikensa/crops/" + "a" * 32 + "/batch.json", "{}")], {}, "class record")]
        for entries, manifest, message in cases:
            with self.subTest(entries=[str(entry[0]) for entry in entries], manifest=manifest):
                # Some names are changed by zipfile itself; the check below covers whatever arrives.
                with self.assertRaisesRegex(ValueError, message):
                    import_dataset(self.there, self.archive(entries, **manifest))
                self.assertEqual(list((Path(self.there) / "workflows").iterdir()), [])
        self.assertFalse(list(self.root.rglob("evil.png")))
        made = import_dataset(self.there, self.archive([good]))
        self.assertEqual((made["images"], made["project"]), (1, None))  # exported before the project was recorded

    def test_damaged_and_foreign_files_are_reported(self):
        data = bytearray(Path(export_dataset(str(self.detection()), str(self.usb))["path"]).read_bytes())
        place = data.index(b"IDAT") + 6
        data[place] ^= 0xFF
        damaged, short, text = self.usb / "damaged.zip", self.usb / "short.zip", self.usb / "notes.zip"
        damaged.write_bytes(data)
        short.write_bytes(data[:len(data) // 2])
        text.write_text("hello")
        for path in (damaged, short, text):
            with self.assertRaisesRegex(ValueError, "damaged or not a dataset"):
                import_dataset(self.there, str(path))
        with self.assertRaisesRegex(ValueError, "Choose an exported dataset"):
            import_dataset(self.there, str(self.usb / "missing.zip"))
        self.assertEqual(list_workflows(self.there), [])


if __name__ == "__main__":
    unittest.main()
