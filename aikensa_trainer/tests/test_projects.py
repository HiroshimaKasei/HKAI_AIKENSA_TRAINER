import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer import processes
from aikensa_trainer.dataset import export_labelme
from aikensa_trainer.labeling import open_image, save_image
from aikensa_trainer.projects import (create_project, create_tiled_workflow, create_workflow, delete_project,
                                      import_images, list_projects, list_workflows)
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
        with self.assertRaisesRegex(ValueError, "already exists"):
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

    def test_failed_tiling_leaves_no_workspace_or_partial_images(self):
        project = create_project(str(self.root), "project")["project"]
        (self.source / "broken.png").write_bytes(b"invalid image")
        with self.assertRaises(OSError):
            create_tiled_workflow(project, str(self.source), "tiles", "pose", 8, 10, 0)
        self.assertEqual(list_workflows(project), [])
        self.assertFalse(list((Path(project) / "workflows").iterdir()))


if __name__ == "__main__":
    unittest.main()
