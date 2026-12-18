import json
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import numpy as np
from PIL import Image

from aikensa_trainer import autolabel, label_crops
from aikensa_trainer.autolabel_worker import main, refined_sam_box, sam_suggestions, shape, yolo_suggestions


class Tensor:
    def __init__(self, value):
        self.value = value

    def cpu(self):
        return self

    def numpy(self):
        return self.value

    def tolist(self):
        return self.value


class Masks:
    def __init__(self, value, polygons):
        self.data = Tensor(value)
        self.xy = polygons

    def __len__(self):
        return len(self.xy)


class AutoLabelTests(unittest.TestCase):
    def test_current_image_crops_are_grouped_without_collisions_or_overwrites(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "part.png"
            Image.new("RGB", (40, 30), (60, 130, 200)).save(source)
            data = {"image": str(source), "destination": str(root / "exports"),
                    "shapes": [shape("ORANGECLIP", "rectangle", [[12.1, 19.2], [3.2, 5.2]]),
                               shape("../ORANGECLIP", "rectangle", [[2, 2], [4, 4]]),
                               shape("orangeclip", "rectangle", [[3, 4], [6, 7]]),
                               shape("point", "point", [[1, 1]])]}
            first = label_crops.export_image(data)
            second = label_crops.export_image(data)
            output = Path(first["destination"])
            self.assertEqual(output.parent, root / "exports")
            self.assertEqual(first["crops"], 3)
            self.assertEqual(len(list(output.glob("*/*.png"))), 3)
            self.assertEqual(sum(path.is_dir() for path in output.iterdir()), 3)
            manifest = json.loads((output / "aikensa-classification.json").read_text(encoding="utf-8"))
            self.assertEqual(len(manifest["items"]), 3)
            self.assertTrue(all(item["source"] == str(source) for item in manifest["items"]))
            self.assertNotEqual(first["destination"], second["destination"])
            with Image.open(next((output / "ORANGECLIP").glob("*.png"))) as crop:
                self.assertEqual(crop.size, (10, 15))
                self.assertEqual(crop.getpixel((0, 0)), (60, 130, 200))
            self.assertFalse(source.with_suffix(".json").exists())
            self.assertFalse((output.parent / "ORANGECLIP").exists())

    def test_fixed_size_crops_keep_the_region_center_and_pad_at_the_edge(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "part.png"
            with Image.new("RGB", (12, 10), (60, 130, 200)) as original:
                original.putpixel((6, 5), (0, 255, 0))
                original.putpixel((1, 1), (255, 0, 0))
                original.save(source)
            result = label_crops.export_image({
                "image": str(source), "destination": str(root / "exports"), "crop_size": [7, 5],
                "shapes": [shape("middle", "rectangle", [[4, 3], [9, 8]]),
                           shape("edge", "rectangle", [[0, 0], [3, 3]])]})
            self.assertEqual(result["crop_size"], (7, 5))
            output = Path(result["destination"])
            with Image.open(next((output / "middle").glob("*.png"))) as crop:
                self.assertEqual(crop.size, (7, 5))
                self.assertEqual(crop.getpixel((3, 2)), (0, 255, 0))
            with Image.open(next((output / "edge").glob("*.png"))) as crop:
                self.assertEqual(crop.size, (7, 5))
                self.assertEqual(crop.getpixel((3, 2)), (255, 0, 0))
                self.assertEqual(crop.getpixel((2, 1)), (60, 130, 200))
                self.assertEqual(crop.getpixel((0, 0)), (0, 0, 0))
        for invalid in ([0, 12], [12, -1], [True, 10], [4.5, 10], [12], [100_000, 100_000]):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                label_crops.export_size(invalid)

    def test_batch_inference_reuses_model_and_exports_explorer_folder(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            folder = root / "images"
            nested = folder / "nested"
            nested.mkdir(parents=True)
            for source in (folder / "same.png", folder / "same.jpg", nested / "nested.png"):
                Image.new("RGB", (40, 30)).save(source)
            (folder / "unreadable.png").touch()
            weights = root / "detector.pt"
            weights.touch()
            data = {"project": str(root), "folder": str(folder), "model": str(weights),
                    "destination": str(root / "exports"), "mode": "detect", "device": "cpu",
                    "confidence": ".5", "crop_size": [14, 10]}
            with patch.object(autolabel.processes, "start_process"), patch.object(autolabel.processes, "watch_job"):
                job_id = autolabel.start_crop_export(data)["id"]
            directory = root / ".aikensa" / "autolabel" / job_id
            detector = Mock(task="detect")
            boxes = types.SimpleNamespace(xyxy=Tensor([[2, 3, 20, 15], [4, 3, 15, 14]]), cls=Tensor([0, 1]))
            detector.predict.return_value = [types.SimpleNamespace(boxes=boxes, names={0: "brown", 1: "white"})]
            yolo = Mock(return_value=detector)
            with patch.dict("sys.modules", {"ultralytics": types.SimpleNamespace(YOLO=yolo)}):
                main(directory)
            job = autolabel.read(data["project"], job_id)
            self.assertEqual(job["status"], "completed")
            self.assertEqual((job["processed"], job["total"], job["skipped"], job["crops"]), (3, 3, 1, 4))
            self.assertEqual(job["crop_size"], [14, 10])
            self.assertEqual(detector.predict.call_count, 2)
            yolo.assert_called_once_with(str(weights), task="detect")
            self.assertEqual(detector.predict.call_args.kwargs["conf"], .5)
            output = Path(job["destination"])
            for label in ("brown", "white"):
                files = list((output / label).glob("*.png"))
                self.assertEqual(len(files), 2)
                for file in files:
                    with Image.open(file) as crop:
                        self.assertEqual(crop.size, (14, 10))
            self.assertFalse(list(folder.rglob("*.json")))

    def label_all(self, root, folder, only_unlabeled, boxes_per_call, weights="detector.pt"):
        model = root / weights
        model.touch()
        data = {"project": str(root), "folder": str(folder), "model": str(model), "mode": "detect",
                "device": "cpu", "confidence": ".4", "only_unlabeled": only_unlabeled}
        with patch.object(autolabel.processes, "start_process"), patch.object(autolabel.processes, "watch_job"):
            job_id = autolabel.start_apply_all(data)["id"]
        detector = Mock(task="detect")
        detector.predict.side_effect = [
            [types.SimpleNamespace(boxes=types.SimpleNamespace(xyxy=Tensor(boxes), cls=Tensor([0] * len(boxes))),
                                   names={0: "clip"})] for boxes in boxes_per_call]
        with patch.dict("sys.modules", {"ultralytics": types.SimpleNamespace(YOLO=Mock(return_value=detector))}):
            main(root / ".aikensa" / "autolabel" / job_id)
        return autolabel.read(str(root), job_id), detector

    def test_label_all_saves_model_labels_into_unlabeled_images_only(self):
        from aikensa_trainer.labeling import MODEL_KEY, browse_folder, image_count, save_image, open_image

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            folder = root / "images"
            (folder / "left").mkdir(parents=True)
            (folder / ".hidden").mkdir()
            for path in (folder / "a.png", folder / "b.png", folder / "left" / "c.png", folder / ".hidden" / "d.png"):
                Image.new("RGB", (40, 30)).save(path)
            done = {"version": "6.3.0", "flags": {}, "shapes": [shape("item", "rectangle", [[1, 1], [5, 5]])],
                    "imagePath": "b.png", "imageData": None, "imageHeight": 30, "imageWidth": 40}
            (folder / "b.json").write_text(json.dumps(done))
            self.assertEqual(image_count(str(folder)), {"folder": str(folder.resolve()), "total": 3, "labeled": 1, "unchecked": 0})
            job, detector = self.label_all(root, folder, True, [[[2, 3, 20, 15]], []])
            self.assertEqual(job["status"], "completed")
            self.assertEqual({key: job[key] for key in ("total", "processed", "saved", "labeled", "empty", "failed")},
                             {"total": 3, "processed": 3, "saved": 1, "labeled": 1, "empty": 1, "failed": 0})
            self.assertEqual(detector.predict.call_count, 2)  # The labeled image is not predicted.
            saved = json.loads((folder / "a.json").read_text())
            self.assertEqual([(item["label"], item["points"]) for item in saved["shapes"]], [("clip", [[2, 3], [20, 15]])])
            self.assertEqual(saved[MODEL_KEY], {"model": "detector.pt", "added": 1})
            self.assertEqual(json.loads((folder / "b.json").read_text()), done)
            self.assertFalse((folder / "left" / "c.json").exists())  # Nothing found: not saved as an empty image.
            self.assertEqual(image_count(str(folder))["unchecked"], 1)
            self.assertEqual([entry["unchecked"] for entry in browse_folder(str(folder))["entries"] if not entry["directory"]],
                             [True, False])
            opened = open_image(str(folder / "a.png"))
            save_image(str(folder / "a.png"), opened["shapes"], opened["revision"])
            self.assertNotIn(MODEL_KEY, json.loads((folder / "a.json").read_text()))

    def test_label_all_keeps_existing_labels_and_does_not_add_the_same_box_twice(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            folder = root / "images"
            folder.mkdir()
            Image.new("RGB", (40, 30)).save(folder / "a.png")
            mine = shape("clip", "rectangle", [[2, 3], [20, 15]])
            (folder / "a.json").write_text(json.dumps({"version": "6.3.0", "flags": {}, "shapes": [mine], "imagePath": "a.png",
                                                       "imageData": None, "imageHeight": 30, "imageWidth": 40}))
            job, _ = self.label_all(root, folder, False, [[[3, 3, 21, 15], [25, 5, 35, 25]]])
            self.assertEqual((job["saved"], job["labeled"]), (1, 0))
            shapes = json.loads((folder / "a.json").read_text())["shapes"]
            self.assertEqual([item["points"] for item in shapes], [[[2, 3], [20, 15]], [[25, 5], [35, 25]]])
            job, _ = self.label_all(root, folder, False, [[[25, 5, 35, 25]]])
            self.assertEqual((job["saved"], job["empty"]), (0, 1))
            self.assertEqual(len(json.loads((folder / "a.json").read_text())["shapes"]), 2)

    def test_label_all_never_puts_a_second_label_on_a_labeled_object(self):
        from aikensa_trainer.dataset import label_summary, overlapping_pairs
        from aikensa_trainer.labeling import browse_folder

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            folder = root / "images"
            folder.mkdir()
            Image.new("RGB", (40, 30)).save(folder / "a.png")
            white = shape("CLIPWHITE", "rectangle", [[2, 3], [20, 15]])
            (folder / "a.json").write_text(json.dumps({"version": "6.3.0", "flags": {}, "shapes": [white], "imagePath": "a.png",
                                                       "imageData": None, "imageHeight": 30, "imageWidth": 40}))
            job, _ = self.label_all(root, folder, False, [[[3, 3, 21, 15]]])  # The model says "clip" on the same object.
            self.assertEqual((job["saved"], job["empty"]), (0, 1))
            self.assertEqual(json.loads((folder / "a.json").read_text())["shapes"], [white])
            brown = shape("CLIPBROWN", "rectangle", [[3, 3], [21, 15]])
            other = shape("CLIPBROWN", "rectangle", [[25, 5], [35, 25]])
            self.assertEqual(overlapping_pairs([white, other, brown, shape("x", "point", [[3, 3]])]), [(0, 2)])
            (folder / "a.json").write_text(json.dumps({"version": "6.3.0", "flags": {}, "shapes": [white, other, brown],
                                                       "imagePath": "a.png", "imageData": None, "imageHeight": 30, "imageWidth": 40}))
            self.assertEqual(label_summary(folder)["overlapping"], 1)
            self.assertTrue(browse_folder(str(folder))["entries"][0]["overlap"])

    def test_label_all_checks_requests_and_reports_unreadable_images(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            folder = root / "images"
            folder.mkdir()
            (root / "detector.pt").touch()
            base = {"project": str(root), "folder": str(folder), "model": str(root / "detector.pt"), "mode": "detect",
                    "device": "cpu", "confidence": ".4", "only_unlabeled": True}
            for change, message in (({"mode": "sam-box"}, "needs YOLO"), ({"only_unlabeled": "yes"}, "which images"),
                                    ({}, "No images"), ({"folder": str(root / "missing")}, "does not exist"),
                                    ({"folder": str(root / ".aikensa")}, "does not exist")):
                with self.subTest(change=change), self.assertRaisesRegex(ValueError, message):
                    autolabel.start_apply_all({**base, **change})
            (folder / "broken.png").write_bytes(b"no image")
            Image.new("RGB", (40, 30)).save(folder / "good.png")
            job, _ = self.label_all(root, folder, True, [[[2, 3, 20, 15]]])
            self.assertEqual((job["status"], job["saved"], job["failed"]), ("completed", 1, 1))
            self.assertTrue(job["failures"][0].startswith("broken.png"))

    def test_stopping_label_all_marks_it_stopped(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "images").mkdir()
            Image.new("RGB", (40, 30)).save(root / "images" / "a.png")
            (root / "detector.pt").touch()
            with patch.object(autolabel.processes, "start_process"), patch.object(autolabel.processes, "watch_job"):
                job_id = autolabel.start_apply_all({"project": str(root), "folder": str(root / "images"),
                                                    "model": str(root / "detector.pt"), "mode": "detect", "device": "cpu",
                                                    "confidence": ".4", "only_unlabeled": True})["id"]
            self.assertEqual(autolabel.stop(str(root), job_id)["status"], "stopped")
            with self.assertRaisesRegex(ValueError, "Invalid"):
                autolabel.stop(str(root), "../x")

    def test_yolo_detection_clamps_box_and_preserves_class(self):
        boxes = types.SimpleNamespace(xyxy=Tensor([[-2, 4, 80, 20]]), cls=Tensor([0]))
        result = types.SimpleNamespace(boxes=boxes, names={0: "part"})
        shapes, warnings = yolo_suggestions(result, "detect", 50, 40, .25)
        self.assertEqual(shapes[0]["label"], "part")
        self.assertEqual(shapes[0]["points"], [[0, 4], [49, 20]])
        self.assertEqual(warnings, [])

    def test_sam_mask_becomes_detection_rectangle_or_polygon(self):
        mask = np.zeros((1, 40, 50), dtype=np.uint8)
        mask[0, 5:20, 10:30] = 1
        masks = Masks(mask, [np.array([[10, 5], [29, 5], [29, 19], [10, 19]])])
        result = types.SimpleNamespace(masks=masks)
        boxes, _ = sam_suggestions(result, "sam-box", "part", 50, 40)
        self.assertEqual(boxes[0]["shape_type"], "rectangle")
        self.assertEqual(boxes[0]["points"], [[10, 5], [29, 19]])
        polygons, _ = sam_suggestions(result, "sam-polygon", "part", 50, 40)
        self.assertEqual(polygons[0]["shape_type"], "polygon")
        with self.assertRaisesRegex(ValueError, "dimensions"):
            sam_suggestions(result, "sam-box", "part", 100, 40)

    def test_sam_box_is_tight_to_mask_pixels_inside_the_rough_box(self):
        masks = np.zeros((3, 40, 50), dtype=np.uint8)
        masks[0, 0:8, 0:8] = 1
        masks[1, 9:28, 16:22] = 1
        masks[2, 11:14, 17:19] = 1
        result = types.SimpleNamespace(masks=Masks(masks, [None] * len(masks)))
        shapes = refined_sam_box(result, [10.2, 12.4, 30.7, 24.8], "part", 50, 40)
        self.assertEqual(len(shapes), 1)
        self.assertEqual(shapes[0]["points"], [[16, 13], [21, 24]])
        self.assertEqual(refined_sam_box(result, [30, 10, 40, 20], "part", 50, 40), [])

    def test_sam_refinement_uses_box_prompt_and_returns_rectangle(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image, weights = root / "image.png", root / "sam2_t.pt"
            Image.new("RGB", (50, 40)).save(image)
            weights.touch()
            data = {"project": str(root), "image": str(image), "model": str(weights), "mode": "sam-refine",
                    "device": "cpu", "confidence": .25, "label": "part", "box": [4, 6, 30, 25]}
            with patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.autolabel.subprocess.Popen"):
                with self.assertRaisesRegex(ValueError, "rough box"):
                    autolabel.start({**data, "box": [4, 6, 50, 25]})
                created = autolabel.start(data)
            mask = np.zeros((1, 40, 50), dtype=np.uint8)
            mask[0, 8:20, 10:25] = 1
            sam = Mock()
            sam.predict.return_value = [types.SimpleNamespace(masks=Masks(mask, [None]))]
            fake = types.SimpleNamespace(SAM=Mock(return_value=sam), YOLO=Mock())
            with patch.dict("sys.modules", {"ultralytics": fake}):
                main(root / ".aikensa" / "autolabel" / created["id"])
            job = autolabel.read(str(root), created["id"])
            self.assertEqual(job["status"], "completed")
            self.assertEqual(job["suggestions"][0]["points"], [[10, 8], [24, 19]])
            self.assertEqual(sam.predict.call_args.kwargs["bboxes"], data["box"])
            self.assertTrue(sam.predict.call_args.kwargs["retina_masks"])
            self.assertFalse(image.with_suffix(".json").exists())

    def test_yolo_pose_preserves_order_and_reports_incomplete_predictions(self):
        boxes = types.SimpleNamespace(xyxy=Tensor([[0, 0, 30, 30], [0, 0, 30, 30]]), cls=Tensor([0, 0]))
        keypoints = types.SimpleNamespace(data=Tensor([[[20, 5, .9], [10, 15, .8]],
                                                       [[5, 5, .2], [15, 15, .9]]]))
        result = types.SimpleNamespace(boxes=boxes, keypoints=keypoints, names={0: "part"})
        shapes, warnings = yolo_suggestions(result, "pose", 50, 40, .5)
        self.assertEqual(shapes[0]["shape_type"], "line")
        self.assertEqual(shapes[0]["points"], [[20, 5], [10, 15]])
        self.assertEqual(len(warnings), 1)

    def test_job_validation_does_not_modify_annotations(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            model = root / "model.pt"
            Image.new("RGB", (50, 40)).save(image)
            model.write_bytes(b"checkpoint")
            data = {"project": str(root), "image": str(image), "model": str(model), "mode": "sam-box",
                    "device": "cpu", "confidence": ".25", "point": [10, 12], "label": "part"}
            with patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.autolabel.subprocess.Popen", return_value=Mock(pid=1)):
                created = autolabel.start(data)
            job = autolabel.read(str(root), created["id"])
            self.assertEqual(job["point"], [10, 12])
            self.assertFalse(image.with_suffix(".json").exists())
            with self.assertRaisesRegex(ValueError, "Click a point"):
                autolabel.start({**data, "point": [50, 0]})
            self.assertEqual(json.loads((root / ".aikensa" / "autolabel" / created["id"] / "job.json").read_text())["status"], "starting")

    def test_sam_point_labels_are_validated_and_saved(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image, model = root / "image.png", root / "model.pt"
            Image.new("RGB", (50, 40)).save(image)
            model.touch()
            data = {"project": str(root), "image": str(image), "model": str(model), "mode": "sam-polygon",
                    "device": "cpu", "confidence": .25, "label": "part",
                    "points": [[12, 10], [13.5, 21]], "point_labels": [1, 0]}
            for invalid in ({"points": []}, {"points": [[12, 10], [50, 21]]},
                            {"point_labels": [1]}, {"point_labels": [1, 2]}, {"point_labels": [1, False]}):
                with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                    autolabel.start({**data, **invalid})
            with patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.autolabel.subprocess.Popen"):
                created = autolabel.start(data)
            job = autolabel.read(str(root), created["id"])
            self.assertEqual(job["points"], data["points"])
            self.assertEqual(job["point_labels"], data["point_labels"])

    def test_world_and_visual_prompt_validation(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image, model = root / "image.png", root / "model.pt"
            Image.new("RGB", (50, 40)).save(image)
            model.write_bytes(b"checkpoint")
            data = {"project": str(root), "image": str(image), "model": str(model),
                    "device": "cpu", "confidence": .25, "label": "bolt"}
            with self.assertRaisesRegex(ValueError, "text description"):
                autolabel.start({**data, "mode": "world", "prompt": " "})
            for prompt in (" ", None, ["bolt"]):
                with self.assertRaisesRegex(ValueError, "text description for YOLOE"):
                    autolabel.start({**data, "mode": "yoloe-text", "prompt": prompt})
            with self.assertRaisesRegex(ValueError, "Enter a label"):
                autolabel.start({**data, "mode": "yoloe-text", "prompt": "metal bolt", "label": ""})
            for box in ([1, 1, 1, 20], [0, 0, 50, 20], [True, 1, 10, 20]):
                with self.assertRaisesRegex(ValueError, "reference box"):
                    autolabel.start({**data, "mode": "visual", "box": box})
            with patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.autolabel.subprocess.Popen"):
                created = autolabel.start({**data, "mode": "visual", "box": [1, 2, 20, 30]})
            self.assertEqual(autolabel.read(str(root), created["id"])["box"], [1, 2, 20, 30])
            with patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.autolabel.subprocess.Popen"):
                created = autolabel.start({**data, "mode": "yoloe-text", "prompt": "metal bolt"})
            self.assertEqual(autolabel.read(str(root), created["id"])["prompt"], "metal bolt")
            self.assertFalse(image.with_suffix(".json").exists())

    def test_visual_sam_configuration_validation(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image, model, sam = root / "image.png", root / "yoloe.pt", root / "sam2_t.pt"
            Image.new("RGB", (50, 40)).save(image)
            model.write_bytes(b"checkpoint")
            sam.write_bytes(b"checkpoint")
            data = {"project": str(root), "image": str(image), "model": str(model), "mode": "visual",
                    "device": "cpu", "confidence": .25, "label": "part", "box": [1, 2, 20, 30],
                    "visual_backend": "yoloe-sam", "visual_output": "polygon", "sam_model": str(sam)}
            with self.assertRaisesRegex(ValueError, "SAM checkpoint"):
                autolabel.start({**data, "sam_model": ""})
            with self.assertRaisesRegex(ValueError, "output type"):
                autolabel.start({**data, "visual_output": "invalid"})
            with self.assertRaisesRegex(ValueError, "prompting method"):
                autolabel.start({**data, "visual_backend": "invalid"})
            with patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.autolabel.subprocess.Popen"):
                created = autolabel.start(data)
            job = autolabel.read(str(root), created["id"])
            self.assertEqual(job["sam_model"], str(sam))
            self.assertEqual(job["visual_output"], "polygon")

    def test_combined_prediction_passes_cached_paths_to_worker(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            names = ["yoloe-26n-seg.pt", "sam2_t.pt"]
            paths = [root / "models" / name for name in names]
            data = {"project": str(root), "image": str(image), "model": names[0], "mode": "visual",
                    "device": "cpu", "confidence": .25, "label": "part", "box": [1, 2, 20, 30],
                    "visual_backend": "yoloe-sam", "sam_model": names[1]}
            with (patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.autolabel.subprocess.Popen"),
                  patch("aikensa_trainer.autolabel_models.prepare", side_effect=paths) as prepare):
                created = autolabel.start(data)
            self.assertEqual([args[0] for args, _ in prepare.call_args_list], names)
            job = autolabel.read(str(root), created["id"])
            self.assertEqual((job["model"], job["sam_model"]), tuple(map(str, paths)))

    def test_visual_sam_box_and_search_refinement(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            mask = np.zeros((1, 40, 50), dtype=np.uint8)
            mask[0, 5:20, 10:30] = 1
            sam_result = types.SimpleNamespace(masks=Masks(mask, [np.array([[10, 5], [29, 5], [29, 19]])]))
            sam = Mock()
            sam.predict.return_value = [sam_result]
            yolo = Mock()
            yolo.model.model = [types.SimpleNamespace(is_fused=False)]
            yolo.predict.return_value = [types.SimpleNamespace(
                boxes=types.SimpleNamespace(xyxy=Tensor([[1, 2, 20, 30], [30, 2, 45, 30]]),
                                            cls=Tensor([0, 0])), names={0: "object0"})]
            fake = types.SimpleNamespace(SAM=Mock(return_value=sam), YOLO=Mock(), YOLOE=Mock(return_value=yolo))
            for backend, output in (("sam", "box"), ("yoloe-sam", "polygon")):
                directory = root / backend
                directory.mkdir()
                job = {"image": str(image), "model": "sam2_t.pt" if backend == "sam" else "yoloe.pt",
                       "sam_model": "sam2_t.pt", "mode": "visual", "device": "cpu",
                       "confidence": .25, "label": "part", "box": [1, 2, 20, 30],
                       "visual_backend": backend, "visual_output": output}
                (directory / "job.json").write_text(json.dumps(job), encoding="utf-8")
                with patch.dict("sys.modules", {"ultralytics": fake}):
                    main(directory)
                completed = json.loads((directory / "job.json").read_text(encoding="utf-8"))
                self.assertEqual(completed["status"], "completed")
                self.assertEqual(len(completed["suggestions"]), 1 if backend == "sam" else 2)
                self.assertEqual(completed["suggestions"][0]["shape_type"], "rectangle" if output == "box" else "polygon")
            self.assertEqual(sam.predict.call_count, 3)
            self.assertEqual(sam.predict.call_args.kwargs["bboxes"], [30, 2, 45, 30])
            self.assertTrue(sam.predict.call_args.kwargs["retina_masks"])
            self.assertFalse(image.with_suffix(".json").exists())

    def test_visual_sam_reports_empty_mask_and_gpu_oom(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            sam = Mock()
            sam.predict.return_value = [types.SimpleNamespace(masks=None)]
            fake = types.SimpleNamespace(SAM=Mock(return_value=sam), YOLO=Mock())
            job = {"image": str(image), "model": "sam2_t.pt", "mode": "visual", "device": "0",
                   "confidence": .25, "label": "part", "box": [1, 2, 20, 30],
                   "visual_backend": "sam", "visual_output": "box"}
            (root / "job.json").write_text(json.dumps(job), encoding="utf-8")
            with patch.dict("sys.modules", {"ultralytics": fake}):
                main(root)
                completed = json.loads((root / "job.json").read_text(encoding="utf-8"))
                self.assertEqual(completed["suggestions"], [])
                self.assertIn("no mask", completed["warnings"][0])
                sam.predict.side_effect = RuntimeError("CUDA out of memory")
                (root / "job.json").write_text(json.dumps(job), encoding="utf-8")
                main(root)
            failed = json.loads((root / "job.json").read_text(encoding="utf-8"))
            self.assertEqual(failed["status"], "failed")
            self.assertEqual(failed["error_code"], "gpu_oom")
            self.assertIn("GPU out of memory", failed["error"])
            self.assertIn("CPU", failed["error"])

    def test_sam_worker_uses_selected_checkpoint_and_point(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            mask = np.zeros((1, 40, 50), dtype=np.uint8)
            mask[0, 5:20, 10:30] = 1
            result = types.SimpleNamespace(masks=Masks(mask, [np.array([[10, 5], [29, 5], [29, 19]])]))
            model = Mock()
            model.predict.return_value = [result]
            fake = types.SimpleNamespace(SAM=Mock(return_value=model), YOLO=Mock())
            job = {"image": str(image), "model": "sam2_t.pt", "mode": "sam-box", "device": "cpu",
                   "confidence": .25, "point": [15, 10], "label": "part"}
            (root / "job.json").write_text(json.dumps(job), encoding="utf-8")
            with patch.dict("sys.modules", {"ultralytics": fake}):
                main(root)
            completed = json.loads((root / "job.json").read_text(encoding="utf-8"))
            self.assertEqual(completed["status"], "completed")
            self.assertEqual(completed["suggestions"][0]["points"], [[10, 5], [29, 19]])
            fake.SAM.assert_called_once_with("sam2_t.pt")
            self.assertEqual(model.predict.call_args.kwargs["points"], [[[15, 10]]])
            self.assertEqual(model.predict.call_args.kwargs["labels"], [[1]])
            job.update(points=[[15, 10], [1, 2], [19, 12]], point_labels=[1, 0, 1])
            (root / "job.json").write_text(json.dumps(job), encoding="utf-8")
            with patch.dict("sys.modules", {"ultralytics": fake}):
                main(root)
            self.assertEqual(model.predict.call_args.kwargs["points"], [job["points"]])
            self.assertEqual(model.predict.call_args.kwargs["labels"], [[1, 0, 1]])
            completed = json.loads((root / "job.json").read_text(encoding="utf-8"))
            self.assertEqual(completed["status"], "completed")
            self.assertFalse(image.with_suffix(".json").exists())

    def test_prompt_workers_return_review_only_rectangles_with_chosen_label(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            boxes = types.SimpleNamespace(xyxy=Tensor([[1, 2, 20, 30]]), cls=Tensor([0]))
            result = types.SimpleNamespace(boxes=boxes, names={0: "object0"})
            model = Mock()
            model.predict.return_value = [result]
            fake = types.SimpleNamespace(SAM=Mock(), YOLO=Mock(), YOLOE=Mock(return_value=model),
                                         YOLOWorld=Mock(return_value=model), settings=Mock())
            model.model.model = [types.SimpleNamespace(is_fused=False)]
            for mode in ("visual", "world"):
                directory = root / mode
                directory.mkdir()
                job = {"image": str(image), "model": "model.pt", "mode": mode, "device": "cpu",
                       "confidence": .25, "label": "bolt", "prompt": "metal bolt", "box": [1, 2, 20, 30]}
                (directory / "job.json").write_text(json.dumps(job), encoding="utf-8")
                with patch.dict("sys.modules", {"ultralytics": fake}):
                    main(directory)
                completed = json.loads((directory / "job.json").read_text(encoding="utf-8"))
                self.assertEqual(completed["status"], "completed")
                self.assertEqual(completed["suggestions"][0]["label"], "bolt")
                self.assertEqual(completed["suggestions"][0]["shape_type"], "rectangle")
                if mode == "visual":
                    prompts = model.predict.call_args.kwargs["visual_prompts"]
                    np.testing.assert_array_equal(prompts["bboxes"], [[1, 2, 20, 30]])
                    np.testing.assert_array_equal(prompts["cls"], [0])
            model.set_classes.assert_called_once_with(["metal bolt"])
            self.assertFalse(image.with_suffix(".json").exists())

    def test_yoloe_text_uses_selected_device_cache_and_review_only_labels(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            sidecar = image.with_suffix(".json")
            sidecar.write_text('{"existing": true}', encoding="utf-8")
            original_directory = Path.cwd()
            for device, torch_device in (("cpu", "cpu"), ("0", "cuda:0")):
                with self.subTest(device=device):
                    directory = root / ".aikensa" / "autolabel" / device
                    directory.mkdir(parents=True)
                    cache = root / ".aikensa" / "models"
                    model = Mock()
                    model.model.model = [types.SimpleNamespace(is_fused=False)]
                    model.predict.return_value = [types.SimpleNamespace(
                        boxes=types.SimpleNamespace(xyxy=Tensor([[1, 2, 20, 30]]), cls=Tensor([0])),
                        names={0: "metal bolt"})]

                    def encode(classes):
                        self.assertEqual(classes, ["metal bolt"])
                        self.assertEqual(Path.cwd(), cache)
                        model.to.assert_called_once_with(torch_device)

                    model.set_classes.side_effect = encode
                    fake = types.SimpleNamespace(SAM=Mock(), YOLO=Mock(), YOLOWorld=Mock(),
                                                 YOLOE=Mock(return_value=model), settings=Mock())
                    job = {"image": str(image), "model": "yoloe-11s-seg.pt", "mode": "yoloe-text",
                           "device": device, "confidence": .35, "label": " bolt ", "prompt": " metal bolt "}
                    (directory / "job.json").write_text(json.dumps(job), encoding="utf-8")
                    with patch.dict("sys.modules", {"ultralytics": fake}):
                        main(directory)
                    completed = json.loads((directory / "job.json").read_text(encoding="utf-8"))
                    self.assertEqual(completed["status"], "completed")
                    self.assertEqual(completed["suggestions"][0]["label"], "bolt")
                    self.assertEqual(completed["suggestions"][0]["shape_type"], "rectangle")
                    self.assertEqual(model.predict.call_args.kwargs["device"], device)
                    self.assertEqual(model.predict.call_args.kwargs["conf"], .35)
                    self.assertNotIn("visual_prompts", model.predict.call_args.kwargs)
                    self.assertEqual(Path.cwd(), original_directory)
                    self.assertEqual(sidecar.read_text(encoding="utf-8"), '{"existing": true}')

    def test_yoloe_rejects_non_promptable_heads_before_encoding_or_prediction(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            for mode in ("visual", "yoloe-text"):
                for head in (types.SimpleNamespace(is_fused=True),
                             types.SimpleNamespace(is_fused=False, lrpc=object())):
                    with self.subTest(mode=mode, head=head):
                        model = Mock()
                        model.model.model = [head]
                        fake = types.SimpleNamespace(SAM=Mock(), YOLO=Mock(), YOLOWorld=Mock(),
                                                     YOLOE=Mock(return_value=model), settings=Mock())
                        job = {"image": str(image), "model": "model.pt", "mode": mode, "device": "cpu",
                               "confidence": .25, "label": "bolt", "prompt": "bolt", "box": [1, 2, 20, 30]}
                        (root / "job.json").write_text(json.dumps(job), encoding="utf-8")
                        with patch.dict("sys.modules", {"ultralytics": fake}), patch("traceback.print_exc"):
                            main(root)
                        failed = json.loads((root / "job.json").read_text(encoding="utf-8"))
                        self.assertEqual(failed["status"], "failed")
                        self.assertIn("unfused text/visual YOLOE checkpoint", failed["error"])
                        model.set_classes.assert_not_called()
                        model.predict.assert_not_called()

    def test_yoloe_text_encoder_failure_restores_directory_and_reports_gpu_oom(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            directory = root / ".aikensa" / "autolabel" / "failure"
            directory.mkdir(parents=True)
            model = Mock()
            model.model.model = [types.SimpleNamespace(is_fused=False)]
            model.set_classes.side_effect = RuntimeError("CUDA out of memory")
            fake = types.SimpleNamespace(SAM=Mock(), YOLO=Mock(), YOLOWorld=Mock(),
                                         YOLOE=Mock(return_value=model), settings=Mock())
            job = {"image": str(image), "model": "model.pt", "mode": "yoloe-text", "device": "0",
                   "confidence": .25, "label": "bolt", "prompt": "metal bolt"}
            (directory / "job.json").write_text(json.dumps(job), encoding="utf-8")
            previous = Path.cwd()
            with patch.dict("sys.modules", {"ultralytics": fake}), patch("traceback.print_exc"):
                main(directory)
            failed = json.loads((directory / "job.json").read_text(encoding="utf-8"))
            self.assertEqual(failed["error_code"], "gpu_oom")
            self.assertEqual(Path.cwd(), previous)
            model.predict.assert_not_called()
            self.assertFalse(image.with_suffix(".json").exists())

    def test_visual_search_rejects_non_visual_checkpoint(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "image.png"
            Image.new("RGB", (50, 40)).save(image)
            model = Mock()
            model.model = types.SimpleNamespace()
            fake = types.SimpleNamespace(SAM=Mock(), YOLO=Mock(), YOLOE=Mock(return_value=model))
            job = {"image": str(image), "model": "world.pt", "mode": "visual", "device": "cpu",
                   "confidence": .25, "label": "bolt", "box": [1, 2, 20, 30]}
            (root / "job.json").write_text(json.dumps(job), encoding="utf-8")
            with patch.dict("sys.modules", {"ultralytics": fake}):
                main(root)
            completed = json.loads((root / "job.json").read_text(encoding="utf-8"))
            self.assertEqual(completed["status"], "failed")
            self.assertIn("YOLO-World supports text prompts only", completed["error"])
            model.predict.assert_not_called()
            self.assertFalse(image.with_suffix(".json").exists())


if __name__ == "__main__":
    unittest.main()
