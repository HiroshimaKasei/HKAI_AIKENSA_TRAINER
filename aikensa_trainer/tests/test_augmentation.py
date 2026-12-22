import builtins
import importlib.util
import json
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer import augmentation
from aikensa_trainer.training import start_training
from aikensa_trainer.worker import classification_trainer, effect_arguments, main as run_worker

HAS_ALBUMENTATIONS = importlib.util.find_spec("albumentations") is not None
BUILTIN = {"hue": 1.5, "saturation": 70, "brightness": 40, "rotation": 10, "translate": 10, "scale": 50,
           "horizontal": 50, "vertical": 0, "mosaic": 100, "mixup": 10}


class AugmentationSettingsTests(unittest.TestCase):
    def test_builtin_settings_map_to_ultralytics_arguments(self):
        result = augmentation.validate_builtin(BUILTIN)
        self.assertEqual(result, {"hsv_h": .015, "hsv_s": .7, "hsv_v": .4, "degrees": 10, "translate": .1,
                                  "scale": .5, "fliplr": .5, "flipud": 0, "mosaic": 1, "mixup": .1})
        for key, value in (("rotation", 181), ("translate", 95), ("hue", -1), ("mosaic", "50"), ("mixup", None)):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                augmentation.validate_builtin({**BUILTIN, key: value})
        with self.assertRaisesRegex(ValueError, "object"):
            augmentation.validate_builtin([])

    def test_effects_are_validated_and_zero_chance_dropped(self):
        effects = augmentation.validate_effects([
            {"name": "blur", "chance": 10, "strength": 40}, {"name": "jpeg", "chance": 0, "strength": 90},
            {"name": "grayscale", "chance": 5}])
        self.assertEqual(effects, [{"name": "blur", "chance": 10, "strength": 40},
                                   {"name": "grayscale", "chance": 5, "strength": 50}])
        self.assertEqual(augmentation.validate_effects(None), [])
        for bad, message in (([{"name": "warp", "chance": 5}], "Unknown"),
                             ([{"name": "blur", "chance": 5}, {"name": "blur", "chance": 6}], "twice"),
                             ([{"name": "blur", "chance": 101}], "chance"),
                             ([{"name": "blur", "chance": 5, "strength": 0}], "strength"),
                             ([{"name": "blur", "chance": True}], "chance"),
                             ({"name": "blur"}, "list")):
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, message):
                augmentation.validate_effects(bad)

    def test_missing_albumentations_is_reported_not_skipped(self):
        real_import = builtins.__import__

        def blocked(name, *args, **kwargs):
            if name == "albumentations":
                raise ImportError("no albumentations")
            return real_import(name, *args, **kwargs)

        with patch("builtins.__import__", blocked), self.assertRaisesRegex(RuntimeError, "albumentations"):
            augmentation.build_transforms([{"name": "blur", "chance": 10}])


@unittest.skipUnless(HAS_ALBUMENTATIONS, "albumentations is not installed")
class AlbumentationsTests(unittest.TestCase):
    def setUp(self):
        workers = patch("aikensa_trainer.training.training_workers", return_value=3)
        workers.start()
        self.addCleanup(workers.stop)
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def test_every_effect_keeps_image_size_at_any_strength(self):
        effects = [{"name": name, "chance": 100, "strength": 100} for name in augmentation.EFFECTS]
        augmentation.check_effects(effects)
        augmentation.check_effects([{**item, "strength": 1} for item in effects])
        transforms = augmentation.build_transforms([{"name": "blur", "chance": 25, "strength": 40}])
        self.assertEqual([type(t).__name__ for t in transforms], ["Blur"])
        self.assertAlmostEqual(transforms[0].p, .25)

    def test_preview_cycles_folder_images_and_reports_applied_effects(self):
        folder = self.root / "images"
        (folder / "nested").mkdir(parents=True)
        (folder / ".aikensa").mkdir()
        Image.new("RGB", (200, 100), "red").save(folder / "a.png")
        Image.new("RGB", (120, 90), "blue").save(folder / "nested" / "b.jpg")
        Image.new("RGB", (50, 50)).save(folder / ".aikensa" / "skip.png")
        (folder / "notes.txt").write_text("x")
        effects = [{"name": "gauss_noise", "chance": 100, "strength": 60}, {"name": "jpeg", "chance": 100}]
        result = augmentation.preview({"path": str(folder), "index": 3, "count": 4, "effects": effects, "seed": 1})
        self.assertEqual((result["total"], result["index"], Path(result["path"]).name), (2, 1, "b.jpg"))
        self.assertEqual((result["width"], result["height"]), (120, 90))
        self.assertEqual(len(result["variants"]), 4)
        self.assertTrue(all(v["applied"] == ["gauss_noise", "jpeg"] for v in result["variants"]))
        self.assertTrue(result["original"].startswith("data:image/jpeg;base64,"))
        single = augmentation.preview({"path": str(folder / "a.png"), "effects": [{"name": "blur", "chance": 1}],
                                       "count": 3, "seed": 2})
        self.assertEqual(single["total"], 1)
        self.assertTrue(all(v["applied"] in ([], ["blur"]) for v in single["variants"]))
        for data, message in (({"path": ""}, "Choose an image"), ({"path": str(self.root / "missing")}, "existing"),
                              ({"path": str(folder), "count": 13}, "count"), ({"path": str(folder), "index": -1}, "index")):
            with self.subTest(data=data), self.assertRaisesRegex(ValueError, message):
                augmentation.preview(data)
        empty = self.root / "empty"
        empty.mkdir()
        with self.assertRaisesRegex(ValueError, "No images"):
            augmentation.preview({"path": str(empty)})

    def test_detection_run_stores_settings_and_worker_passes_albumentations(self):
        for i in range(5):
            Image.new("RGB", (50, 50)).save(self.root / f"{i}.png")
            (self.root / f"{i}.json").write_text(json.dumps({"imageWidth": 50, "imageHeight": 50, "shapes": [
                {"label": "item", "shape_type": "rectangle", "points": [[5, 5], [20, 20]]}]}))
        data = {"project": str(self.root), "task": "detect", "model": "yolo.pt", "epochs": 1, "imgsz": 64,
                "batch": 1, "device": "cpu", "augmentation": BUILTIN, "augmentation_preset": "custom",
                "effects": [{"name": "motion_blur", "chance": 20, "strength": 30}, {"name": "clahe", "chance": 0}],
                "labeled": {"source": str(self.root), "classes": "item", "keypoints": 1, "train_percent": 60,
                            "val_percent": 20, "test_percent": 20, "tile_size": "", "overlap": .2}}
        with patch("aikensa_trainer.training.gpu_status", return_value={"available": False}), \
                patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.training.subprocess.Popen", return_value=Mock(pid=123)):
            result = start_training(data)
        run_dir = self.root / ".aikensa" / "runs" / result["id"]
        job = json.loads((run_dir / "job.json").read_text())
        self.assertEqual(job["effects"], [{"name": "motion_blur", "chance": 20, "strength": 30}])
        self.assertEqual((job["augmentation_preset"], job["augmentation"]["degrees"]), ("custom", 10))
        model = Mock(task="detect")
        with patch.dict(sys.modules, {"ultralytics": types.SimpleNamespace(YOLO=Mock(return_value=model))}), \
                patch.dict(os.environ):
            run_worker(run_dir)
        job = json.loads((run_dir / "job.json").read_text())
        self.assertEqual(job["status"], "completed", job.get("error"))
        kwargs = model.train.call_args.kwargs
        self.assertEqual((kwargs["mosaic"], kwargs["mixup"], kwargs["hsv_h"]), (1, .1, .015))
        self.assertEqual([type(t).__name__ for t in kwargs["augmentations"]], ["MotionBlur"])
        self.assertAlmostEqual(kwargs["augmentations"][0].p, .2)

    def test_invalid_requests_create_no_run(self):
        base = {"project": str(self.root), "task": "detect", "model": "yolo.pt", "epochs": 1, "imgsz": 64,
                "batch": 1, "device": "cpu"}
        for extra, message in (({"effects": [{"name": "warp", "chance": 5}]}, "Unknown"),
                               ({"augmentation": {**BUILTIN, "rotation": 400}}, "rotation"),
                               ({"augmentation_preset": "extreme"}, "preset")):
            with self.subTest(extra=extra), self.assertRaisesRegex(ValueError, message):
                start_training({**base, **extra})
        self.assertFalse((self.root / ".aikensa").exists())

    def test_empty_effect_list_disables_ultralytics_default_effects(self):
        self.assertEqual(effect_arguments("detect", []), {"augmentations": []})
        self.assertEqual(effect_arguments("classify", []), {})

    def test_classification_trainer_applies_effects_to_training_images_only(self):
        from torchvision import transforms as T
        from ultralytics.models.yolo.classify import ClassificationTrainer

        trainer_class = effect_arguments("classify", [{"name": "gauss_noise", "chance": 100, "strength": 80}])["trainer"]
        self.assertTrue(issubclass(trainer_class, ClassificationTrainer))
        trainer = object.__new__(trainer_class)
        dataset = lambda: types.SimpleNamespace(torch_transforms=T.Compose([T.PILToTensor()]))
        with patch.object(ClassificationTrainer, "build_dataset", side_effect=lambda *args: dataset()):
            train, val = trainer.build_dataset("x", "train"), trainer.build_dataset("x", "val")
        self.assertIsInstance(train.torch_transforms.transforms[0], augmentation.ImageEffects)
        self.assertEqual(len(val.torch_transforms.transforms), 1)
        image = Image.new("RGB", (32, 32), (128, 128, 128))
        output = train.torch_transforms(image)
        self.assertEqual(tuple(output.shape), (3, 32, 32))
        self.assertGreater(int(output.max()) - int(output.min()), 0)

    def test_whole_image_classification_keeps_both_ends_of_a_long_part(self):
        from torchvision import transforms as T
        from ultralytics.data.augment import classify_augmentations, classify_transforms
        from ultralytics.models.yolo.classify import ClassificationTrainer

        image = Image.new("RGB", (400, 40))
        image.paste((255, 0, 0), (0, 0, 30, 40))
        image.paste((0, 0, 255), (370, 0, 400, 40))
        steps = lambda path, mode, batch: types.SimpleNamespace(torch_transforms=(
            classify_augmentations(size=64, scale=(1.0, 1.0), hflip=0, hsv_h=0, hsv_s=0, hsv_v=0)
            if mode == "train" else classify_transforms(size=64)))

        def ends(whole_image, mode):
            trainer = object.__new__(classification_trainer(whole_image=whole_image))
            trainer.args = types.SimpleNamespace(imgsz=64)
            with patch.object(ClassificationTrainer, "build_dataset", side_effect=steps):
                output = trainer.build_dataset("x", mode).torch_transforms(image)
            self.assertEqual(tuple(output.shape), (3, 64, 64))
            return round(float(output[0, 32, 1]), 1), round(float(output[2, 32, 62]), 1)

        self.assertEqual(ends(True, "val"), (1.0, 1.0))
        self.assertEqual(ends(True, "train"), (1.0, 1.0))
        self.assertEqual(ends(False, "val"), (0.0, 0.0))  # Ultralytics' centered square misses both ends.


if __name__ == "__main__":
    unittest.main()
