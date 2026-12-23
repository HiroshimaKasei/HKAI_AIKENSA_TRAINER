import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer import processes
from aikensa_trainer.dataset import export_labelme, original_image
from aikensa_trainer.labeling import open_image, save_image
from aikensa_trainer.projects import (create_project, create_tiled_workflow, create_workflow, delete_project,
                                      import_images, list_projects, list_workflows, source_image_size)
from aikensa_trainer.training import start_training


class ProjectTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.source = self.root / "source"
        (self.source / "nested").mkdir(parents=True)
        Image.new("RGB", (20, 20)).save(self.source / "one.png")
        Image.new("RGB", (20, 20)).save(self.source / "nested" / "two.jpg")
        (self.source / "one.json").write_text('{"not": "imported"}')

    def tearDown(self):
        self.temp.cleanup()

    def test_create_and_import_preserves_structure_and_sources(self):
        result = create_project(str(self.root), "Project 1")
        project = Path(result["project"])
        self.assertEqual(json.loads((project / ".aikensa" / "project.json").read_text())["name"], "Project 1")
        imported = import_images(str(project), str(self.source))
        self.assertEqual(imported["count"], 2)
        self.assertEqual((project / "images" / "one.png").read_bytes(), (self.source / "one.png").read_bytes())
        self.assertTrue((project / "images" / "nested" / "two.jpg").exists())
        self.assertFalse((project / "images" / "one.json").exists())
        with self.assertRaisesRegex(ValueError, "already been added"):
            import_images(str(project), str(self.source))
        self.assertTrue((self.source / "one.png").exists())

    def test_project_explorer_lists_only_projects_in_parent(self):
        project = create_project(str(self.root), "Project 1")["project"]
        legacy = self.root / "Existing"
        (legacy / ".aikensa" / "runs").mkdir(parents=True)
        (self.root / "unrelated").mkdir()
        nested = self.root / "unrelated" / "nested" / ".aikensa"
        nested.mkdir(parents=True)
        entries = list_projects(str(self.root))
        self.assertEqual([entry["name"] for entry in entries], ["Existing", "Project 1"])
        self.assertEqual(entries[1]["path"], project)
        self.assertEqual([entry["deletable"] for entry in entries], [False, True])
        with self.assertRaisesRegex(ValueError, "parent"):
            list_projects(str(self.root / "missing"))

    def test_delete_rejects_unregistered_paths_workflows_and_running_jobs(self):
        project = Path(create_project(str(self.root), "Project 1")["project"])
        workflow = Path(create_workflow(str(project), "pose", "pose")["path"])
        for path in (self.source, workflow, project.relative_to(self.root)):
            with self.subTest(path=path), self.assertRaises(ValueError):
                delete_project(str(path))
        job = workflow / ".aikensa" / "runs" / "example" / "job.json"
        with patch.object(processes, "_workers", {Mock(**{"poll.return_value": None}): job}):
            with self.assertRaisesRegex(ValueError, "job is still running"):
                delete_project(str(project))
        self.assertTrue(project.is_dir())
        self.assertTrue(workflow.is_dir())

    def test_delete_does_not_follow_project_or_child_links(self):
        project = Path(create_project(str(self.root), "Project 1")["project"])
        project_alias = self.root / "Project alias"
        source_link = project / "linked source"
        for link, target in ((project_alias, project), (source_link, self.source)):
            if os.name == "nt":
                subprocess.run(["cmd.exe", "/d", "/c", "mklink", "/J", str(link), str(target)],
                               check=True, capture_output=True)
            else:
                link.symlink_to(target, target_is_directory=True)
        with self.assertRaises(ValueError):
            delete_project(str(project_alias))
        self.assertTrue((project / ".aikensa" / "project.json").is_file())
        delete_project(str(project))
        self.assertFalse(project.exists())
        self.assertTrue((self.source / "one.png").is_file())

    def test_interrupted_delete_keeps_project_available_for_retry(self):
        project = create_project(str(self.root), "Project 1")["project"]
        with patch("aikensa_trainer.projects.shutil.rmtree", side_effect=PermissionError("locked file")):
            with self.assertRaisesRegex(OSError, "Could not finish deleting"):
                delete_project(project)
        self.assertTrue(list_projects(str(self.root))[0]["deletable"])
        delete_project(project)
        self.assertFalse(Path(project).exists())

    def test_rejects_unsafe_names_and_overlapping_source(self):
        for name in ("..", "CON", "a\\b", "bad.", " leading"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                create_project(str(self.root), name)
        project = Path(create_project(str(self.root), "new")["project"])
        with self.assertRaisesRegex(ValueError, "overlap"):
            import_images(str(project), str(self.root))

    def test_rejects_ambiguous_names_without_copying(self):
        Image.new("RGB", (20, 20)).save(self.source / "one.jpg")
        project = Path(create_project(str(self.root), "new")["project"])
        with self.assertRaisesRegex(ValueError, "conflicting"):
            import_images(str(project), str(self.source))
        self.assertFalse(any((project / "images").iterdir()))

    def test_workflows_keep_images_labels_and_training_tasks_separate(self):
        project = create_project(str(self.root), "project")["project"]
        detection = create_workflow(project, "detector", "detect")
        pose = create_workflow(project, "keypoints", "pose")
        classification = create_workflow(project, "classify", "classify")
        self.assertEqual([w["task"] for w in list_workflows(project)], ["classify", "detect", "pose"])
        for workflow in (detection, pose):
            import_images(workflow["path"], str(self.source))
        det_image = Path(detection["images"]) / "one.png"
        pose_image = Path(pose["images"]) / "one.png"
        det_shape = {"label": "part", "shape_type": "rectangle", "points": [[1, 1], [10, 10]]}
        pose_shape = {"label": "part", "shape_type": "point", "points": [[5, 5]]}
        save_image(str(det_image), [det_shape], None)
        save_image(str(pose_image), [pose_shape], None)
        self.assertEqual(open_image(str(det_image))["shapes"], [det_shape])
        self.assertEqual(open_image(str(pose_image))["shapes"], [pose_shape])
        self.assertEqual((self.source / "one.json").read_text(), '{"not": "imported"}')
        with self.assertRaisesRegex(ValueError, "configured for pose"):
            start_training({"project": pose["path"], "task": "detect"})
        with self.assertRaisesRegex(ValueError, "configured for classify"):
            start_training({"project": classification["path"], "task": "pose"})
        self.assertEqual(list_workflows(project)[2]["path"], pose["path"])

    def test_workflow_validation_and_legacy_workspace(self):
        project = create_project(str(self.root), "project")["project"]
        self.assertEqual(list_workflows(project), [])
        for name, task in (("../bad", "detect"), ("CON", "pose"), ("x", "segment")):
            with self.assertRaises(ValueError):
                create_workflow(project, name, task)
        workflow = create_workflow(project, "valid", "detect")
        with self.assertRaisesRegex(ValueError, "already exists"):
            create_workflow(project, "valid", "pose")
        with self.assertRaisesRegex(ValueError, "parent project"):
            create_workflow(workflow["path"], "nested", "pose")
        marker = Path(workflow["path"]) / ".aikensa" / "workflow.json"
        marker.write_text('{"name":"valid","task":"other"}', encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "metadata"):
            list_workflows(project)

    def test_workflows_reuse_shared_images_with_independent_labels(self):
        from aikensa_trainer import crops
        project = create_project(str(self.root), "project")["project"]
        import_images(project, str(self.source))
        source = str(Path(project) / "images")
        detection = create_workflow(project, "detector", "detect", source)
        pose = create_workflow(project, "endpoints", "pose", source)
        classifier = create_workflow(project, "whole images", "classify", source)
        for workspace in (detection, pose, classifier):
            self.assertEqual(workspace["image_count"], 2)
        for workspace in (detection, pose):
            self.assertTrue((Path(workspace["images"]) / "nested" / "two.jpg").is_file())
            self.assertFalse(list(Path(workspace["images"]).rglob("*.json")))
        shape = {"label": "part", "shape_type": "rectangle", "points": [[1, 1], [10, 10]]}
        save_image(str(Path(detection["images"]) / "one.png"), [shape], None)
        self.assertFalse((Path(pose["images"]) / "one.json").exists())
        self.assertFalse((Path(source) / "one.json").exists())
        batches = crops.list_batches(classifier["path"])
        self.assertEqual(len(batches), 1)
        self.assertEqual(batches[0]["status"], "completed")
        self.assertEqual(len(batches[0]["items"]), 2)
        for item in batches[0]["items"]:
            self.assertIsNone(item["label"])
            self.assertTrue(Path(item["source"]).is_file())
            self.assertTrue((crops.batch_path(classifier["path"], batches[0]["id"]) / item["file"]).is_file())

    def test_failed_shared_import_leaves_no_workspace(self):
        project = create_project(str(self.root), "project")["project"]
        for task in ("detect", "pose", "classify"):
            with self.subTest(task=task), self.assertRaises(ValueError):
                create_workflow(project, task, task, str(self.root / "missing"))
        (self.source / "broken.png").write_bytes(b"invalid image")
        with self.assertRaises(OSError):
            create_workflow(project, "broken", "classify", str(self.source))
        self.assertEqual(list_workflows(project), [])
        self.assertFalse(list((Path(project) / "workflows").iterdir()))

    def test_tiled_workspace_preserves_sources_and_groups_labeled_tiles(self):
        project = create_project(str(self.root), "project")["project"]
        small = self.source / "nested" / "two.jpg"
        Image.new("RGB", (6, 7), (255, 255, 255)).save(small)
        before = small.read_bytes()
        result = create_tiled_workflow(project, str(self.source), "tiles", "detect", 8, 10, 25)
        self.assertEqual((result["source_count"], result["tile_count"]), (2, 10))
        self.assertEqual(list_workflows(project)[0]["path"], result["path"])
        images = Path(result["images"])
        manifest = json.loads((images.parent / ".aikensa" / "image-tiles.json").read_text(encoding="utf-8"))
        first_source, second_source = [], []
        for name, entry in manifest["tiles"].items():
            with Image.open(images / name) as tile:
                self.assertEqual(tile.size, (8, 10))
                if entry["source"] == "one.png":
                    self.assertIn(entry["bounds"][0], (0, 6, 12))
                    self.assertIn(entry["bounds"][1], (0, 7, 10))
                    first_source.append(images / name)
                else:
                    self.assertEqual(entry["source"], "nested/two.jpg")
                    self.assertEqual(tile.getpixel((7, 9)), (0, 0, 0))
                    self.assertEqual(tile.getpixel((0, 0)), (255, 255, 255))
                    second_source.append(images / name)
        self.assertEqual(small.read_bytes(), before)
        self.assertEqual((self.source / "one.json").read_text(), '{"not": "imported"}')
        self.assertFalse(list(images.glob("*.json")))
        single = create_tiled_workflow(project, str(small), "single", "pose", 8, 10, 0)
        self.assertEqual((single["source_count"], single["tile_count"]), (1, 1))

        shape = {"label": "part", "shape_type": "rectangle", "points": [[1, 1], [3, 3]]}
        for image in first_source:
            save_image(str(image), [shape], None)
        dataset = self.root / "export"
        with self.assertRaisesRegex(ValueError, "two labeled source images"):
            export_labelme(images, dataset, "detect", ["part"])
        for image in second_source:
            save_image(str(image), [shape], None)
        counts = export_labelme(images, dataset, "detect", ["part"])
        self.assertEqual({counts["train"], counts["val"]}, {1, 9})
        groups = {entry["original"] for entry in manifest["tiles"].values()}
        result = create_tiled_workflow(project, str(images), "smaller", "detect", 8, 10, 0)
        manifest = json.loads((Path(result["path"]) / ".aikensa" / "image-tiles.json").read_text(encoding="utf-8"))
        self.assertEqual({entry["original"] for entry in manifest["tiles"].values()}, groups)

    def test_tile_size_follows_the_largest_upright_image(self):
        wide = self.source / "nested" / "wide.png"
        Image.new("RGB", (60, 12)).save(wide)
        rotated = Image.new("RGB", (16, 30))
        exif = rotated.getexif()
        exif[0x0112] = 6  # Stored 16x30, shown 30x16 after EXIF rotation.
        rotated.save(self.source / "rotated.jpg", exif=exif)
        (self.source / "broken.png").write_bytes(b"invalid image")
        self.assertEqual(source_image_size(str(self.source)), {"count": 4, "width": 60, "height": 20})
        self.assertEqual(source_image_size(str(wide)), {"count": 1, "width": 60, "height": 12})
        empty = self.root / "empty"
        empty.mkdir()
        self.assertEqual(source_image_size(str(empty)), {"count": 0, "width": 0, "height": 0})
        with self.assertRaises(ValueError):
            source_image_size(str(self.root / "missing"))

        project = create_project(str(self.root), "project")["project"]
        result = import_images(project, str(wide.parent), {"width": 1024, "height": 1024, "overlap_percent": 20})
        self.assertEqual((result["tile_width"], result["tile_height"]), (60, 20))
        self.assertEqual(result["tile_count"], 2)
        for image in Path(result["images"]).rglob("*.png"):
            with Image.open(image) as tile:
                self.assertEqual(tile.size, (60, 20))
        single = create_tiled_workflow(project, str(wide), "wide", "detect", 1024, 8, 0)
        self.assertEqual((single["width"], single["height"], single["tile_count"]), (60, 8, 2))
        manifest = json.loads((Path(single["path"]) / ".aikensa" / "image-tiles.json").read_text(encoding="utf-8"))
        self.assertEqual((manifest["width"], manifest["height"]), (60, 8))

    def test_failed_tiling_leaves_no_workspace_or_partial_images(self):
        project = create_project(str(self.root), "project")["project"]
        (self.source / "broken.png").write_bytes(b"invalid image")
        with self.assertRaises(OSError):
            create_tiled_workflow(project, str(self.source), "tiles", "pose", 8, 10, 0)
        self.assertEqual(list_workflows(project), [])
        self.assertFalse(list((Path(project) / "workflows").iterdir()))

    def test_import_tiling_stays_in_project_and_preserves_ancestry_in_tasks(self):
        from aikensa_trainer import crops
        project = create_project(str(self.root), "project")["project"]
        before = (self.source / "one.png").read_bytes()
        result = import_images(project, str(self.source), {"width": 10, "height": 10, "overlap_percent": 0})
        self.assertEqual((result["count"], result["tile_count"], result["source_count"]), (8, 8, 2))
        self.assertEqual(list_workflows(project), [])
        self.assertEqual((self.source / "one.png").read_bytes(), before)
        images = Path(result["images"])
        expected = {self.source / "one.png", self.source / "nested" / "two.jpg"}
        for image in images.iterdir():
            with Image.open(image) as tile:
                self.assertEqual(tile.size, (10, 10))
        self.assertEqual({original_image(p, {}) for p in images.iterdir()}, expected)
        copied = create_workflow(project, "detector", "detect", str(images))
        self.assertEqual({original_image(p, {}) for p in Path(copied["images"]).iterdir()}, expected)
        classifier = create_workflow(project, "classifier", "classify", str(images))
        items = crops.list_batches(classifier["path"])[0]["items"]
        self.assertEqual({Path(item["source"]) for item in items}, expected)
        shape = {"label": "part", "shape_type": "rectangle", "points": [[1, 1], [3, 3]]}
        for image in Path(copied["images"]).iterdir():
            save_image(str(image), [shape], None)
        counts = export_labelme(copied["images"], self.root / "split", "detect", ["part"])
        self.assertEqual((counts["train"], counts["val"]), (4, 4))

    def many(self, count):
        source = self.root / "many"
        source.mkdir()
        for index in range(count):
            Image.new("RGB", (40, 10), (index, 0, 0)).save(source / f"img_{index:03d}.png")
        return source

    def test_a_share_of_the_images_is_imported_and_the_next_import_continues(self):
        source = self.many(30)
        ends = {"mode": "ends", "left": [0, 10], "right": [30, 40]}
        for name, tiling, files in (("full", None, 1), ("grid", {"width": 20, "height": 10, "overlap_percent": 0}, 2), ("ends", ends, 2)):
            project = create_project(str(self.root), name)["project"]
            images = Path(project) / "images"
            first = import_images(project, str(source), tiling, 10)
            self.assertEqual(first["count"], 3 * files)  # 10% of 30 images
            stems = {path.name[:7] for path in images.iterdir()}
            self.assertEqual(len(stems), 3)
            import_images(project, str(source), tiling, 10)
            self.assertEqual(len({path.name[:7] for path in images.iterdir()}), 6)
            self.assertEqual(import_images(project, str(source), tiling)["count"], 24 * files)  # the rest
            self.assertEqual(len(list(images.iterdir())), 30 * files)
            with self.assertRaisesRegex(ValueError, "already been added"):
                import_images(project, str(source), tiling, 10)
        # Tiles do not stand in the way of end crops of the same images.
        self.assertEqual(import_images(str(self.root / "grid"), str(source), ends)["count"], 60)

    def test_share_is_validated_and_a_different_picture_with_the_same_name_is_refused(self):
        source = self.many(3)
        project = create_project(str(self.root), "checked")["project"]
        for percent in (0, -1, 101, True, "10", None, float("nan")):
            with self.assertRaisesRegex(ValueError, "at most 100%"):
                import_images(project, str(source), None, percent)
        self.assertEqual(import_images(project, str(source), None, 1)["count"], 1)  # never nothing
        import_images(project, str(source))
        Image.new("RGB", (40, 10), (0, 255, 0)).save(source / "img_001.png")
        with self.assertRaisesRegex(ValueError, "already exists"):
            import_images(project, str(source))

    def test_import_reports_processed_images_only_while_it_runs(self):
        from unittest.mock import patch
        from aikensa_trainer import import_progress
        project = create_project(str(self.root), "progress")["project"]
        idle = {"stage": None, "done": 0, "total": 0}
        self.assertEqual(import_progress.read(project), idle)
        seen, original = [], import_progress.report

        def report(*args):
            original(*args)
            seen.append(import_progress.read(project))

        with patch.object(import_progress, "report", report), import_progress.track(project):
            self.assertEqual(import_progress.read(project)["stage"], "reading")
            import_images(project, str(self.source), {"width": 10, "height": 10, "overlap_percent": 0})
        self.assertEqual([(s["done"], s["total"]) for s in seen if s["stage"] == "cutting"], [(0, 2), (1, 2)])
        self.assertEqual([(s["done"], s["total"]) for s in seen if s["stage"] == "copying"], [(i, 8) for i in range(8)])
        self.assertEqual(import_progress.read(project), idle)
        with self.assertRaises(ValueError), import_progress.track(project):
            import_images(project, str(self.root / "missing"))
        self.assertEqual(import_progress.read(project), idle)

    def test_import_tiling_validation_and_failure_preserve_existing_images(self):
        project = create_project(str(self.root), "project")["project"]
        import_images(project, str(self.source))
        images = Path(project) / "images"
        before = {str(p.relative_to(images)): p.read_bytes() for p in images.rglob("*") if p.is_file()}
        for options in ({}, {"width": 0, "height": 10, "overlap_percent": 0},
                        {"width": 10, "height": 10, "overlap_percent": 100}):
            with self.assertRaises(ValueError):
                import_images(project, str(self.source), options)
        (self.source / "broken.png").write_bytes(b"invalid image")
        with self.assertRaises(OSError):
            import_images(project, str(self.source), {"width": 10, "height": 10, "overlap_percent": 0})
        after = {str(p.relative_to(images)): p.read_bytes() for p in images.rglob("*") if p.is_file()}
        self.assertEqual(before, after)
        self.assertFalse((Path(project) / ".aikensa" / "image-tiles.json").exists())

    def test_end_crop_import_keeps_each_side_range_and_groups_by_original(self):
        ends = self.root / "ends"
        ends.mkdir()
        # Column x is painted with value x so each crop's first and last columns show its range.
        gradient = Image.new("L", (40, 6))
        gradient.putdata([x for _ in range(6) for x in range(40)])
        for name in ("part_LEFT_1.png", "part_right_1.png", "whole.png"):
            gradient.convert("RGB").save(ends / name)
        before = (ends / "whole.png").read_bytes()
        project = create_project(str(self.root), "project")["project"]
        tiling = {"mode": "ends", "left": [0, 16], "right": [30, 40]}
        result = import_images(project, str(ends), tiling)
        self.assertEqual((result["count"], result["tile_count"], result["source_count"]), (4, 4, 3))
        self.assertEqual((ends / "whole.png").read_bytes(), before)
        images = Path(result["images"])
        crops = {}
        for image in images.iterdir():
            with Image.open(image) as crop:
                crops[image.name] = (crop.size, crop.getpixel((0, 0))[0], crop.getpixel((crop.width - 1, 5))[0])
        self.assertEqual(sorted(crops.values()), sorted([
            ((16, 6), 0, 15), ((10, 6), 30, 39), ((16, 6), 0, 15), ((10, 6), 30, 39)]))
        whole = [name for name in crops if name.startswith("whole_")]
        self.assertEqual(sorted(name.split("_")[2] for name in whole), ["left", "right"])
        self.assertEqual({original_image(images / name, {}) for name in whole}, {ends / "whole.png"})
        self.assertEqual(len({original_image(p, {}) for p in images.iterdir()}), 3)
        manifest = json.loads((Path(project) / ".aikensa" / "image-tiles.json").read_text(encoding="utf-8"))
        self.assertEqual(len(manifest["tiles"]), 4)

    def test_end_crop_validation_leaves_images_unchanged(self):
        ends = self.root / "ends"
        ends.mkdir()
        Image.new("RGB", (40, 6)).save(ends / "a_left.png")
        project = create_project(str(self.root), "project")["project"]
        for left, right in (([0, 0], [30, 40]), ([5, 3], [30, 40]), ([-1, 4], [30, 40]),
                            ([0, 16.5], [30, 40]), ([0, True], [30, 40]), ([0, 41], [30, 40])):
            with self.assertRaises(ValueError):
                import_images(project, str(ends), {"mode": "ends", "left": left, "right": right})
        # A right image is checked only against the right range.
        Image.new("RGB", (40, 6)).save(ends / "b_right.png")
        with self.assertRaisesRegex(ValueError, "outside the image width"):
            import_images(project, str(ends), {"mode": "ends", "left": [0, 16], "right": [30, 41]})
        Image.new("RGB", (40, 6)).save(ends / "left_and_right.png")
        with self.assertRaisesRegex(ValueError, "both left and right"):
            import_images(project, str(ends), {"mode": "ends", "left": [0, 16], "right": [30, 40]})
        with self.assertRaises(ValueError):
            import_images(project, str(ends), {"mode": "grid", "left": [0, 16], "right": [30, 40]})
        self.assertFalse(list((Path(project) / "images").iterdir()))
        self.assertFalse((Path(project) / ".aikensa" / "image-tiles.json").exists())

    def test_classification_tiled_import_publishes_reviewable_tiles_with_original_sources(self):
        from aikensa_trainer import classification, crops
        project = create_project(str(self.root), "project")["project"]
        result = classification.import_images(project, str(self.source), {"width": 10, "height": 10, "overlap_percent": 0})
        self.assertEqual((result["count"], result["tile_count"], result["source_count"]), (8, 8, 2))
        batch = crops.list_batches(project)[0]
        self.assertEqual(batch["status"], "completed")
        self.assertEqual({Path(item["source"]) for item in batch["items"]},
                         {self.source / "one.png", self.source / "nested" / "two.jpg"})
        for item in batch["items"]:
            self.assertIsNone(item["label"])
            with Image.open(crops.batch_path(project, result["id"]) / item["file"]) as tile:
                self.assertEqual(tile.size, (10, 10))
        self.assertEqual(list_workflows(project), [])

    def test_a_folder_the_user_may_not_open_does_not_hide_the_projects(self):
        create_project(str(self.root), "Project 1")
        (self.root / "lost+found").mkdir()
        # Linux answers "Permission denied" for anything inside such a folder; os.path.isdir takes it as no.
        real = Path.is_dir

        def is_dir(path):
            if path.parent.name == "lost+found":
                raise PermissionError(13, "Permission denied", str(path))
            return real(path)

        with patch.object(Path, "is_dir", is_dir):
            self.assertEqual([item["name"] for item in list_projects(str(self.root))], ["Project 1"])

    def test_renamed_and_copied_task_folders_are_listed_by_folder_name(self):
        project = create_project(str(self.root), "project")["project"]
        import_images(create_workflow(project, "Detecton", "detect")["path"], str(self.source))
        folder = Path(project) / "workflows"
        (folder / "Detecton").rename(folder / "Detection")
        shutil.copytree(folder / "Detection", folder / "Detection - Copy")
        tasks = list_workflows(project)
        self.assertEqual([(task["name"], task["task"]) for task in tasks], [("Detection", "detect"), ("Detection - Copy", "detect")])
        self.assertTrue((Path(tasks[1]["path"]) / "images" / "one.png").is_file())
        with self.assertRaisesRegex(ValueError, "A task with this name already exists"):
            create_workflow(project, "detection", "pose")

    def test_messages_name_what_was_created(self):
        project = create_project(str(self.root), "project")["project"]
        for create, kind in ((lambda name: create_project(str(self.root), name), "project"),
                             (lambda name: create_workflow(project, name, "detect"), "task")):
            with self.assertRaisesRegex(ValueError, f"valid folder name for the {kind} "):
                create("CLIP/HOLE")
        create_workflow(project, "HOLE", "detect")
        with self.assertRaisesRegex(ValueError, "^A task with this name already exists"):
            create_workflow(project, "hole", "detect")
        with self.assertRaisesRegex(ValueError, "^A project with this name already exists"):
            create_project(str(self.root), "Project")

    def test_internal_folders_of_a_project_are_not_imported(self):
        project = create_project(str(self.root), "project")["project"]
        other = Path(create_project(str(self.root), "other")["project"])
        Image.new("RGB", (20, 20), (1, 1, 1)).save(other / "images" / "photo.png")
        for hidden in (other / ".aikensa" / "runs" / "one", other / "workflows" / "Clips" / ".aikensa" / "crops",
                       other / "workflows" / ".aikensa-tiles-x"):
            hidden.mkdir(parents=True)
            Image.new("RGB", (20, 20), (2, 2, 2)).save(hidden / "plot.png")
        self.assertEqual(import_images(project, str(other))["count"], 1)
        self.assertEqual([path.name for path in (Path(project) / "images").rglob("*.png")], ["photo.png"])

    def test_a_picture_is_added_once_also_from_another_folder(self):
        source = self.root / "photos"
        (source / "day1").mkdir(parents=True)
        for index in range(4):
            Image.new("RGB", (40, 10), (index, 0, 0)).save(source / ("day1" if index < 2 else ".") / f"img_{index}.png")
        # Two pictures that are the same in one folder are both taken: only what the task already has is left out.
        shutil.copyfile(source / "img_3.png", source / "img_4.png")
        for name, folders, counts in (("up", ("day1", "."), (2, 3)), ("down", (".", "day1"), (5, None))):
            project = create_project(str(self.root), name)["project"]
            for folder, count in zip(folders, counts):
                if count is None:
                    with self.assertRaisesRegex(ValueError, "already been added"):
                        import_images(project, str(source / folder))
                else:
                    self.assertEqual(import_images(project, str(source / folder))["count"], count)
            self.assertEqual(len(list((Path(project) / "images").rglob("*.png"))), 5)

    def test_tiles_that_look_alike_are_all_imported(self):
        source = self.root / "plain"
        source.mkdir()
        project = create_project(str(self.root), "project")["project"]
        for name in ("a", "b"):
            Image.new("RGB", (40, 10)).save(source / f"{name}.png")
            result = import_images(project, str(source), {"width": 20, "height": 10, "overlap_percent": 0})
            self.assertEqual((result["count"], result["source_count"]), (2, 1))

    def test_size_of_a_rotated_png(self):
        exif = Image.Exif()
        exif[0x0112] = 6
        Image.new("RGB", (16, 30)).save(self.source / "rotated.png", exif=exif)
        self.assertEqual(source_image_size(str(self.source)), {"count": 3, "width": 30, "height": 20})


if __name__ == "__main__":
    unittest.main()
