import json
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import numpy as np
from PIL import Image

from aikensa_trainer import autolabel
from aikensa_trainer.autolabel_worker import main, sam_suggestions, yolo_suggestions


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
            with patch("aikensa_trainer.autolabel.subprocess.Popen", return_value=Mock(pid=1)):
                created = autolabel.start(data)
            job = autolabel.read(str(root), created["id"])
            self.assertEqual(job["point"], [10, 12])
            self.assertFalse(image.with_suffix(".json").exists())
            with self.assertRaisesRegex(ValueError, "Click a point"):
                autolabel.start({**data, "point": [50, 0]})
            self.assertEqual(json.loads((root / ".aikensa" / "autolabel" / created["id"] / "job.json").read_text())["status"], "starting")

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
            for box in ([1, 1, 1, 20], [0, 0, 50, 20], [True, 1, 10, 20]):
                with self.assertRaisesRegex(ValueError, "reference box"):
                    autolabel.start({**data, "mode": "visual", "box": box})
            with patch("aikensa_trainer.autolabel.subprocess.Popen"):
                created = autolabel.start({**data, "mode": "visual", "box": [1, 2, 20, 30]})
            self.assertEqual(autolabel.read(str(root), created["id"])["box"], [1, 2, 20, 30])
            self.assertFalse(image.with_suffix(".json").exists())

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
            self.assertEqual(model.predict.call_args.kwargs["points"], [[15, 10]])
            self.assertEqual(model.predict.call_args.kwargs["labels"], [1])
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


if __name__ == "__main__":
    unittest.main()
