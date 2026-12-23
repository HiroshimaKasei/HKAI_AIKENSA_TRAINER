import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from aikensa_trainer.labeling import folder_images, image_count, open_image, save_image

BOX = {"label": "clip", "points": [[5, 6], [60, 50]], "group_id": None, "shape_type": "rectangle", "flags": {}, "mask": None}


class LabelFileTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name).resolve()
        self.image = self.root / "part.1.png"
        self.sidecar = self.root / "part.1.json"
        Image.new("RGB", (100, 80)).save(self.image)

    def tearDown(self):
        self.temp.cleanup()

    def test_taking_back_a_label_file_makes_the_image_unlabeled(self):
        before = self.image.read_bytes()
        revision = save_image(str(self.image), [BOX], None)["revision"]
        self.assertIsNone(save_image(str(self.image), None, revision)["revision"])
        self.assertFalse(self.sidecar.exists())
        self.assertIsNone(open_image(str(self.image))["revision"])
        self.assertEqual(self.image.read_bytes(), before)
        self.assertIsNotNone(save_image(str(self.image), [BOX], None)["revision"])

    def test_a_label_file_changed_meanwhile_is_not_removed(self):
        revision = save_image(str(self.image), [BOX], None)["revision"]
        data = json.loads(self.sidecar.read_text(encoding="utf-8"))
        data["shapes"].append({**BOX, "label": "other"})
        self.sidecar.write_text(json.dumps(data), encoding="utf-8")
        for known in (revision, None):
            with self.assertRaisesRegex(ValueError, "changed on disk"):
                save_image(str(self.image), None, known)
        self.assertEqual(json.loads(self.sidecar.read_text(encoding="utf-8")), data)

    def test_image_count_matches_the_image_list_without_reading_labels(self):
        for name in ("a.PNG", "b.jpg", "left/c.png", "left/.d.png", ".aikensa/e.png", "notes.txt"):
            path = self.root / name
            path.parent.mkdir(exist_ok=True)
            path.touch()
        for name in ("a.json", "left/c.json", "left/.d.json", ".aikensa/e.json", "other.json"):
            (self.root / name).write_text("not read", encoding="utf-8")
        with patch("pathlib.Path.read_text", side_effect=AssertionError("label file was read")):
            count = image_count(str(self.root))
        self.assertEqual(count, {"folder": str(self.root), "total": 4, "labeled": 2})
        self.assertEqual(count["total"], len(folder_images(str(self.root))[1]))
        with self.assertRaisesRegex(ValueError, "does not exist"):
            image_count(str(self.root / "missing"))

    def test_only_files_of_the_same_name_are_checked_when_an_image_is_used(self):
        for index in range(20):
            (self.root / f"other{index}.png").touch()
        checked, is_file = [], Path.is_file
        with patch.object(Path, "is_file", lambda path: checked.append(path.name) or is_file(path)):
            open_image(str(self.image))
        self.assertEqual({name for name in checked if name.startswith("other")}, set())


if __name__ == "__main__":
    unittest.main()
