import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from aikensa_trainer.projects import create_project, import_images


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


if __name__ == "__main__":
    unittest.main()
