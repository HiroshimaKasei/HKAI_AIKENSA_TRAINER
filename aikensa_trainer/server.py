"""Local, token-protected dataset preparation preview."""

import json
import logging
import os
import secrets
import signal
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image
from filelock import FileLock, Timeout

from aikensa_trainer.dataset import export_labelme, label_summary
from aikensa_trainer import (augmentation, autolabel, autolabel_models, classification, crops, dataset_transfer,
                             import_progress, instance, label_crops, labeling, model_export,
                             processes, projects, relabel, run_results, settings, training)

TOKEN = secrets.token_urlsafe(32)
PREFERRED_PORT = 47615
PROJECT_WRITES = {
    "/export", "/runs/import", "/runs/predict", "/projects/create", "/projects/delete",
    "/workflows/create", "/workflows/tile", "/projects/import",
    "/labels/save", "/labels/predict", "/labels/export-crops", "/labels/infer-crops", "/labels/apply-all",
    "/labels/replace", "/labels/replace-undo",
    "/train", "/crops/start", "/crops/assign", "/crops/export",
    "/classification/import", "/classification/assign", "/classification/export", "/classification/prepare",
    "/classification/import-folders", "/classification/prepare-assigned",
    "/datasets/export", "/datasets/import",
    "/experiments/create", "/runs/experiment", "/runs/delete",
}
PAGE = Path(__file__).with_name("index.html").read_bytes()
FAVICON = Path(__file__).with_name("favicon.svg").read_bytes()
LABEL_JS = Path(__file__).with_name("labeling.js").read_bytes()
LABEL_CSS = Path(__file__).with_name("labeling.css").read_bytes()
CLASSIFICATION_JS = Path(__file__).with_name("classification.js").read_bytes()
WORKFLOW_JS = Path(__file__).with_name("workflow.js").read_bytes()


class TrainerServer(ThreadingHTTPServer):
    # On Windows, address reuse would let two servers share one port.
    allow_reuse_address = os.name != "nt"
    # The page asks for all its files at once. With Python's default of 5 waiting connections, Windows refuses
    # the rest on a busy PC, and the app opens with half of its scripts.
    request_queue_size = 128

    def __init__(self, address, browser=True):
        super().__init__(address, Handler)
        self.browser = browser
        self.close_requested = threading.Event()
        self.views = threading.Condition()
        self.view_count = 0
        self.open_after = 0
        self.project_writes = threading.Lock()
        self.last_folder = ""  # where the next file dialog opens on Ubuntu

    def open_view(self):
        if not self.browser:
            return  # The desktop app shows its own window.
        with self.views:
            if self.view_count or self.close_requested.is_set() or time.monotonic() < self.open_after:
                return
            # Reserve a view while the browser loads and connects its watch request.
            self.open_after = time.monotonic() + 8
        url = f"http://127.0.0.1:{self.server_port}/#{TOKEN}"
        threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()

    def wait_for_views(self):
        with self.views:
            self.views.wait_for(lambda: self.view_count == 0, timeout=1)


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
        elif self.path == "/training-plan.js":
            content = Path(__file__).with_name("training-plan.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/augmentation-form.js":
            content = Path(__file__).with_name("augmentation-form.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/run-groups.js":
            content = Path(__file__).with_name("run-groups.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/run-results.js":
            content = Path(__file__).with_name("run-results.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/retrain-form.js":
            content = Path(__file__).with_name("retrain-form.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/training-progress.js":
            content = Path(__file__).with_name("training-progress.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/label-selection.js":
            content = Path(__file__).with_name("label-selection.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/label-autosave.js":
            content = Path(__file__).with_name("label-autosave.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/label-replace.js":
            content = Path(__file__).with_name("label-replace.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/training-form.js":
            content = Path(__file__).with_name("training-form.js").read_bytes()
            content_type = "text/javascript; charset=utf-8"
        elif self.path == "/ui.css":
            content = Path(__file__).with_name("ui.css").read_bytes()
            content_type = "text/css; charset=utf-8"
        elif self.path == "/":
            content, content_type = PAGE, "text/html; charset=utf-8"
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        # Revalidate on every load so an updated app never runs with stale scripts or styles.
        self.send_header("Cache-Control", "no-cache")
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
        limit = 16 * 1024 * 1024 if self.path in {"/labels/save", "/labels/export-crops", "/labels/replace", "/train", "/classification/assign"} else 16384
        if not 0 < length <= limit:
            self.send_error(400, "Invalid request size")
            return
        request_body = self.rfile.read(length)
        origin = f"http://127.0.0.1:{self.server.server_port}"
        if (self.headers.get("Origin") != origin or
                not secrets.compare_digest(self.headers.get("X-Trainer-Token", ""), TOKEN)):
            self.send_error(403)
            return
        if self.server.close_requested.is_set():
            self.send_error(503, "AIKENSA Trainer is closing")
            return
        project_write = self.path in PROJECT_WRITES
        if project_write:
            self.server.project_writes.acquire()
        try:
            data = json.loads(request_body)
            if self.path == "/app/watch":
                self.watch_app()
                return
            if self.path == "/app/open":
                self.server.open_view()
                body = {"ok": True}
            elif self.path == "/app/close":
                body = {"ok": True}
            elif self.path == "/export":
                counts = export_labelme(
                    source=data["source"], destination=data["destination"], task=data["task"],
                    classes=[name.strip() for name in data["classes"].split(",")],
                    keypoints=int(data["keypoints"]), tile_size=int(data["tile_size"]) if data["tile_size"] else None,
                    overlap=float(data["overlap"]))
                body = {"message": "Dataset created.", "counts": counts}
            elif self.path == "/browse":
                if data["kind"] not in {"folder", "file"}:
                    raise ValueError("Invalid browser type")
                with processes.start_process([sys.executable, "-m", "aikensa_trainer.dialog", data["kind"], self.server.last_folder],
                                             stdout=subprocess.PIPE, text=True) as picker:
                    output, _ = picker.communicate()
                    if picker.returncode:
                        raise subprocess.CalledProcessError(picker.returncode, picker.args)
                    body = {"path": json.loads(output)}
                    if body["path"]:
                        self.server.last_folder = (body["path"] if data["kind"] == "folder"
                                                   else os.path.dirname(body["path"]))
            elif self.path == "/gpu":
                body = training.gpu_status()
            elif self.path == "/runs":
                body = {"runs": training.runs(data["project"])}
            elif self.path == "/models/info":
                body = training.model_info(data["path"])
            elif self.path == "/runs/progress":
                body = training.run_progress(data["project"], data.get("run"))
            elif self.path == "/augment/preview":
                body = augmentation.preview(data)
            elif self.path == "/runs/stop":
                # Not a project write: stopping must not wait behind a long export.
                body = run_results.stop_run(data["project"], data["run"])
            elif self.path == "/runs/delete":
                body = run_results.delete_run(data["project"], data["run"])
            elif self.path == "/runs/histories":
                body = run_results.run_histories(data["project"], data["runs"])
            elif self.path == "/experiments/list":
                body = {"experiments": training.experiments(data["project"])}
            elif self.path == "/experiments/create":
                body = training.create_experiment(data["project"], data["name"])
            elif self.path == "/runs/experiment":
                body = training.move_run(data["project"], data["run"], data["experiment"])
            elif self.path == "/runs/detail":
                body = run_results.run_detail(data["project"], data["run"])
            elif self.path == "/runs/log":
                body = run_results.run_log(data["project"], data["run"])
            elif self.path == "/runs/plot":
                body = run_results.run_plot(data["project"], data["run"], data["name"])
            elif self.path == "/runs/export":
                # Not a project write: an export must not wait behind a long import.
                body = model_export.export_model(data["project"], data["run"])
            elif self.path == "/runs/show-export":
                body = model_export.show_in_folder(data["path"])
            elif self.path == "/runs/export-files":
                body = model_export.export_files(data["project"], data["run"], data["destination"])
            elif self.path == "/runs/predict":
                body = run_results.start_inference(data)
            elif self.path == "/runs/prediction":
                body = run_results.read_inference(data["project"], data["run"], data["job"], data.get("start", 0))
            elif self.path == "/runs/prediction-image":
                body = run_results.inference_image(data["project"], data["run"], data["job"], data["index"])
            elif self.path == "/runs/import":
                body = training.import_run(data["project"], data["folder"], data.get("experiment"))
            elif self.path == "/projects/create":
                body = projects.create_project(data["parent"], data["name"])
            elif self.path == "/projects/list":
                body = {"projects": projects.list_projects(data["parent"])}
            elif self.path == "/projects/delete":
                body = projects.delete_project(data["project"])
            elif self.path == "/workflows/list":
                project = projects.project_entry(data["project"])
                body = {"project": project, "workflows": projects.list_workflows(project["path"])}
            elif self.path == "/workflows/create":
                body = projects.create_workflow(data["project"], data["name"], data["task"], data.get("source"))
            elif self.path == "/workflows/tile":
                body = projects.create_tiled_workflow(data["project"], data["source"], data["name"], data["task"],
                                                      data["width"], data["height"], data["overlap_percent"])
            elif self.path == "/projects/image-size":
                body = projects.source_image_size(data["source"])
            elif self.path == "/projects/import":
                with import_progress.track(data["project"]):
                    body = projects.import_images(data["project"], data["source"], data.get("tiling"),
                                                  data.get("percent", 100))
            elif self.path == "/datasets/export":
                with import_progress.track(data["project"]):
                    body = dataset_transfer.export_dataset(data["project"], data["destination"])
            elif self.path == "/datasets/import":
                with import_progress.track(data["project"]):
                    body = dataset_transfer.import_dataset(data["project"], data["file"])
            elif self.path == "/projects/import-progress":
                # Not a project write: it is read while the import holds that lock.
                body = import_progress.read(data["project"])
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
            elif self.path == "/labels/export-crops":
                body = label_crops.export_image(data)
            elif self.path == "/labels/apply-all":
                body = autolabel.start_apply_all(data)
            elif self.path == "/labels/usage":
                body = relabel.usage(data["project"], data["folder"])
            elif self.path == "/labels/replace":
                body = relabel.replace(data["project"], data["folder"], data["changes"], data.get("only_model") is True,
                                       data.get("images"))
            elif self.path == "/labels/preview":
                body = relabel.preview(data["path"])
            elif self.path == "/labels/replace-undo":
                body = relabel.undo(data["project"], data["id"])
            elif self.path == "/labels/images":
                body = labeling.image_count(data["folder"])
            elif self.path == "/labels/stop":
                # Not a project write: stopping must not wait behind a long request.
                body = autolabel.stop(data["project"], data["id"])
            elif self.path == "/labels/infer-crops":
                body = autolabel.start_crop_export(data)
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
            elif self.path == "/crops/preview":
                body = {"image": crops.item_thumbnail(data["project"], data["batch"], data["item"], (1600, 1200), 85)}
            elif self.path == "/crops/assign":
                crops.assign(data["project"], data["batch"], data["item"], data["label"])
                body = {"ok": True}
            elif self.path == "/crops/export":
                body = crops.export_classification(data["project"], data["batch"], data["destination"])
            elif self.path == "/classification/import":
                with import_progress.track(data["project"]):
                    body = classification.import_images(data["project"], data["source"], data.get("tiling"),
                                                  data.get("percent", 100))
            elif self.path == "/classification/assign":
                if "changes" in data:
                    body = classification.assign_many(data["project"], data["changes"])
                else:
                    classification.assign(data["project"], data["batch"], data["item"], data["label"])
                    body = {"ok": True}
            elif self.path == "/classification/scan":
                body = classification.scan_class_folders(data["folder"], data.get("parent") is True)
            elif self.path == "/classification/import-folders":
                with import_progress.track(data["project"]):
                    body = classification.import_class_folders(data["project"], data["folders"])
            elif self.path == "/classification/summary":
                body = classification.class_summary(data["project"])
            elif self.path == "/classification/prepare-assigned":
                body = classification.prepare_assigned(
                    data["project"], data["train_percent"], data["val_percent"], data["test_percent"])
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
                subprocess.SubprocessError, Image.DecompressionBombError) as exc:
            status, body = 400, {"error": str(exc)}
        except Exception as exc:  # Answer with the error instead of dropping the connection.
            logging.exception("Request %s failed", self.path)
            status, body = 500, {"error": f"{type(exc).__name__}: {exc}"}
        finally:
            if project_write:
                self.server.project_writes.release()
        payload = json.dumps(body).encode("utf-8")
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        finally:
            if self.path == "/app/close" and status == 200:
                self.server.close_requested.set()
                self.server.shutdown()

    def watch_app(self):
        with self.server.views:
            self.server.view_count += 1
            self.server.open_after = 0
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            # A small heartbeat lets the server notice when the tab has been closed.
            while not self.server.close_requested.is_set():
                self.wfile.write(b"\n")
                self.server.close_requested.wait(2)
            self.wfile.write(b"closed\n")
        except OSError:
            pass
        finally:
            with self.server.views:
                self.server.view_count -= 1
                self.server.views.notify_all()


def create_server(browser):
    # The page's remembered choices belong to its address, so keep the same port when it is free.
    try:
        return TrainerServer(("127.0.0.1", PREFERRED_PORT), browser)
    except OSError:
        return TrainerServer(("127.0.0.1", 0), browser)


def _end_like_close():
    """On Ubuntu a logout or `kill` ends the server the way Close does, so no training is left running without it."""
    if os.name == "nt" or threading.current_thread() is not threading.main_thread():
        return

    def stop(*_):
        # A closing terminal can signal twice; the second one must not interrupt the clean-up.
        for name in (signal.SIGTERM, signal.SIGHUP):
            signal.signal(name, signal.SIG_IGN)
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, stop)
    if signal.getsignal(signal.SIGHUP) is not signal.SIG_IGN:
        signal.signal(signal.SIGHUP, stop)


def main(browser=True):
    path = settings.SETTINGS_PATH.with_name("instance.json")
    path.parent.mkdir(parents=True, exist_ok=True)
    lock = FileLock(path.with_suffix(".lock"))
    try:
        lock.acquire(timeout=0)
    except Timeout:
        for _ in range(30):
            if instance.reopen_running_instance():
                return
            time.sleep(0.1)
        print("AIKENSA Trainer is already starting or closing.", flush=True)
        return

    temporary = None
    try:
        processes.initialize()
        _end_like_close()
        with create_server(browser) as server:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as stream:
                temporary = Path(stream.name)
                json.dump({"port": server.server_port, "token": TOKEN, "pid": os.getpid()}, stream)
            os.replace(temporary, path)
            print(f"AIKENSA Trainer is running on 127.0.0.1:{server.server_port}.", flush=True)
            server.open_view()
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
            finally:
                server.close_requested.set()
                server.wait_for_views()
    finally:
        try:
            processes.stop_all()
            path.unlink(missing_ok=True)
            if temporary is not None:
                temporary.unlink(missing_ok=True)
        finally:
            lock.release()


if __name__ == "__main__":
    main(browser="--app" not in sys.argv[1:])
