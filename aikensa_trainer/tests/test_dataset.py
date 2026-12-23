import json
import re
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from aikensa_trainer.dataset import (annotation_paths, check_flips, export_labelme, label_summary, orientation,
                                     original_image, split_order)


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
        self.assertEqual(label_summary(self.source, excluded), {"images": 10, "classes": ["item"], "labels": {"item": 10}, "unchecked": 0, "overlapping": 0, "keypoints": {},
                                                                 "examples": {"item": ["0", "1", "2"]}})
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

    def objects(self, points, shape="line"):
        """One object per entry: a line, or single points with a common group."""
        if shape == "line":
            return [{"label": "item", "shape_type": "line", "points": item} for item in points]
        return [{"label": "item", "shape_type": "point", "points": [point], "group_id": group}
                for group, item in enumerate(points) for point in item]

    def flip_order(self, images, **options):
        for path in self.source.iterdir():
            path.unlink()
        for index, shapes in enumerate(images):
            self.add(str(index), shapes)
        output = self.root / f"flip-{len(list(self.root.iterdir()))}"
        counts = export_labelme(self.source, output, "pose", ["item"], keypoints=2, **options)
        config, manifest = (json.loads((output / name).read_text()) for name in ("dataset.yaml", "manifest.json"))
        self.assertEqual(config["flip_idx"], counts["flip_idx"])
        self.assertEqual(manifest["counts"], counts)
        return counts["flip_idx"], counts.get("lines_against", 0)

    def test_mirrored_images_keep_the_order_of_left_and_right_ends(self):
        level, upright = [[10, 50], [90, 52]], [[50, 10], [52, 90]]
        lines = lambda *items: [self.objects([item]) for item in items]
        # Grouped points are sorted from left to right, whichever end was clicked first.
        self.assertEqual(self.flip_order([self.objects([level[::-1]], "points")] * 4), ([1, 0], 0))
        self.assertEqual(self.flip_order(lines(*[level] * 4)), ([1, 0], 0))
        # The first point is the right end on every line: just as consistent, and just as wrong after a mirror.
        self.assertEqual(self.flip_order(lines(*[level[::-1]] * 4)), ([1, 0], 0))
        self.assertEqual(self.flip_order(lines(*[level] * 19, level[::-1])), ([1, 0], 1))
        # Lines from top to bottom stay so in a mirrored image.
        self.assertEqual(self.flip_order(lines(*[upright] * 4)), ([0, 1], 0))
        self.assertEqual(self.flip_order([self.objects([upright], "points")] * 4), ([0, 1], 0))
        # No clear direction: nothing is changed silently, but it is reported.
        self.assertEqual(self.flip_order(lines(*[level] * 3, level[::-1])), ([0, 1], 1))

    def test_ultralytics_puts_the_ends_back_in_place_after_a_mirror(self):
        try:
            import numpy as np
            from ultralytics.data.augment import RandomFlip
            from ultralytics.utils.instance import Instances
        except ImportError:
            self.skipTest("Ultralytics is not installed")
        order, _ = self.flip_order([self.objects([[[10, 50], [80, 52]]])] * 4)
        row = np.array(next((self.root).glob("flip-*/labels/train/*.txt")).read_text().split(), np.float32)
        labels = {"img": np.zeros((100, 100, 3), np.uint8), "cls": np.zeros((1, 1)), "instances": Instances(
            row[None, 1:5], np.zeros((1, 0, 2), np.float32), row[5:].reshape(1, 2, 3), bbox_format="xywh", normalized=True)}
        points = RandomFlip(p=1.0, direction="horizontal", flip_idx=order)(labels)["instances"].keypoints[0]
        self.assertAlmostEqual(float(points[0][0]), 0.2, places=3)  # still the left end first
        self.assertAlmostEqual(float(points[1][0]), 0.9, places=3)

    def test_the_keypoint_order_fits_the_flips_that_are_used(self):
        level, upright = self.objects([[[10, 50], [90, 52]]]), self.objects([[[50, 10], [52, 90]]])
        only_vertical = {"horizontal_flip": False, "vertical_flip": True}
        self.assertEqual(self.flip_order([level] * 4, **only_vertical), ([0, 1], 0))    # left stays left
        self.assertEqual(self.flip_order([upright] * 4, **only_vertical), ([1, 0], 0))  # the upper end is below now
        made = len(list(self.root.glob("flip-*")))
        for shapes in (level, upright):  # one table cannot serve both flips
            with self.assertRaisesRegex(ValueError, "vertical flip"):
                self.flip_order([shapes] * 4, vertical_flip=True)
        self.assertEqual(len(list(self.root.glob("flip-*"))), made)
        both_ways = self.objects([[[10, 50], [50, 52], [20, 54]]])
        for name in range(4):
            self.add(str(name), both_ways)
        counts = export_labelme(self.source, self.root / "zigzag", "pose", ["item"], keypoints=3, vertical_flip=True)
        self.assertEqual(counts["flip_idx"], [0, 1, 2])
        for name in range(4):
            self.add(str(name), [self.rectangle(10, 10, 20, 20)])
        self.assertNotIn("flip_idx", export_labelme(self.source, self.output, "detect", ["item"], vertical_flip=True))

    def test_flips_of_a_prepared_dataset_are_checked_too(self):
        level = self.objects([[[10, 50], [90, 52]]])
        self.flip_order([level] * 4)
        mirrored = next(self.root.glob("flip-*")) / "dataset.yaml"
        check_flips(mirrored, horizontal=True, vertical=False)
        check_flips(mirrored, horizontal=False, vertical=False)
        for horizontal in (True, False):
            with self.assertRaisesRegex(ValueError, "vertical flip"):
                check_flips(mirrored, horizontal, vertical=True)
        self.flip_order([level] * 4, horizontal_flip=False, vertical_flip=True)
        turned = next(path for path in self.root.glob("flip-*") if path != mirrored.parent) / "dataset.yaml"
        check_flips(turned, horizontal=False, vertical=True)
        with self.assertRaisesRegex(ValueError, "other flips"):
            check_flips(turned, horizontal=True, vertical=False)
        # A dataset from elsewhere names its own order: there it can mean left and right of a body.
        mirrored.with_name("manifest.json").unlink()
        check_flips(mirrored, horizontal=True, vertical=True)

    def test_label_summary_counts_the_points_of_each_object(self):
        point = {"label": "item", "shape_type": "point", "points": [[5, 5]]}
        self.add("a", self.objects([[[1, 1], [9, 9]], [[2, 2], [8, 8]]], "points") + self.objects([[[1, 1], [9, 9]]]))
        self.add("b", self.objects([[[1, 1], [9, 9]]], "points"))  # group 0 of another image is another object
        self.assertEqual(label_summary(self.source)["keypoints"], {2: 4})
        self.add("c", [point, point, {"label": "item"}, self.rectangle(1, 1, 5, 5)])
        summary = label_summary(self.source)
        self.assertEqual((summary["keypoints"], summary["labels"]), ({2: 4, 1: 2}, {"item": 11}))

    def test_wrong_point_count_names_both_numbers(self):
        for shape in ("line", "points"):
            for name in ("a", "b"):
                self.add(name, self.objects([[[10, 10], [50, 50], [90, 90]]], shape))
            with self.assertRaisesRegex(ValueError, "has 3 points, but keypoints per instance is 2"):
                export_labelme(self.source, self.output, "pose", ["item"], keypoints=2)

    def split(self, output, **options):
        counts = export_labelme(self.source, self.root / output, "detect", ["item", "HOLE", "CLIP"],
                                validation_fraction=.2, **options)
        manifest = json.loads((self.root / output / "manifest.json").read_text())
        return counts, {Path(name).stem for name in manifest["validation_sources"]}

    def test_images_keep_their_side_when_others_are_added(self):
        for i in range(40):
            self.add(f"IMG_{i:04d}", [self.rectangle(10, 10, 20, 20)], (30, 30))
        first, before = self.split("before")
        self.assertEqual((first["train"], first["val"], first["val_missing"]), (32, 8, ["HOLE", "CLIP"]))
        self.assertEqual(self.split("again")[1], before)
        for i in range(40, 45):
            self.add(f"IMG_{i:04d}", [self.rectangle(10, 10, 20, 20)], (30, 30))
        second, after = self.split("after")
        self.assertEqual((second["train"], second["val"]), (36, 9))
        # The number of validation images is exact, so an image at the border may move when others are added.
        self.assertLessEqual(len(before - after), 1)
        self.assertEqual({int(name[-4:]) >= 40 for name in after - before}, {True})  # none was trained on before

    def test_split_order_depends_on_the_file_name_only(self):
        names = [f"{n}.png" for n in range(30)]
        order = lambda folder, *seed: [re.split(r"[\\/]", path)[-1] for path in
                                       split_order([folder + name for name in names], *seed)]
        self.assertEqual(order("C:\\Bilder\\day1\\"), order("/home/me/"))
        self.assertNotEqual(order("/home/me/"), order("/home/me/", 43))
        self.assertNotEqual(order("/home/me/"), names)
        split_order(["broken_\udce3.png"])  # a file name that is not valid UTF-8 on Linux

    def test_images_with_the_same_name_in_other_folders_are_spread(self):
        for folder in ("serial_{:03d}/{}.png", "serial_{:03d}/camera/{}.png"):
            sources = [folder.format(n, side) for n in range(60) for side in ("left", "right")]
            first = split_order(sources)[:24]
            self.assertTrue(4 < sum("left" in name for name in first) < 20, first)
            more = [folder.format(n, side) for n in range(60, 70) for side in ("left", "right")]
            self.assertLessEqual(len(set(first) - set(split_order(more + sources)[:28])), 4)
        # Only the images that share a name need their folder: the others stay where they were.
        plain = [f"images/{n}.png" for n in range(20)]
        self.assertEqual([name for name in split_order([*plain, "other/3.png"]) if name in plain and "/3." not in name],
                         [name for name in split_order(plain) if "/3." not in name])

    def test_tiles_of_an_imported_task_folder_keep_their_original(self):
        (self.root / ".aikensa").mkdir()
        (self.root / ".aikensa" / "image-tiles.json").write_text(json.dumps(
            {"tiles": {"images/a_1.png": {"original": "C:/photos/a.png"}, "b_1.png": {"original": "C:/photos/b.png"}}}))
        nested = self.root.resolve() / "images" / "images"
        self.assertEqual(original_image(nested / "a_1.png", {}), Path("C:/photos/a.png"))
        self.assertEqual(original_image(nested.parent / "b_1.png", {}), Path("C:/photos/b.png"))
        self.assertEqual(original_image(nested / "c.png", {}), nested / "c.png")

    def test_every_class_reaches_validation_without_leaving_training(self):
        order = [Path(name).stem for name in split_order([f"IMG_{i:04d}.png" for i in range(20)])]
        shape = lambda label: {**self.rectangle(10, 10, 20, 20), "label": label}
        labels = {name: ["item"] for name in order}
        labels[order[-1]].append("HOLE")   # the first image that would be moved for HOLE...
        labels[order[-3]].append("HOLE")
        labels[order[-2]].append("CLIP")   # ... and the only one with CLIP, which has to stay in training
        for name, found in labels.items():
            self.add(name, [shape(label) for label in found], (30, 30))
        counts, validation = self.split("rare")
        self.assertEqual((counts["train"], counts["val"], counts["val_missing"]), (15, 5, ["CLIP"]))
        self.assertEqual(validation, {*order[:4], order[-3]})
        # The only HOLE outside validation also carries the only CLIP: moving it would trade one gap for another.
        labels[order[-1]], labels[order[-3]] = ["item"], ["item", "HOLE", "CLIP"]
        labels[order[-2]] = ["item", "HOLE"]
        for name in order[-3:]:
            self.add(name, [shape(label) for label in labels[name]], (30, 30))
        counts, validation = self.split("shared")
        self.assertEqual((validation, counts["val_missing"]), ({*order[:4], order[-2]}, ["CLIP"]))
        # A class that lies only in validation gives one image back to training.
        for name in order:
            self.add(name, [shape("item"), *([shape("HOLE")] if name in order[:2] else [])], (30, 30))
        counts, validation = self.split("back")
        self.assertEqual((validation, counts["val_missing"]), ({order[0], *order[2:4]}, ["CLIP"]))

    def test_whole_png_images_are_copied_and_damaged_ones_are_named(self):
        for i in range(4):
            self.add(str(i), [self.rectangle(10, 10, 20, 20)])
        Image.new("L", (100, 100), 7).save(self.source / "1.png")
        Image.new("RGBA", (100, 100), (1, 2, 3, 4)).save(self.source / "2.png")
        export_labelme(self.source, self.output, "detect", ["item"])
        written = {path.name.split("_")[1]: path for path in (self.output / "images").rglob("*.png")}
        for i in range(4):
            same = written[f"{i:06d}"].read_bytes() == (self.source / f"{i}.png").read_bytes()
            self.assertEqual(same, i != 2)  # transparency is still removed
        with Image.open(written["000002"]) as image:
            self.assertEqual(image.mode, "RGB")
        data = (self.source / "3.png").read_bytes()
        (self.source / "3.png").write_bytes(data[:-30])
        with self.assertRaisesRegex(ValueError, r"3\.png: the image file is damaged"):
            export_labelme(self.source, self.root / "damaged", "detect", ["item"])

    def test_orientation_is_read_without_decoding_a_png(self):
        exif = Image.Exif()
        exif[274] = 6
        plain, turned = self.source / "plain.png", self.source / "turned.png"
        Image.new("RGB", (30, 20)).save(plain)
        Image.new("RGB", (30, 20)).save(turned, exif=exif)
        data = turned.read_bytes()
        start = data.index(b"eXIf") - 4
        end = start + 12 + int.from_bytes(data[start:start + 4], "big")
        behind = self.source / "behind.png"  # the same record after the pixels, where a PNG may hold it too
        behind.write_bytes(data[:start] + data[end:-12] + data[start:end] + data[-12:])
        for path, expected in ((plain, 1), (turned, 6), (behind, 6)):
            with Image.open(path) as image:
                self.assertEqual(orientation(image), expected)
                if path == plain:
                    self.assertIsNotNone(image.fp)  # Pillow closes the file once the pixels are decoded
                image.load()

    def test_label_files_and_images_are_found_by_exact_name(self):
        (self.source / "sub").mkdir()
        excluded = self.source / "sub" / ".aikensa"
        excluded.mkdir()
        for name in ("b", "sub/a", "sub/.aikensa/job"):
            self.add(name, [self.rectangle(10, 10, 20, 20)])
        self.assertEqual(annotation_paths(self.source, excluded), [self.source / "b.json", self.source / "sub" / "a.json"])
        self.assertEqual(annotation_paths(excluded, excluded), [])
        self.assertEqual(export_labelme(self.source, self.output, "detect", ["item"], excluded_dir=excluded)["val"], 1)
        Image.new("RGB", (100, 100)).save(self.source / "b.jpg")
        with self.assertRaisesRegex(ValueError, "exactly one matching image, found 2"):
            export_labelme(self.source, self.root / "double", "detect", ["item"])


if __name__ == "__main__":
    unittest.main()
