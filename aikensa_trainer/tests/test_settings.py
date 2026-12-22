import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from aikensa_trainer import settings


class SettingsTests(unittest.TestCase):
    def test_persists_merges_and_validates_preferences(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "config" / "settings.json"
            with patch.object(settings, "SETTINGS_PATH", path):
                self.assertEqual(settings.load_settings(), {})
                settings.save_settings({"project_parent": temp, "language": "ja"})
                settings.save_settings({"theme": "light"})
                saved = settings.load_settings()
                self.assertEqual(saved, {"project_parent": str(Path(temp).resolve()),
                                         "language": "ja", "theme": "light"})
                with self.assertRaisesRegex(ValueError, "existing folder"):
                    settings.save_settings({"project_parent": str(Path(temp) / "missing")})
                self.assertEqual(settings.load_settings(), saved)
                settings.save_settings({"project_parent": ""})
                self.assertEqual(settings.load_settings()["project_parent"], "")

    def test_data_loading_workers_have_a_default_and_limits(self):
        page = (Path(settings.__file__).with_name("index.html")).read_text(encoding="utf-8")
        self.assertIn(f'id="settingsWorkers" type="number" min="0" max="{settings.MAX_WORKERS}" step="1" '
                      f'value="{settings.DEFAULT_WORKERS}"', page)
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "settings.json"
            with patch.object(settings, "SETTINGS_PATH", path):
                self.assertEqual(settings.training_workers(), settings.DEFAULT_WORKERS)
                for value in ("0", "8", "16"):
                    settings.save_settings({"train_workers": value})
                    self.assertEqual(settings.training_workers(), int(value))
                for value in ("17", "-1", "2.5", "", "many", "\u0662"):
                    with self.assertRaisesRegex(ValueError, "from 0 to 16"):
                        settings.save_settings({"train_workers": value})
                self.assertEqual(settings.training_workers(), 16)
                path.write_text(json.dumps({"train_workers": "99"}))
                with self.assertRaisesRegex(ValueError, "Invalid settings file"):
                    settings.training_workers()

    def test_invalid_file_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "settings.json"
            path.write_text(json.dumps({"theme": "bad"}))
            with patch.object(settings, "SETTINGS_PATH", path):
                with self.assertRaisesRegex(ValueError, "Invalid settings file"):
                    settings.save_settings({"language": "en"})
                self.assertEqual(json.loads(path.read_text()), {"theme": "bad"})


if __name__ == "__main__":
    unittest.main()
