"""Local, token-protected dataset preparation preview."""

import json
import secrets
import subprocess
import sys
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from aikensa_trainer.dataset import export_labelme, label_summary
from aikensa_trainer import autolabel, autolabel_models, classification, crops, labeling, projects, settings, training

TOKEN = secrets.token_urlsafe(32)
PAGE = Path(__file__).with_name("index.html").read_bytes()
FAVICON = Path(__file__).with_name("favicon.svg").read_bytes()
LABEL_JS = Path(__file__).with_name("labeling.js").read_bytes()
LABEL_CSS = Path(__file__).with_name("labeling.css").read_bytes()
CLASSIFICATION_JS = Path(__file__).with_name("classification.js").read_bytes()
WORKFLOW_JS = Path(__file__).with_name("workflow.js").read_bytes()


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/favicon.svg":
            content, content_type = FAVICON, "image/svg+xml"
        elif self.path == "/labeling.js":
            content, content_type = LABEL_JS, "text/javascript; charset=utf-8"
        elif self.path == "/labeling.css":
            content, content_type = LABEL_CSS, "text/css; charset=utf-8"
        elif self.path == "/classification.js":
            content, content_type = CLASSIFICATION_JS, "text/javascript; charset=utf-8"
        elif self.path == "/workflow.js":
            content, content_type = WORKFLOW_JS, "text/javascript; charset=utf-8"
        elif self.path == "/":
            content, content_type = PAGE, "text/html; charset=utf-8"
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(content)

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_error(400, "Invalid request size")
            return
        limit = 16 * 1024 * 1024 if self.path == "/labels/save" else 16384
        if not 0 < length <= limit:
            self.send_error(400, "Invalid request size")
            return
        request_body = self.rfile.read(length)
        origin = f"http://127.0.0.1:{self.server.server_port}"
        if (self.headers.get("Origin") != origin or
                not secrets.compare_digest(self.headers.get("X-Trainer-Token", ""), TOKEN)):
            self.send_error(403)
            return
        try:
            data = json.loads(request_body)
            if self.path == "/export":
                counts = export_labelme(
                    source=data["source"], destination=data["destination"], task=data["task"],
                    classes=[name.strip() for name in data["classes"].split(",")],
                    keypoints=int(data["keypoints"]), tile_size=int(data["tile_size"]) if data["tile_size"] else None,
                    overlap=float(data["overlap"]))
                body = {"message": "Dataset created.", "counts": counts}
            elif self.path == "/browse":
                if data["kind"] not in {"folder", "file"}:
                    raise ValueError("Invalid browser type")
                result = subprocess.run([sys.executable, "-m", "aikensa_trainer.dialog", data["kind"]],
                                        capture_output=True, text=True, check=True)
                body = {"path": json.loads(result.stdout)}
            elif self.path == "/gpu":
                body = training.gpu_status()
            elif self.path == "/runs":
                body = {"runs": training.runs(data["project"])}
            elif self.path == "/runs/import":
                body = training.import_run(data["project"], data["folder"])
            elif self.path == "/projects/create":
                body = projects.create_project(data["parent"], data["name"])
            elif self.path == "/projects/list":
                body = {"projects": projects.list_projects(data["parent"])}
            elif self.path == "/workflows/list":
                body = {"workflows": projects.list_workflows(data["project"])}
            elif self.path == "/workflows/create":
                body = projects.create_workflow(data["project"], data["name"], data["task"])
            elif self.path == "/workflows/tile":
                body = projects.create_tiled_workflow(data["project"], data["source"], data["name"], data["task"],
                                                      data["width"], data["height"], data["overlap_percent"])
            elif self.path == "/projects/import":
                body = projects.import_images(data["project"], data["source"])
            elif self.path == "/settings/load":
                body = settings.load_settings()
            elif self.path == "/settings/save":
                body = settings.save_settings(data)
            elif self.path == "/labels/folder":
                body = labeling.browse_folder(data["folder"])
            elif self.path == "/labels/open":
                body = labeling.open_image(data["path"])
            elif self.path == "/labels/thumbnail":
                body = labeling.thumbnail(data["path"])
            elif self.path == "/labels/summary":
                body = label_summary(data["folder"], training.project_root(data["project"]) / ".aikensa")
            elif self.path == "/labels/save":
                body = labeling.save_image(data["path"], data["shapes"], data["revision"])
            elif self.path == "/labels/model":
                autolabel_models.prepare(data["model"])
                body = {"ok": True}
            elif self.path == "/labels/predict":
                body = autolabel.start(data)
            elif self.path == "/labels/prediction":
                body = autolabel.read(data["project"], data["id"])
            elif self.path == "/train":
                body = training.start_training(data)
            elif self.path == "/crops/start":
                body = crops.start_crops(data)
            elif self.path == "/crops/list":
                body = {"batches": crops.list_batches(data["project"])}
            elif self.path == "/crops/image":
                body = {"image": crops.item_image(data["project"], data["batch"], data["item"])}
            elif self.path == "/crops/thumbnail":
                body = {"image": crops.item_thumbnail(data["project"], data["batch"], data["item"])}
            elif self.path == "/crops/assign":
                crops.assign(data["project"], data["batch"], data["item"], data["label"])
                body = {"ok": True}
            elif self.path == "/crops/export":
                body = crops.export_classification(data["project"], data["batch"], data["destination"])
            elif self.path == "/classification/import":
                body = classification.import_images(data["project"], data["source"])
            elif self.path == "/classification/assign":
                classification.assign(data["project"], data["batch"], data["item"], data["label"])
                body = {"ok": True}
            elif self.path == "/classification/export":
                body = classification.export_organized(data["project"], data.get("destination", ""))
            elif self.path == "/classification/prepare":
                body = classification.prepare_dataset(
                    data["project"], data["source"], data.get("destination", ""),
                    data["train_percent"], data["val_percent"], data["test_percent"])
            else:
                self.send_error(404)
                return
            status = 200
        except (ValueError, KeyError, TypeError, OSError, ImportError, RuntimeError,
                subprocess.SubprocessError) as exc:
            status, body = 400, {"error": str(exc)}
        payload = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    url = f"http://127.0.0.1:{server.server_port}/#{TOKEN}"
    print(f"AIKENSA Trainer is running on 127.0.0.1:{server.server_port}. "
          "Close this window to stop it.", flush=True)
    threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
