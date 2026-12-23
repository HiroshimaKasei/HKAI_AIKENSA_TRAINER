"""Use the Results page in the real app window: export a model with one click, and check that the page stays still.

    python aikensa_trainer/tests/page_check.py

Runs on Windows (WebView2) and on Ubuntu (WebKitGTK; needs a display). A made-up project with finished trainings
is created in a temporary folder. On Ubuntu the export goes to the download folder set for the desktop, here
~/ダウンロード in a temporary home, as on a Japanese installation.
"""

import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import traceback
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LINUX = os.name != "nt"
SERVER = ("import sys; from pathlib import Path; from aikensa_trainer import model_export, server\n"
          "if sys.argv[1]: model_export.downloads_folder = lambda: Path(sys.argv[1])\n"
          "server.main(browser=False)")


def make_run(task, run_id, epochs, status="completed"):
    from PIL import Image

    folder = Path(task) / ".aikensa" / "runs" / run_id
    weights, images = folder / "output" / "weights", folder / "dataset" / "images" / "val"
    weights.mkdir(parents=True)
    images.mkdir(parents=True)
    for name in ("last", "best"):
        with zipfile.ZipFile(weights / f"{name}.pt", "w") as archive:
            archive.writestr("data.pkl", f"{name} of {run_id}")
    (folder / "output" / "results.csv").write_text("epoch,metrics/precision(B),metrics/mAP50-95(B)\n" + "".join(
        f"{n},{n / 20},{n / 25}\n" for n in range(1, epochs + 1)))
    Image.new("RGB", (1200, 600), (240, 240, 240)).save(folder / "output" / "results.png")
    Image.new("RGB", (600, 600), (200, 220, 240)).save(folder / "output" / "confusion_matrix.png")
    names = [f"{n:02d}.png" for n in range(40)]
    for name in names:
        Image.new("RGB", (640, 200), (90, 90, 90)).save(images / name)
    dataset = folder / "dataset" / "dataset.yaml"
    dataset.write_text(json.dumps({"path": str(folder / "dataset"), "train": "images/val", "val": "images/val", "names": {"0": "CLIP"}}))
    (folder / "job.json").write_text(json.dumps({"id": run_id, "task": "detect", "status": status, "model": "yolo26n.pt", "epochs": 20,
                                                 "imgsz": 640, "batch": 2, "device": "cpu", "dataset": str(dataset)}))
    job = folder / "inference" / ("a" * 32)
    job.mkdir(parents=True)
    (job / "images.json").write_text(json.dumps([{"path": str(images / name)} for name in names]))
    (job / "results.json").write_text(json.dumps([{"index": n, "name": name, "path": str(images / name), "width": 640, "height": 200, "ms": 5,
                                                   "boxes": [{"cls": 0, "conf": 0.9, "box": [10, 10, 60, 60]}]} for n, name in enumerate(names)]))
    (job / "job.json").write_text(json.dumps({"id": "a" * 32, "task": "detect", "status": "completed", "source": "val", "total": 40, "processed": 40,
                                              "available": 40, "classes": ["CLIP"], "confidence_floor": 0.05, "created": "2026-12-22T01:00:00+00:00"}))
    return folder


def steps(window, project, task, live, downloads):
    def page(body, wait=30):
        """Run an async function body in the page and return its result."""
        window.run_js("window.checkResult=null;(async()=>{%s})().then(value=>window.checkResult=JSON.stringify({value}),"
                      "error=>window.checkResult=JSON.stringify({error:String(error)}))" % body)
        end = time.monotonic() + wait
        while time.monotonic() < end:
            # Not evaluate_js: it needs eval, which the page's security policy forbids and WebKitGTK then refuses.
            answer = window.run_js("window.checkResult")
            while isinstance(answer, str):  # WebView2 returns the text as JSON once more
                answer = json.loads(answer or "null")
            if answer is not None:  # {} is an answer too: nothing was returned
                assert "error" not in answer, answer["error"]
                return answer.get("value")
            time.sleep(0.1)
        raise AssertionError("The page did not answer: " + body[:80])

    page("for(let i=0;i<100&&!(window.runResults&&window.trainingProgress);i++)await new Promise(r=>setTimeout(r,100));"
         f"if(!window.runResults)throw Error('scripts missing');$('en').click();await openProject({json.dumps(project)});"
         "const sel=$('workflowSelect');sel.value=" + json.dumps(task) + ";sel.dispatchEvent(new Event('change'));"
         "for(let i=0;i<60&&!(currentWorkflow&&!scopeBusy);i++)await new Promise(r=>setTimeout(r,100));"
         "await navigateTo('results');for(let i=0;i<60&&!document.querySelector('[data-action=export]');i++)await new Promise(r=>setTimeout(r,100));"
         "await new Promise(r=>setTimeout(r,1500));"
         "window.top_=q=>Math.round(document.querySelector(q).getBoundingClientRect().top)")
    place = "[scrollY,top_('[data-action=export]'),top_('#runCompare'),document.documentElement.scrollHeight]"
    before = page(f"return {place}")

    name = page("document.querySelector('[data-action=export]').click();"
                "for(let i=0;i<60&&$('toast').classList.contains('hidden');i++)await new Promise(r=>setTimeout(r,100));return $('toast').innerText")
    exported = sorted(path.name for path in downloads.iterdir())
    print("Exported:", exported, "|", name.replace("\n", " "))
    assert len(exported) == 1 and exported[0].startswith("828XXW0X0P_Clips_2026-12-2"), exported
    with zipfile.ZipFile(downloads / exported[0]) as archive:
        assert archive.read("data.pkl").startswith(b"last of"), "not last.pt"
    if LINUX:
        assert downloads.name == "ダウンロード"
        assert (downloads / exported[0]).stat().st_mode & 0o044 == 0o044, "other users cannot read the file"
    assert page(f"return {place}") == before, "exporting moved the page"

    # A training in another row goes on while the user reads.
    for epoch in range(4, 7):
        with (live / "output" / "results.csv").open("a") as stream:
            stream.write(f"{epoch},{epoch / 20},{epoch / 25}\n")
        page("await refreshRuns();await new Promise(r=>setTimeout(r,500))")
        assert page(f"return {place}") == before, "a running training moved the page"

    # Open a run, then do everything that used to rebuild or move the page.
    opened = page("document.querySelector('[data-action=view]').click();"
                  "for(let i=0;i<60&&!document.querySelector('#runPlot img');i++)await new Promise(r=>setTimeout(r,100));"
                  "await new Promise(r=>setTimeout(r,300));return [scrollY,top_('#runHead'),top_('#tryModel')]")
    assert opened[0] == 0 and opened[1] >= 40, f"the run's heading is not in view: {opened}"
    here = "[scrollY,top_('#runHead'),top_('#tryModel')]"
    assert page("$('trySource_train')&&$('trySource_train').click();await new Promise(r=>setTimeout(r,300));"
                f"if(!document.querySelector('#runPlot img'))throw Error('plot lost');return {here}") == opened
    assert page("$('tryPrevious').value='" + "a" * 32 + "';$('tryPrevious').dispatchEvent(new Event('change'));"
                "for(let i=0;i<60&&!document.querySelector('.try-item');i++)await new Promise(r=>setTimeout(r,100));"
                f"await new Promise(r=>setTimeout(r,500));return {here}") == opened, "showing predictions moved the page"
    assert page(f"$('runExport').click();await new Promise(r=>setTimeout(r,1000));return {here}") == opened, "exporting moved the run"
    assert page("$('runBack').click();await new Promise(r=>setTimeout(r,300));"
                "return [$('runsView').classList.contains('hidden'),$('runDetail').classList.contains('hidden')]") == [False, True]
    print("The page stayed still.")


def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as data:
        data = Path(data).resolve()
        home, config, downloads = data / "home", data / "config", data / ("home/ダウンロード" if LINUX else "downloads")
        for folder in (home, config, *([] if LINUX else [downloads])):
            folder.mkdir(parents=True)
        (config / "user-dirs.dirs").write_text('XDG_DOWNLOAD_DIR="$HOME/ダウンロード"\n', encoding="utf-8")
        environment = {**os.environ, "LOCALAPPDATA": str(data / "app"), "PYTHONPATH": str(ROOT), "PYTHONUTF8": "1"}
        if LINUX:
            environment.update(HOME=str(home), XDG_CONFIG_HOME=str(config))
        os.environ["LOCALAPPDATA"] = str(data / "app")
        sys.path.insert(0, str(ROOT))
        sys.stdout.reconfigure(encoding="utf-8")
        import webview

        from aikensa_trainer import app, instance
        from aikensa_trainer.projects import create_project, create_workflow

        if LINUX:
            assert app.webkit_available(), "WebKitGTK is missing"
        project = create_project(str(data), "828XXW0X0P")["project"]
        task = create_workflow(project, "Clips", "detect")["path"]
        make_run(task, "20261221-010000-aaaaaaaa", 20)
        make_run(task, "20261222-010000-bbbbbbbb", 12)
        live = make_run(task, "20261220-010000-cccccccc", 3, status="running")
        server = subprocess.Popen([sys.executable, "-c", SERVER, "" if LINUX else str(downloads)], cwd=ROOT, env=environment,
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        result = []

        def check(window):
            try:
                window.events.loaded.wait(30)
                steps(window, project, task, live, downloads)
                result.append(True)
            except Exception:
                traceback.print_exc()
            finally:
                window.destroy()

        try:
            end = time.monotonic() + 60
            while instance.running_session() is None:
                assert time.monotonic() < end and server.poll() is None, "the server did not start"
                time.sleep(0.2)
            session = instance.running_session()
            window = webview.create_window("AIKENSA Trainer check", f"http://127.0.0.1:{session['port']}/#{session['token']}",
                                           width=1366, height=768)
            threading.Timer(150, lambda: result or os._exit(3)).start()
            webview.start(check, window, gui="gtk" if LINUX else "edgechromium",
                          private_mode=False, storage_path=str(data / "webview"))  # as in the app: the page needs its storage
        finally:
            if instance.read_session():
                instance.request(instance.read_session(), "/app/close", timeout=5)
            try:
                server.wait(20)
            except subprocess.TimeoutExpired:
                server.kill()
        return 0 if result else 1


if __name__ == "__main__":
    code = main()
    sys.stdout.flush()
    os._exit(code)
