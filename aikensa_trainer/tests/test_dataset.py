import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from aikensa_trainer.dataset import export_labelme, label_summary


class DatasetTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.source = self.root / "source"
        self.source.mkdir()
        self.output = self.root / "output"

    def tearDown(self):
        self.temp.cleanup()

    def add(self, name, shapes, size=(100, 100)):
        Image.new("RGB", size).save(self.source / f"{name}.png")
        (self.source / f"{name}.json").write_text(json.dumps({
            "imageWidth": size[0], "imageHeight": size[1], "shapes": shapes
        }), encoding="utf-8")

    @staticmethod
    def rectangle(x1, y1, x2, y2):
        return {"label": "item", "shape_type": "rectangle", "points": [[x1, y1], [x2, y2]]}

    def test_detect_export_and_source_level_split(self):
        for i in range(4):
            self.add(str(i), [self.rectangle(10, 10, 20, 20)])
        counts = export_labelme(self.source, self.output, "detect", ["item"], tile_size=60, overlap=0.2)
        self.assertGreater(counts["train"], 0)
        self.assertGreater(counts["val"], 0)
        train = {p.stem.split("_x")[0] for p in (self.output / "images" / "train").iterdir()}
        val = {p.stem.split("_x")[0] for p in (self.output / "images" / "val").iterdir()}
        self.assertFalse(train & val)
        labels = list((self.output / "labels").rglob("*.txt"))
        row = next(p.read_text().strip() for p in labels if p.read_text().strip())
        self.assertEqual(row, "0 0.250000 0.250000 0.166667 0.166667")
        config = json.loads((self.output / "dataset.yaml").read_text())
        self.assertEqual(config["names"], {"0": "item"})

    def test_pose_line_instances(self):
        lines = [
            {"label": "item", "shape_type": "line", "points": [[10, 20], [40, 30]]},
            {"label": "item", "shape_type": "line", "points": [[60, 70], [90, 80]]},
        ]
        self.add("a", lines)
        self.add("b", lines)
        export_labelme(self.source, self.output, "pose", ["item"], keypoints=2)
        config = json.loads((self.output / "dataset.yaml").read_text())
        self.assertEqual(config["kpt_shape"], [2, 3])
        rows = next((self.output / "labels" / "train").iterdir()).read_text().splitlines()
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0].split()[5:], ["0.100000", "0.200000", "2", "0.400000", "0.300000", "2"])

    def test_pose_box_padding_is_adjustable_and_clipped_to_the_image(self):
        point = {"label": "item", "shape_type": "point", "points": [[50, 4]]}
        self.add("a", [point], size=(200, 100))
        self.add("b", [point], size=(200, 100))
        boxes = {}
        for padding in (0.03, 0.1):
            output = self.root / f"out-{padding}"
            export_labelme(self.source, output, "pose", ["item"], box_padding=padding)
            row = next((output / "labels" / "train").iterdir()).read_text().split()
            boxes[padding] = [float(value) for value in row[1:5]]
            self.assertEqual(json.loads((output / "manifest.json").read_text())["box_padding"], padding)
        # 3% of 200 x 100 px: x 44-56, y 1-7.
        self.assertEqual(boxes[0.03], [0.25, 0.04, 0.06, 0.06])
        # 10%: x 30-70, y 0-14.
        self.assertEqual(boxes[0.1], [0.25, 0.07, 0.2, 0.14])
        # Without a margin a single point (or a level line) would have no area.
        for invalid in (0, 0.0, -0.01, 0.51, float("nan"), True, "3"):
            with self.assertRaisesRegex(ValueError, "box padding"):
                export_labelme(self.source, self.root / "invalid", "pose", ["item"], box_padding=invalid)
        self.assertFalse((self.root / "invalid").exists())

    def test_three_way_split_is_source_separated_and_excludes_project_files(self):
        for i in range(10):
            self.add(str(i), [self.rectangle(10, 10, 20, 20)])
        excluded = self.source / ".aikensa"
        excluded.mkdir()
        (excluded / "job.json").write_text("{}")
        destination = excluded / "run" / "dataset"
        self.assertEqual(label_summary(self.source, excluded), {"images": 10, "classes": ["item"], "labels": {"item": 10}, "unchecked": 0, "overlapping": 0})
        counts = export_labelme(self.source, destination, "detect", ["item"],
                                validation_fraction=.2, test_fraction=.2, excluded_dir=excluded)
        self.assertEqual([counts[key] for key in ("train", "val", "test")], [6, 2, 2])
        config = json.loads((destination / "dataset.yaml").read_text())
        self.assertEqual(config["test"], "images/test")
        groups = [{p.stem.split("_x")[0] for p in (destination / "images" / split).iterdir()}
                  for split in ("train", "val", "test")]
        self.assertFalse(groups[0] & groups[1] or groups[0] & groups[2] or groups[1] & groups[2])
        manifest = json.loads((destination / "manifest.json").read_text())
        self.assertEqual(len(manifest["test_sources"]), 2)

    def test_split_rejects_too_few_images_and_invalid_ratios(self):
        for name in ("a", "b"):
            self.add(name, [self.rectangle(10, 10, 20, 20)])
        with self.assertRaisesRegex(ValueError, "three"):
            export_labelme(self.source, self.output, "detect", ["item"], test_fraction=.1)
        with self.assertRaisesRegex(ValueError, "fractions"):
            export_labelme(self.source, self.output, "detect", ["item"],
                           validation_fraction=.5, test_fraction=.5)
        self.assertFalse(self.output.exists())

    def test_rejects_lost_partial_objects_without_writing(self):
        self.add("a", [self.rectangle(25, 25, 75, 75)])
        self.add("b", [self.rectangle(25, 25, 75, 75)])
        with self.assertRaisesRegex(ValueError, "tiling loses annotations"):
            export_labelme(self.source, self.output, "detect", ["item"], tile_size=40)
        self.assertFalse(self.output.exists())

    def test_rejects_ungrouped_multi_point_pose(self):
        point = {"label": "item", "shape_type": "point", "points": [[20, 20]]}
        self.add("a", [point])
        self.add("b", [point])
        with self.assertRaisesRegex(ValueError, "group_id"):
            export_labelme(self.source, self.output, "pose", ["item"], keypoints=2)
        self.assertFalse(self.output.exists())

    def test_never_overwrites_existing_destination(self):
        self.output.mkdir()
        sentinel = self.output / "keep.txt"
        sentinel.write_text("keep")
        with self.assertRaisesRegex(ValueError, "already exists"):
            export_labelme(self.source, self.output, "detect", ["item"])
        self.assertEqual(sentinel.read_text(), "keep")


if __name__ == "__main__":
    unittest.main()
