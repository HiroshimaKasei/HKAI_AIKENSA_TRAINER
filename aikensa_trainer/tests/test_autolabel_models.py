import io
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

from aikensa_trainer import autolabel_models, settings


class ModelCacheTests(unittest.TestCase):
    def test_concurrent_selection_downloads_once_and_reuses_disk_cache(self):
        name = "sam2_t.pt"
        weights = b"test checkpoint"
        with tempfile.TemporaryDirectory() as temp:
            settings_path = Path(temp) / "settings.json"
            with (patch.object(settings, "SETTINGS_PATH", settings_path),
                  patch.dict(autolabel_models.PRETRAINED_MODELS, {name: len(weights)}),
                  patch.object(autolabel_models, "urlopen", return_value=io.BytesIO(weights)) as fetch,
                  ThreadPoolExecutor(max_workers=2) as pool):
                paths = list(pool.map(autolabel_models.prepare, [name, name]))
                self.assertEqual(paths, [Path(temp) / "models" / name] * 2)
                self.assertEqual(paths[0].read_bytes(), weights)
                fetch.assert_called_once_with(f"{autolabel_models.ULTRALYTICS_RELEASE}/{name}", timeout=60)
                fetch.reset_mock(side_effect=True)
                fetch.side_effect = AssertionError("Cached model should not use the network")
                self.assertEqual(autolabel_models.prepare(name), paths[0])
                fetch.assert_not_called()

    def test_incomplete_download_is_discarded_and_can_be_retried(self):
        name = "yoloe-26n-seg.pt"
        weights = b"test checkpoint"
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            with (patch.object(settings, "SETTINGS_PATH", root / "settings.json"),
                  patch.dict(autolabel_models.PRETRAINED_MODELS, {name: len(weights)}),
                  patch.object(autolabel_models, "urlopen",
                               side_effect=[io.BytesIO(weights[:4]), io.BytesIO(weights)])):
                with self.assertRaisesRegex(OSError, f"Could not download {name}"):
                    autolabel_models.prepare(name)
                self.assertFalse((root / "models" / name).exists())
                self.assertFalse((root / "models" / f"{name}.part").exists())
                self.assertEqual(autolabel_models.prepare(name).read_bytes(), weights)
