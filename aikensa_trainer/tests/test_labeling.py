import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from aikensa_trainer.dataset import export_labelme
from aikensa_trainer.labeling import browse_folder, open_image, save_image, thumbnail


def shape(kind, points, group=None):
    return {"label": "item", "points": points, "group_id": group,
            "shape_type": kind, "flags": {}, "mask": None}


class LabelingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.image = self.root / "sample.png"
        Image.new("RGB", (100, 80)).save(self.image)

    def tearDown(self):
        self.temp.cleanup()

    def test_browse_and_save_labelme_points_lines_and_rectangle(self):
        (self.root / "nested").mkdir()
        entries = browse_folder(str(self.root))["entries"]
        self.assertEqual([entry["name"] for entry in entries], ["nested", "sample.png"])
        opened = open_image(str(self.image))
        self.assertIsNone(opened["revision"])
        self.assertTrue(opened["image"].startswith("data:image/png;base64,"))
        shapes = [shape("rectangle", [[5, 6], [60, 50]]),
                  shape("point", [[10, 12]], 2),
                  shape("line", [[20, 20], [40, 30]])]
        result = save_image(str(self.image), shapes, opened["revision"])
        data = json.loads(self.image.with_suffix(".json").read_text(encoding="utf-8"))
        self.assertEqual(data["imagePath"], "sample.png")
        self.assertEqual(data["shapes"], shapes)
        self.assertEqual(open_image(str(self.image))["revision"], result["revision"])
        self.assertTrue(browse_folder(str(self.root))["entries"][1]["labeled"])

    def test_thumbnail_is_small_and_does_not_change_source(self):
        import base64
        import io

        before = self.image.read_bytes()
        encoded = thumbnail(str(self.image))["image"]
        self.assertTrue(encoded.startswith("data:image/jpeg;base64,"))
        with Image.open(io.BytesIO(base64.b64decode(encoded.split(",", 1)[1]))) as image:
            self.assertLessEqual(image.width, 96)
            self.assertLessEqual(image.height, 72)
        self.assertEqual(self.image.read_bytes(), before)

    def test_preserves_labelme_metadata_and_shape_attributes(self):
        sidecar = self.image.with_suffix(".json")
        existing = {"version": "5.0.0", "flags": {"review": True}, "imagePath": "sample.png",
                    "imageData": "embedded", "imageWidth": 100, "imageHeight": 80,
                    "custom": {"keep": True},
                    "shapes": [{**shape("point", [[12, 14]]), "custom_shape": "keep"}]}
        sidecar.write_text(json.dumps(existing), encoding="utf-8")
        opened = open_image(str(self.image))
        opened["shapes"][0]["points"] = [[13, 14]]
        save_image(str(self.image), opened["shapes"], opened["revision"])
        result = json.loads(sidecar.read_text(encoding="utf-8"))
        self.assertEqual(result["imageData"], "embedded")
        self.assertEqual(result["custom"], {"keep": True})
        self.assertEqual(result["shapes"][0]["custom_shape"], "keep")

    def test_refuses_external_edits_and_new_sidecar_race(self):
        opened = open_image(str(self.image))
        sidecar = self.image.with_suffix(".json")
        external = {"imageWidth": 100, "imageHeight": 80, "shapes": []}
        sidecar.write_text(json.dumps(external), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "changed on disk"):
            save_image(str(self.image), [shape("point", [[2, 3]])], opened["revision"])
        self.assertEqual(json.loads(sidecar.read_text()), external)
        opened = open_image(str(self.image))
        sidecar.write_text(json.dumps({**external, "flags": {"external": True}}), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "changed on disk"):
            save_image(str(self.image), [], opened["revision"])

    def test_rejects_bad_shapes_without_writing(self):
        for invalid in [shape("rectangle", [[1, 1], [1, 10]]),
                        shape("point", [[100, 10]]),
                        shape("line", [[1, 1], [1, 1]]),
                        shape("point", [[float("nan"), 1]])]:
            with self.subTest(invalid=invalid):
                with self.assertRaises(ValueError):
                    save_image(str(self.image), [invalid], None)
                self.assertFalse(self.image.with_suffix(".json").exists())

    def test_rejects_unsupported_shape_and_duplicate_image_basename(self):
        sidecar = self.image.with_suffix(".json")
        sidecar.write_text(json.dumps({"imageWidth": 100, "imageHeight": 80,
                                      "shapes": [shape("mask", [[1, 1]])]}))
        with self.assertRaisesRegex(ValueError, "Unsupported"):
            open_image(str(self.image))
        Image.new("RGB", (100, 80)).save(self.root / "sample.jpg")
        with self.assertRaisesRegex(ValueError, "Multiple images"):
            open_image(str(self.image))

    def test_saved_skeleton_lines_export_as_two_pose_instances(self):
        for name in ("sample", "other"):
            path = self.root / f"{name}.png"
            if not path.exists():
                Image.new("RGB", (100, 80)).save(path)
            lines = [shape("line", [[10, 10], [30, 20]]),
                     shape("line", [[60, 50], [85, 65]])]
            save_image(str(path), lines, None)
        with tempfile.TemporaryDirectory() as destination:
            output = Path(destination) / "dataset"
            export_labelme(self.root, output, "pose", ["item"], keypoints=2)
            rows = next((output / "labels" / "train").iterdir()).read_text().splitlines()
            self.assertEqual(len(rows), 2)
            self.assertEqual(len(rows[0].split()), 11)


if __name__ == "__main__":
    unittest.main()
