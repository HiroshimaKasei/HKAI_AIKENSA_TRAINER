import http.client
import json
import os
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from PIL import Image

from aikensa_trainer.server import TrainerServer, TOKEN
from aikensa_trainer import instance, processes, settings


class ServerTests(unittest.TestCase):
    @unittest.skipUnless(os.name == "nt", "Windows Job Object test")
    def test_app_shutdown_stops_worker_tree_and_updates_job(self):
        import psutil

        with (tempfile.TemporaryDirectory() as temp,
              patch.multiple(processes, _job=None, _workers={}, _closing=False)):
            root = Path(temp)
            job = root / "job.json"
            job.write_text('{"status": "preparing"}', encoding="utf-8")
            ready = root / "child.pid"
            worker = (
                "import pathlib, subprocess, sys, time\n"
                "child = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(30)'])\n"
                "ready = pathlib.Path(sys.argv[1])\n"
                "ready.with_suffix('.tmp').write_text(str(child.pid))\n"
                "ready.with_suffix('.tmp').replace(ready)\n"
                "time.sleep(30)\n"
            )
            processes.initialize()
            try:
                process = processes.start_process([sys.executable, "-c", worker, str(ready)], job_path=job)
                deadline = time.monotonic() + 5
                while not ready.exists() and process.poll() is None and time.monotonic() < deadline:
                    time.sleep(0.025)
                child = psutil.Process(int(ready.read_text(encoding="utf-8")))
                self.assertIsNone(process.poll())
                self.assertTrue(child.is_running())
            finally:
                processes.stop_all()
            self.assertIsNotNone(process.poll())
            child.wait(timeout=5)
            self.assertFalse(child.is_running())
            self.assertEqual(json.loads(job.read_text(encoding="utf-8"))["status"], "failed")

    def test_relaunch_reuses_view_and_close_notifies_connected_windows(self):
        with TrainerServer(("127.0.0.1", 0)) as server, tempfile.TemporaryDirectory() as temp:
            runner = threading.Thread(target=server.serve_forever)
            runner.start()
            port = server.server_port
            headers = {"Origin": f"http://127.0.0.1:{port}", "X-Trainer-Token": TOKEN}
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
            watcher = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
            try:
                watcher.request("POST", "/app/watch", "{}", headers)
                stream = watcher.getresponse()
                self.assertEqual(stream.status, 200)
                self.assertEqual(stream.readline(), b"\n")
                settings_path = Path(temp) / "settings.json"
                settings_path.with_name("instance.json").write_text(
                    json.dumps({"port": port, "token": TOKEN}), encoding="utf-8")
                with (patch.object(settings, "SETTINGS_PATH", settings_path),
                      patch("aikensa_trainer.server.webbrowser.open") as open_browser):
                    self.assertTrue(instance.reopen_running_instance())
                    open_browser.assert_not_called()
                conn.request("POST", "/app/close", "{}", {"Origin": headers["Origin"]})
                response = conn.getresponse()
                self.assertEqual(response.status, 403)
                response.read()
                conn.request("POST", "/app/close", "{}", headers)
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(json.loads(response.read()), {"ok": True})
                self.assertEqual(stream.read().strip(), b"closed")
                runner.join(timeout=2)
                self.assertFalse(runner.is_alive())
            finally:
                conn.close()
                watcher.close()
                server.close_requested.set()
                server.shutdown()
                runner.join()

    def test_labeling_endpoints_require_auth_and_round_trip(self):
        with tempfile.TemporaryDirectory() as temp:
            image = Path(temp) / "image.png"
            Image.new("RGB", (40, 30)).save(image)
            server = TrainerServer(("127.0.0.1", 0))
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
                self.assertEqual(json.loads(body), {"images": 1, "classes": ["item"], "labels": {"item": 1}, "unchecked": 0, "overlapping": 0, "keypoints": {},
                                                    "examples": {"item": ["image"]}})
                model = Path(temp) / "model.pt"
                model.write_bytes(b"test")
                with patch("aikensa_trainer.processes.watch_job"), patch("aikensa_trainer.autolabel.subprocess.Popen", return_value=Mock(pid=1)):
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
                self.assertEqual(json.loads(body)["projects"], [
                    {"name": "new-project", "path": new_project, "deletable": True}])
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
                status, body = post("/workflows/create", {"project": new_project, "name": "shared detector",
                                                          "task": "detect", "source": str(Path(new_project) / "images")}, headers)
                self.assertEqual(status, 200)
                shared = json.loads(body)
                self.assertEqual(shared["image_count"], 1)
                self.assertTrue((Path(shared["images"]) / "part.png").is_file())
                status, body = post("/projects/image-size", {"source": str(incoming)}, headers)
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body), {"count": 1, "width": 20, "height": 20})
                status, body = post("/projects/image-size", {"source": str(Path(temp) / "missing")}, headers)
                self.assertEqual(status, 400)
                for route, data in (("/runs/detail", {"run": "../x"}), ("/runs/plot", {"run": "missing", "name": "results.png"}),
                                    ("/runs/predict", {"run": "missing", "source": "val", "device": "cpu"}),
                                    ("/runs/prediction", {"run": "missing", "job": "0" * 32}),
                                    ("/runs/prediction-image", {"run": "missing", "job": "0" * 32, "index": 0})):
                    status, body = post(route, {"project": new_project, **data}, headers)
                    self.assertEqual(status, 400, route)
                    self.assertIn("Invalid training run" if route == "/runs/detail" else "not found", json.loads(body)["error"])
                status, body = post("/augment/preview", {"path": str(Path(temp) / "missing"), "effects": []}, headers)
                self.assertEqual(status, 400)
                self.assertIn("existing image or folder", json.loads(body)["error"])
                tiling = {"width": 10, "height": 10, "overlap_percent": 0}
                status, body = post("/projects/import", {"project": workflow["path"], "source": str(incoming),
                                                         "tiling": tiling}, headers)
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body)["tile_count"], 4)
                status, body = post("/classification/import", {"project": workflow["path"], "source": str(incoming),
                                                               "tiling": tiling}, headers)
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body)["count"], 4)
                status, body = post("/projects/import", {"project": workflow["path"], "source": str(incoming),
                                                         "tiling": {**tiling, "width": 0}}, headers)
                self.assertEqual(status, 400)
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
                status, _ = post("/projects/delete", {"project": new_project}, {"Origin": origin})
                self.assertEqual(status, 403)
                self.assertTrue(Path(new_project).is_dir())
                status, body = post("/projects/delete", {"project": new_project}, headers)
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body), {"deleted": new_project})
                self.assertFalse(Path(new_project).exists())
                self.assertTrue((incoming / "part.png").is_file())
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
            server = TrainerServer(("127.0.0.1", 0))
            thread = threading.Thread(target=server.serve_forever)
            thread.start()
            try:
                conn = http.client.HTTPConnection("127.0.0.1", server.server_port)
                conn.request("GET", "/")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                page = response.read()
                self.assertIn(b"Training Studio", page)
                self.assertIn(b'<script src="/training-form.js"></script>', page)
                conn.request("GET", "/training-form.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn("javascript", response.getheader("Content-Type"))
                self.assertIn(b"trainingFormLogic", response.read())
                self.assertIn(b'<script src="/label-autosave.js"></script><script src="/label-replace.js"></script><script src="/labeling.js">', page)
                self.assertIn(b'<script src="/label-selection.js"></script><script src="/label-autosave.js">', page)
                self.assertIn(b'<script src="/training-progress.js"></script></body>', page)
                self.assertIn(b'<script src="/retrain-form.js"></script><script src="/training-progress.js">', page)
                conn.request("GET", "/retrain-form.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn(b"retrainLogic", response.read())
                conn.request("GET", "/training-progress.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn(b"trainingProgressLogic", response.read())
                conn.request("GET", "/label-selection.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn(b"labelSelection", response.read())
                conn.request("GET", "/label-autosave.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn("javascript", response.getheader("Content-Type"))
                self.assertIn(b"labelAutoSaver", response.read())
                conn.request("GET", "/label-replace.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn(b"labelReplacer", response.read())
                self.assertIn(b'<script src="/training-form.js"></script><script src="/run-groups.js"></script>'
                              b'<script src="/run-results.js"></script>', page)
                conn.request("GET", "/run-groups.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn("javascript", response.getheader("Content-Type"))
                self.assertIn(b"runGroupsLogic", response.read())
                self.assertIn(b'<script src="/augmentation-form.js"></script>', page)
                self.assertIn(b'id="augmentationStep"', page)
                conn.request("GET", "/augmentation-form.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn(b"augmentationLogic", response.read())
                conn.request("GET", "/run-results.js")
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertIn(b"runResultsLogic", response.read())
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
