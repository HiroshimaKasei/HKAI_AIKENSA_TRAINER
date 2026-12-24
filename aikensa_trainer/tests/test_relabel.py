import base64
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from aikensa_trainer import labeling, processes, relabel
from aikensa_trainer.projects import create_project, create_workflow


def box(label, x=1, y=1):
    return {"label": label, "points": [[x, y], [x + 5, y + 5]], "shape_type": "rectangle", "group_id": None}


class RelabelTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.project = create_project(temp.name, "Parts")["project"]
        self.task = Path(create_workflow(self.project, "Clips", "detect")["path"]).resolve()
        self.images = self.task / "images"

    def add(self, name, *shapes, **more):
        path = self.images / f"{name}.png"
        path.parent.mkdir(parents=True, exist_ok=True)
        Image.new("RGB", (100, 60)).save(path)
        if shapes or more:
            path.with_suffix(".json").write_text(json.dumps(
                {"version": "5.0", "shapes": list(shapes), "imageWidth": 100, "imageHeight": 60, **more}), encoding="utf-8")
        return path.with_suffix(".json")

    def read(self, path):
        return json.loads(path.read_text(encoding="utf-8"))

    def labels(self, path):
        return [shape["label"] for shape in self.read(path)["shapes"]]

    def replace(self, changes, **options):
        return relabel.replace(str(self.task), str(self.images), changes, **options)

    def test_a_wrong_label_is_replaced_in_all_images_and_everything_else_stays(self):
        first = self.add("a", box("WHITE"), box("BROWN", 20), flags={"ok": True}, imageData=None)
        second = self.add("sub/b", {**box("WHITE"), "group_id": 7, "note": "kept"})
        other = self.add("c", box("BROWN"))
        self.add("unlabeled")
        before, untouched = self.read(first), other.read_bytes()
        self.add("nothing", imageData=None)  # checked, without any object
        found = relabel.usage(str(self.task), str(self.images))
        self.assertEqual([(file["name"], file["labels"]) for file in found["files"]],
                         [("a.png", {"WHITE": [1, 0], "BROWN": [1, 0]}), ("c.png", {"BROWN": [1, 0]}), ("sub/b.png", {"WHITE": [1, 0]})])
        self.assertEqual(found["files"][0]["path"], labeling.open_image(str(self.images / "a.png"))["path"])
        self.assertEqual((found["last"], found["unreadable"]), (None, []))

        result = self.replace({"WHITE": " GREY "})
        self.assertEqual((result["count"], result["images"], result["changes"]), (2, 2, {"WHITE": "GREY"}))
        before["shapes"][0]["label"] = "GREY"
        self.assertEqual(self.read(first), before)
        self.assertEqual(self.read(second)["shapes"], [{**box("GREY"), "group_id": 7, "note": "kept"}])
        self.assertEqual(other.read_bytes(), untouched)
        self.assertEqual(relabel.usage(str(self.task), str(self.images))["last"],
                         {key: result[key] for key in ("id", "time", "changes", "count", "images")})

    def test_two_labels_can_be_exchanged_and_all_can_become_one(self):
        path = self.add("a", box("WHITE"), box("BROWN", 20), box("HOLE", 40))
        self.replace({"WHITE": "BROWN", "BROWN": "WHITE"})
        self.assertEqual(self.labels(path), ["BROWN", "WHITE", "HOLE"])
        merged = self.replace({"WHITE": "CLIP", "BROWN": "CLIP", "HOLE": "CLIP"})
        self.assertEqual(self.labels(path), ["CLIP"] * 3)
        # The record knows which was which, also after merging; older ones follow.
        self.assertEqual(relabel.undo(str(self.task), merged["id"])["count"], 3)
        self.assertEqual(self.labels(path), ["BROWN", "WHITE", "HOLE"])
        relabel.undo(str(self.task), relabel.usage(str(self.task), str(self.images))["last"]["id"])
        self.assertEqual(self.labels(path), ["WHITE", "BROWN", "HOLE"])
        with self.assertRaisesRegex(ValueError, "Only the last"):
            relabel.undo(str(self.task), merged["id"])

    def test_only_what_a_model_labeled_and_nobody_checked(self):
        checked = self.add("a", box("WHITE"))
        mixed = self.add("b", box("WHITE"), box("WHITE", 20), box("BROWN", 40), **{labeling.MODEL_KEY: {"model": "m", "added": 2}})
        found = relabel.usage(str(self.task), str(self.images))["files"]
        self.assertEqual([file["labels"] for file in found], [{"WHITE": [1, 0]}, {"WHITE": [2, 1], "BROWN": [1, 1]}])
        self.assertEqual(self.replace({"WHITE": "GREY"}, only_model=True)["count"], 1)
        self.assertEqual((self.labels(checked), self.labels(mixed)), (["WHITE"], ["WHITE", "GREY", "BROWN"]))
        self.assertIn(labeling.MODEL_KEY, self.read(mixed))  # replacing is not checking

    def test_only_the_chosen_images(self):
        paths = [self.add(name, box("WHITE")) for name in ("a", "b", "sub/a")]
        files = relabel.usage(str(self.task), str(self.images))["files"]
        self.assertEqual([file["name"] for file in files], ["a.png", "b.png", "sub/a.png"])
        untouched = paths[1].read_bytes()
        result = self.replace({"WHITE": "GREY"}, images=[files[0]["path"], files[2]["path"], str(self.images / "gone.png")])
        self.assertEqual((result["count"], result["images"]), (2, 2))
        self.assertEqual([self.labels(path) for path in paths], [["GREY"], ["WHITE"], ["GREY"]])
        self.assertEqual(paths[1].read_bytes(), untouched)
        for images in ([], "a.png", [1], [files[0]["path"]], [str(self.task / "other.png")]):
            with self.subTest(images), self.assertRaises(ValueError):
                self.replace({"WHITE": "BLACK"}, images=images)
        relabel.undo(str(self.task), result["id"])
        self.assertEqual([self.labels(path) for path in paths], [["WHITE"]] * 3)

    def test_the_preview_shows_a_smaller_picture_with_the_annotations(self):
        path = self.add("a", box("WHITE"), flags={}).with_suffix(".png")
        Image.new("RGB", (3000, 500)).save(path)
        shown = relabel.preview(str(path))
        self.assertEqual((shown["width"], shown["height"]), (3000, 500))
        self.assertEqual(shown["shapes"], [{"label": "WHITE", "shape_type": "rectangle", "points": [[1, 1], [6, 6]]}])
        with Image.open(io.BytesIO(base64.b64decode(shown["image"].split(",")[1]))) as picture:
            self.assertEqual(picture.size, (1400, 233))
        self.add("unlabeled")
        self.assertEqual(relabel.preview(str(self.images / "unlabeled.png"))["shapes"], [])

    def test_undo_leaves_what_was_edited_since(self):
        path, removed = self.add("a", box("GREY"), box("WHITE", 20), box("WHITE", 40), box("WHITE", 60)), self.add("b", box("WHITE"))
        result = self.replace({"WHITE": "GREY"})
        data = self.read(path)
        del data["shapes"][0]                        # the places in the list have changed
        data["shapes"][1]["label"] = "HOLE"          # another label was chosen
        data["shapes"][2]["points"][1] = [70, 50]    # the box was resized
        path.write_text(json.dumps(data), encoding="utf-8")
        removed.unlink()
        undone = relabel.undo(str(self.task), result["id"])
        self.assertEqual((undone["count"], undone["images"], undone["kept"]), (1, 1, 3))
        self.assertEqual(self.labels(path), ["WHITE", "HOLE", "GREY"])
        self.assertFalse(removed.exists())

    def test_a_failure_halfway_changes_nothing(self):
        paths = [self.add(name, box("WHITE")) for name in "abc"]
        write, calls = labeling._write_sidecar, []

        def failing(path, data):
            calls.append(path)
            if len(calls) == 3:
                raise OSError(28, "No space left on device")
            return write(path, data)

        with patch.object(labeling, "_write_sidecar", failing), self.assertRaisesRegex(ValueError, "No label was changed"):
            self.replace({"WHITE": "GREY"})
        self.assertEqual([self.labels(path) for path in paths], [["WHITE"]] * 3)
        self.assertIsNone(relabel.usage(str(self.task), str(self.images))["last"])

    def test_a_replacement_cut_short_by_the_pc_can_be_undone(self):
        paths = [self.add(name, box("WHITE")) for name in "ab"]
        write = labeling._write_sidecar
        with patch.object(labeling, "_write_sidecar", side_effect=[None, KeyboardInterrupt]), self.assertRaises(KeyboardInterrupt):
            self.replace({"WHITE": "GREY"})
        data = self.read(paths[0])
        data["shapes"][0]["label"] = "GREY"
        write(paths[0], data)
        last = relabel.usage(str(self.task), str(self.images))["last"]
        self.assertEqual(relabel.undo(str(self.task), last["id"])["kept"], 0)
        self.assertEqual([self.labels(path) for path in paths], [["WHITE"]] * 2)

    def test_refuses_bad_labels_and_files_in_use(self):
        path = self.add("a", box("WHITE"))
        self.add("broken").write_text("{", encoding="utf-8")
        for changes in ({}, {"WHITE": " "}, {"WHITE": "A,B"}, {"WHITE": "WHITE"}, {"WHITE": None}, {"GONE": "GREY"}, None):
            with self.subTest(changes), self.assertRaises(ValueError):
                self.replace(changes)
        with self.assertRaisesRegex(ValueError, "outside the workspace"):
            relabel.replace(str(self.task), str(self.task / ".aikensa"), {"WHITE": "GREY"})
        job = self.task / ".aikensa" / "runs" / "r1" / "job.json"
        job.parent.mkdir(parents=True)
        for state, running in (({"status": "preparing", "labeled": {}}, ([job], [])), ({"status": "running", "apply_all": True}, ([], [job]))):
            job.write_text(json.dumps(state))
            with patch.object(processes, "running_jobs", return_value=running), self.assertRaisesRegex(ValueError, "reading|running"):
                self.replace({"WHITE": "GREY"})
        self.assertEqual(self.labels(path), ["WHITE"])
        job.write_text(json.dumps({"status": "running", "labeled": {}}))  # it has its own copy by now
        with patch.object(processes, "running_jobs", return_value=([job], [])):
            self.assertEqual(self.replace({"WHITE": "GREY"})["unreadable"], ["broken.json"])

    def test_the_editor_notices_the_change_and_old_records_are_removed(self):
        path = self.add("a", box("L0"))
        opened = labeling.open_image(str(path.with_suffix(".png")))
        with patch.object(relabel, "KEEP", 3):
            for number in range(5):
                self.replace({f"L{number}": f"L{number + 1}"})
        self.assertEqual(len(list((self.task / ".aikensa" / "label-changes").iterdir())), 3)
        with self.assertRaisesRegex(ValueError, "changed on disk"):
            labeling.save_image(opened["path"], opened["shapes"], opened["revision"])


if __name__ == "__main__":
    unittest.main()
