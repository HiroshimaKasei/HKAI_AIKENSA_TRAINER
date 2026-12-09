import http.client
import json
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer.server import Handler, TOKEN
from aikensa_trainer import settings


class ServerTests(unittest.TestCase):
    def test_labeling_endpoints_require_auth_and_round_trip(self):
        with tempfile.TemporaryDirectory() as temp:
            image = Path(temp) / "image.png"
            Image.new("RGB", (40, 30)).save(image)
            server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
            thread = threading.Thread(target=server.serve_forever)
            thread.start()
            conn = http.client.HTTPConnection("127.0.0.1", server.server_port)
            origin = f"http://127.0.0.1:{server.server_port}"
            headers = {"Content-Type": "application/json", "Origin": origin}

            def post(path, data, request_headers):
                conn.request("POST", path, json.dumps(data), request_headers)
                response = conn.getresponse()
                return response.status, response.read()

            try:
                status, _ = post("/labels/open", {"path": str(image)}, headers)
                self.assertEqual(status, 403)
                status, _ = post("/settings/save", {"language": "ja"}, headers)
                self.assertEqual(status, 403)
                status, _ = post("/labels/model", {"model": "sam2_t.pt"}, headers)
                self.assertEqual(status, 403)
                headers["X-Trainer-Token"] = TOKEN
                status, _ = post("/labels/model", {"model": "https://example.invalid/model.pt"}, headers)
                self.assertEqual(status, 400)
                with patch("aikensa_trainer.autolabel_models.prepare") as prepare:
                    status, body = post("/labels/model", {"model": "sam2_t.pt"}, headers)
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body), {"ok": True})
                prepare.assert_called_once_with("sam2_t.pt")
                with patch.object(settings, "SETTINGS_PATH", Path(temp) / "settings.json"):
                    status, body = post("/settings/load", {}, headers)
                    self.assertEqual(json.loads(body), {})
                    status, body = post("/settings/save", {"project_parent": temp, "language": "ja"}, headers)
                    self.assertEqual(status, 200)
                    status, body = post("/settings/load", {}, headers)
                    self.assertEqual(json.loads(body)["language"], "ja")
                status, _ = post("/labels/folder", {"folder": temp},
                                 {**headers, "Origin": "http://example.invalid"})
                self.assertEqual(status, 403)
                status, body = post("/labels/folder", {"folder": temp}, headers)
                self.assertEqual(status, 200)
                self.assertFalse(json.loads(body)["entries"][0]["labeled"])
                status, body = post("/labels/open", {"path": str(image)}, headers)
                self.assertEqual(status, 200)
                opened = json.loads(body)
                shapes = [{"label": "item", "shape_type": "rectangle",
                           "points": [[2, 3], [20, 25]], "group_id": None}]
                status, body = post("/labels/save", {"path": str(image), "shapes": shapes,
                                                    "revision": opened["revision"]}, headers)
                self.assertEqual(status, 200)
                revision = json.loads(body)["revision"]
                status, body = post("/labels/open", {"path": str(image)}, headers)
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body)["shapes"], shapes)
                status, body = post("/labels/thumbnail", {"path": str(image)}, headers)
                self.assertEqual(status, 200)
                self.assertTrue(json.loads(body)["image"].startswith("data:image/jpeg;base64,"))
                status, body = post("/labels/summary", {"project": temp, "folder": temp}, headers)
                self.assertEqual(status, 400)
                with patch.object(settings, "SETTINGS_PATH", Path(temp) / "settings.json"):
                    settings.SETTINGS_PATH.unlink()
                status, body = post("/labels/summary", {"project": temp, "folder": temp}, headers)
                self.assertEqual(json.loads(body), {"images": 1, "classes": ["item"]})
                model = Path(temp) / "model.pt"
                model.write_bytes(b"test")
                with patch("aikensa_trainer.autolabel.subprocess.Popen", return_value=Mock(pid=1)):
                    status, body = post("/labels/predict", {"project": temp, "image": str(image), "model": str(model),
                                                            "mode": "detect", "device": "cpu", "confidence": ".25"}, headers)
                self.assertEqual(status, 200)
                status, body = post("/labels/prediction", {"project": temp, "id": json.loads(body)["id"]}, headers)
                self.assertEqual(json.loads(body)["status"], "starting")
                status, body = post("/projects/create", {"parent": temp, "name": "new-project"}, headers)
                self.assertEqual(status, 200)
                new_project = json.loads(body)["project"]
                status, body = post("/projects/list", {"parent": temp}, headers)
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body)["projects"], [{"name": "new-project", "path": new_project}])
                status, body = post("/workflows/create", {"project": new_project, "name": "pose", "task": "pose"}, headers)
                self.assertEqual(status, 200)
                workflow = json.loads(body)
                status, body = post("/workflows/list", {"project": new_project}, headers)
                self.assertEqual(json.loads(body)["workflows"][0]["path"], workflow["path"])
                incoming = Path(temp) / "incoming"
                incoming.mkdir()
                Image.new("RGB", (20, 20)).save(incoming / "part.png")
                status, body = post("/projects/import", {"project": new_project, "source": str(incoming)}, headers)
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body)["count"], 1)
                self.assertTrue((Path(new_project) / "images" / "part.png").is_file())
                status, body = post("/classification/import", {"project": new_project, "source": str(incoming)}, headers)
                self.assertEqual(status, 200)
                class_batch = json.loads(body)["id"]
                status, body = post("/classification/assign", {"project": new_project, "batch": class_batch,
                                                               "item": 0, "label": "OK"}, headers)
                self.assertEqual(status, 200)
                status, body = post("/crops/thumbnail", {"project": new_project, "batch": class_batch, "item": 0}, headers)
                self.assertTrue(json.loads(body)["image"].startswith("data:image/jpeg;base64,"))
                status, body = post("/classification/export", {"project": new_project}, headers)
                self.assertEqual(status, 200)
                self.assertTrue((Path(json.loads(body)["destination"]) / "OK").is_dir())
                status, body = post("/labels/save", {"path": str(image), "shapes": [],
                                                    "revision": None}, headers)
                self.assertEqual(status, 400)
                self.assertIn("changed on disk", json.loads(body)["error"])
                status, body = post("/labels/open", {"path": str(image)}, headers)
                self.assertEqual(json.loads(body)["revision"], revision)
            finally:
                conn.close()
                server.shutdown()
                thread.join()
                server.server_close()

    def test_authenticated_export_and_rejected_request(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "source"
            source.mkdir()
            for name in ("a", "b"):
                Image.new("RGB", (100, 100)).save(source / f"{name}.png")
                (source / f"{name}.json").write_text(json.dumps({
                    "imageWidth": 100, "imageHeight": 100,
                    "shapes": [{"label": "item", "shape_type": "rectangle",
                                "points": [[10, 10], [20, 20]]}]
                }))
            server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
            thread = threading.Thread(target=server.serve_forever)
            thread.start()
            try:
                conn = http.client.HTTPConnection("127.0.0.1", server.server_port)
                conn.request("GET", "/")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn(b"Training Studio", response.read())
                body = json.dumps({"source": str(source), "destination": str(root / "output"),
                                   "task": "detect", "classes": "item", "keypoints": "1",
                                   "tile_size": "", "overlap": "0.2"})
                headers = {"Content-Type": "application/json",
                           "Origin": f"http://127.0.0.1:{server.server_port}"}
                conn.request("POST", "/export", body, headers)
                response = conn.getresponse()
                self.assertEqual(response.status, 403)
                response.read()
                conn.close()
                conn = http.client.HTTPConnection("127.0.0.1", server.server_port)
                headers["X-Trainer-Token"] = TOKEN
                conn.request("POST", "/export", body, headers)
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(json.loads(response.read())["counts"]["val"], 1)
                self.assertTrue((root / "output" / "dataset.yaml").is_file())
                conn.close()
            finally:
                server.shutdown()
                thread.join()
                server.server_close()


if __name__ == "__main__":
    unittest.main()
