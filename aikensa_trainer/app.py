"""Desktop window of AIKENSA Trainer: pywebview on Microsoft Edge WebView2 (Windows) or WebKitGTK (Ubuntu).

    pythonw -m aikensa_trainer.app      (Windows)
    python -m aikensa_trainer.app       (Ubuntu; ./aikensa-trainer.sh does this)

Opens the window with a loading page at once, updates a clean checkout, starts the server as a
hidden process and then shows the app. Training belongs to the server, so a failing window does not
end it: the next start connects to the running server again.
"""

import ctypes
import html
import json
import logging
import os
import shutil
import signal
import subprocess
import sys
import threading
import time
from ctypes import wintypes
from pathlib import Path

import psutil
from filelock import FileLock, Timeout

from aikensa_trainer import instance, settings, update

TITLE = "AIKENSA Trainer"
APP_ID = "HiroshimaKasei.AIKENSATrainer"
PACKAGE = Path(__file__).parent
ICON = PACKAGE / "favicon.ico"
WINDOWS = os.name == "nt"
SETUP = update.ROOT / ("Run AIKENSA Trainer.bat" if WINDOWS else "aikensa-trainer.sh")
STEPS = ("update", "packages", "server")
START_SECONDS = 90
TEXT = {
    "en": {
        "starting": "Starting…", "update": "Update", "packages": "Program packages", "server": "AIKENSA Trainer",
        "checking": "Checking for a new version…", "current": "Up to date", "updated": "New version installed",
        "local_changes": "Not updated: files were changed on this PC", "no_source": "Not updated: no update source",
        "no_git": "Not updated: Git is not installed", "failed": "Not updated: starting the installed version",
        "skipped": "Not checked", "running": "Already running", "ready": "Ready", "start": "Starting…",
        "installing": "Installing in the setup window…",
        "setup_failed": "Some program packages are still missing: {detail}\nCheck the internet connection, then run \"{setup}\".",
        "start_failed": "AIKENSA Trainer could not start.\nDetails: {detail}",
        "stopped": "AIKENSA Trainer stopped unexpectedly. Running jobs have ended.\nClose this window and start it again.\nDetails: {detail}",
        "no_webview": "Microsoft Edge WebView2 Runtime is required. Install it from Microsoft, then start AIKENSA Trainer again.",
        "force": "The window is not responding.\n\nClose AIKENSA Trainer anyway? Running jobs will stop and unsaved edits will be discarded.",
    },
    "ja": {
        "starting": "起動しています…", "update": "更新", "packages": "プログラム部品", "server": "AIKENSA Trainer",
        "checking": "新しいバージョンを確認中…", "current": "最新です", "updated": "新しいバージョンをインストールしました",
        "local_changes": "更新なし: この PC でファイルが変更されています", "no_source": "更新なし: 更新元がありません",
        "no_git": "更新なし: Git がインストールされていません", "failed": "更新なし: インストール済みのバージョンを起動します",
        "skipped": "確認していません", "running": "起動済み", "ready": "準備完了", "start": "起動中…",
        "installing": "セットアップ画面でインストール中…",
        "setup_failed": "不足しているプログラム部品があります: {detail}\nインターネット接続を確認し、「{setup}」を実行してください。",
        "start_failed": "AIKENSA Trainer を起動できませんでした。\n詳細: {detail}",
        "stopped": "AIKENSA Trainer が予期せず停止しました。実行中の処理は終了しています。\nこのウィンドウを閉じて、もう一度起動してください。\n詳細: {detail}",
        "no_webview": "Microsoft Edge WebView2 ランタイムが必要です。Microsoft からインストールし、AIKENSA Trainer をもう一度起動してください。",
        "force": "ウィンドウが応答していません。\n\nAIKENSA Trainer を終了しますか？ 実行中の処理は停止し、未保存の変更は破棄されます。",
    },
}
log = logging.getLogger(__name__)


def data_folder():
    return settings.SETTINGS_PATH.parent


def preferences():
    try:
        saved = settings.load_settings()
    except (OSError, ValueError):
        saved = {}
    return saved.get("language", "en"), saved.get("theme", "dark")


def loading_page(language, theme):
    text = TEXT[language]
    steps = "".join(f'<li id="{step}"><i></i><span>{html.escape(text[step])}</span><small></small></li>' for step in STEPS)
    page = (PACKAGE / "loading.html").read_text(encoding="utf-8")
    for key, value in {"THEME": theme, "LOGO": (PACKAGE / "favicon.svg").read_text(encoding="utf-8"),
                       "STARTING": html.escape(text["starting"]), "STEPS": steps}.items():
        page = page.replace(f"__{key}__", value)
    return page


# ---- One window per user ----
def _user32():
    user32 = ctypes.WinDLL("user32")
    for name in ("IsWindow", "IsIconic", "SetForegroundWindow"):
        getattr(user32, name).argtypes = [wintypes.HWND]
    user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
    user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
    user32.MessageBoxW.argtypes = [wintypes.HWND, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.UINT]
    return user32


def focus_window(path, wait=5):
    """Bring the window that is already open to the front. It may still be starting, so wait briefly."""
    if not WINDOWS:
        return request_window(path.with_name("window.show"), wait)
    user32 = _user32()
    deadline = time.monotonic() + wait
    while True:
        try:
            saved = json.loads(path.read_text(encoding="utf-8"))
            handle, pid = int(saved["window"]), int(saved["pid"])
            owner = wintypes.DWORD()
            user32.GetWindowThreadProcessId(handle, ctypes.byref(owner))
            if user32.IsWindow(handle) and owner.value == pid:
                if user32.IsIconic(handle):
                    user32.ShowWindow(handle, 9)  # SW_RESTORE
                user32.SetForegroundWindow(handle)
                return True
        except (OSError, ValueError, KeyError, TypeError):
            pass
        if time.monotonic() >= deadline:
            return False
        time.sleep(0.1)


def request_window(request, wait):
    """Linux has no common way to raise another program's window, so ask the running app to do it."""
    request.touch()
    deadline = time.monotonic() + wait
    while request.exists():
        if time.monotonic() >= deadline:
            request.unlink(missing_ok=True)
            return False
        time.sleep(0.1)
    return True


# Terminal programs and how each takes a command, Ubuntu's own first.
TERMINALS = (("gnome-terminal", "--"), ("ptyxis", "--"), ("konsole", "-e"), ("xfce4-terminal", "-x"),
             ("x-terminal-emulator", "-e"), ("xterm", "-e"))


def open_setup():
    """Install missing packages in a visible console, which starts the app again afterwards.

    Returns False when there is no terminal program to show it in (Linux only)."""
    if not WINDOWS:
        for name, option in TERMINALS:
            if shutil.which(name):
                subprocess.Popen([name, option, "bash", str(SETUP), "--setup"], cwd=update.ROOT, start_new_session=True)
                return True
        return False
    subprocess.Popen(f'cmd.exe /s /c ""{SETUP}""', cwd=update.ROOT,
                     creationflags=getattr(subprocess, "CREATE_NEW_CONSOLE", 0))
    return True


class App:
    def __init__(self, window, *, check_update=True, after_setup=False):
        self.window = window
        self.check_update = check_update
        self.after_setup = after_setup
        self.language, _ = preferences()
        self.session = None      # the server this window shows
        self.process = None      # the server process, when this window started it
        self.shown = False       # the app's own page has been opened
        self.closing = threading.Event()   # the user closed the window while it was starting
        self.finished = threading.Event()  # the window may really close now
        self.asking = threading.Lock()

    def text(self, key, **values):
        return TEXT[self.language][key].format(**values) if values else TEXT[self.language][key]

    # ---- Window helpers ----
    def step(self, name, state, note=""):
        self.window.run_js(f"setStep({json.dumps(name)},{json.dumps(state)},{json.dumps(note)})")

    def fail(self, key, name="server", **values):
        self.step(name, "failed")
        self.window.run_js(f"showError({json.dumps(self.text(key, **values))})")

    def quit(self):
        if not self.finished.is_set():
            self.finished.set()
            self.window.destroy()

    # ---- Start ----
    def run(self):
        try:
            self.start()
        except Exception as exc:  # shown in the window: there is no console
            log.exception("The app could not start")
            if not self.closing.is_set():
                self.fail("start_failed", detail=f"{exc}\n{data_folder() / 'logs'}")

    def start(self):
        session = instance.running_session()
        if session is not None:
            for name in STEPS:
                self.step(name, "done", self.text("running") if name == "server" else "")
        else:
            self.prepare()
            if self.closing.is_set():
                return
            missing = update.missing_packages()
            if missing and self.after_setup:
                self.fail("setup_failed", "packages", detail=", ".join(missing), setup=SETUP.name)
                return
            if missing:
                self.step("packages", "running", self.text("installing"))
                if open_setup() is False:  # no terminal program to show the installation in
                    self.fail("setup_failed", "packages", detail=", ".join(missing), setup=SETUP.name)
                    return
                self.quit()
                return
            self.step("packages", "done")
            self.step("server", "running", self.text("start"))
            session = self.start_server()
            if session is None:
                if not self.closing.is_set():
                    self.fail("start_failed", detail=data_folder() / "logs" / "server.log")
                return
            self.step("server", "done", self.text("ready"))
        if self.closing.is_set():
            return
        self.session = session
        self.window.load_url(f"http://127.0.0.1:{session['port']}/#{session['token']}")
        self.shown = True
        self.watch()

    def prepare(self):
        if not self.check_update:
            self.step("update", "done", self.text("skipped"))
            return
        self.step("update", "running", self.text("checking"))
        result = update.pull_update()
        self.step("update", "done" if result in ("current", "updated") else "warn", self.text(result))

    def start_server(self):
        """Start the hidden server and wait until it answers. A server that is still closing is waited for."""
        logs = data_folder() / "logs"
        logs.mkdir(parents=True, exist_ok=True)
        # The window runs without a console; workers need python.exe, not pythonw.exe.
        python = Path(sys.executable).with_name("python.exe") if WINDOWS else sys.executable
        deadline = time.monotonic() + START_SECONDS
        while time.monotonic() < deadline and not self.closing.is_set():
            with (logs / "server.log").open("w", encoding="utf-8") as stream:
                self.process = subprocess.Popen(
                    [str(python), "-u", "-m", "aikensa_trainer.server", "--app"], cwd=update.ROOT,
                    stdin=subprocess.DEVNULL, stdout=stream, stderr=subprocess.STDOUT,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            while self.process.poll() is None and time.monotonic() < deadline and not self.closing.is_set():
                session = instance.running_session()
                if session is not None:
                    return session
                time.sleep(0.2)
            if self.process.poll():
                return None
            # Exit code 0: another server holds the lock. It is either ready now or about to end.
            session = instance.running_session()
            if session is not None:
                return session
            time.sleep(0.5)
        return None

    # ---- While the app is open ----
    def server_alive(self):
        if self.process is not None and self.process.poll() is None:
            return True
        pid = self.session["pid"]
        if pid is None:  # a server from before process ids were saved
            return self.process is None
        return psutil.pid_exists(pid)

    def watch(self):
        """Close the window once the server has finished closing; report a server that died."""
        request = data_folder() / "window.show"
        while not self.finished.wait(0.3):
            if not WINDOWS and request.exists():
                request.unlink(missing_ok=True)
                self.window.restore()
            current = instance.read_session()
            if current is None or current["token"] != self.session["token"]:
                self.quit()
            elif not self.server_alive():
                time.sleep(0.5)  # a normal close removes the session file at the very end
                if instance.read_session() is None:
                    self.quit()
                    return
                log.error("The server stopped unexpectedly")
                self.shown = False
                self.closing.set()
                self.window.load_html(loading_page(*preferences()))
                self.fail("stopped", detail=data_folder() / "logs" / "server.log")
                return

    # ---- Close ----
    def on_closing(self):
        """The window's X does the same as the app's own Close button, including its questions."""
        if self.finished.is_set():
            return True
        # The page cannot answer while this handler blocks the window, so ask from another thread.
        threading.Thread(target=self.ask_close, daemon=True).start()
        return False

    def ask_close(self):
        if not self.asking.acquire(blocking=False):
            return
        try:
            if not self.shown:
                self.closing.set()
                self.quit()
            elif not self.click_close() and self.confirm_force():
                self.stop_server()
                self.quit()
        finally:
            self.asking.release()

    def click_close(self, wait=4):
        """Press Close in the page. False when the page does not react."""
        answer = []
        script = ("(()=>{const button=document.getElementById('appClose');if(!button)return false;"
                  "setTimeout(()=>button.click(),0);return true})()")
        caller = threading.Thread(target=lambda: answer.append(self.window.run_js(script)), daemon=True)
        caller.start()
        caller.join(wait)
        return bool(answer and answer[0])

    def confirm_force(self):
        if not WINDOWS:
            return self.window.create_confirmation_dialog(TITLE, self.text("force"))
        # MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2 | MB_SETFOREGROUND | MB_TOPMOST; IDYES is 6
        return _user32().MessageBoxW(None, self.text("force"), TITLE, 0x4 | 0x30 | 0x100 | 0x10000 | 0x40000) == 6

    def stop_server(self):
        """Close the server through its own endpoint; end a server this window started if that fails."""
        session = self.session or instance.running_session()
        if session is not None:
            instance.request(session, "/app/close", timeout=5)
        if self.process is None:
            return
        try:
            self.process.wait(timeout=15)
        except subprocess.TimeoutExpired:
            try:
                root = psutil.Process(self.process.pid)
                for item in [*root.children(recursive=True), root]:
                    item.kill()
            except psutil.NoSuchProcess:
                pass

    def finish(self):
        # Closed while starting: do not leave a server behind that no window shows.
        if not self.shown and self.process is not None and self.process.poll() is None:
            self.stop_server()


def use_native_dialogs(window):
    """Show the page's questions as Windows message boxes instead of "127.0.0.1 says"."""
    import clr  # provided by pythonnet, after pywebview has loaded it
    from System import Action
    import System.Windows.Forms as forms

    clr.AddReference("Microsoft.VisualBasic")
    from Microsoft.VisualBasic import Interaction

    form = window.native

    def opening(_, args):
        deferral = args.GetDeferral()

        def show():
            try:
                kind = str(args.Kind)
                if kind == "Prompt":  # a question that needs typed text, such as "New label…"
                    form.Activate()  # the text box belongs to the active window; otherwise it could open behind this one
                    typed = Interaction.InputBox(args.Message or "", TITLE, args.DefaultText or "", -1, -1)
                    if typed:
                        args.ResultText = typed
                        args.Accept()
                    return
                question = kind in ("Confirm", "Beforeunload")
                answer = forms.MessageBox.Show(
                    form, args.Message or TITLE, TITLE,
                    forms.MessageBoxButtons.OKCancel if question else forms.MessageBoxButtons.OK,
                    forms.MessageBoxIcon.Question if question else forms.MessageBoxIcon.Information)
                if answer == forms.DialogResult.OK:
                    args.Accept()
            finally:
                deferral.Complete()

        form.BeginInvoke(Action(show))

    def apply():
        core = form.browser.webview.CoreWebView2
        core.Settings.AreDefaultScriptDialogsEnabled = False
        core.ScriptDialogOpening += opening

    form.Invoke(Action(apply))


def webkit_available():
    """Whether this Python sees Ubuntu's GTK and WebKit packages (apt, not pip)."""
    # The NVIDIA driver and WebKit's newer renderer can leave the window blank; the older path works.
    os.environ.setdefault("WEBKIT_DISABLE_DMABUF_RENDERER", "1")
    try:
        import gi

        gi.require_version("GLib", "2.0")
        from gi.repository import GLib

        # The name of the menu entry's file: it lets the desktop show the app's own icon for the window.
        GLib.set_prgname("aikensa-trainer")
        gi.require_version("Gtk", "3.0")
        gi.require_version("WebKit2", "4.1")
    except (ImportError, ValueError):
        return False
    return True


def linux_icon(folder):
    """GTK does not read every .ico file, so give it a PNG."""
    from PIL import Image

    path = folder / "icon.png"
    with Image.open(ICON) as icon:
        icon.convert("RGBA").save(path)
    return str(path)


def main(argv=None):
    arguments = sys.argv[1:] if argv is None else argv
    if not WINDOWS and threading.current_thread() is threading.main_thread():
        # Closing the terminal the app was started from must not end it and a running training without a question.
        signal.signal(signal.SIGHUP, signal.SIG_IGN)
    folder = data_folder()
    (folder / "logs").mkdir(parents=True, exist_ok=True)
    window_file = folder / "window.json"
    lock = FileLock(folder / "window.lock")
    try:
        lock.acquire(timeout=0)
    except Timeout:
        return 0 if focus_window(window_file) else 1
    try:
        stream = (folder / "logs" / "app.log").open("w", encoding="utf-8", buffering=1)
        if Path(sys.executable).stem.lower() == "pythonw":  # no console to print to
            sys.stdout = sys.stderr = stream
        logging.basicConfig(stream=stream, level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
        try:
            import webview
        except ImportError:
            if "--after-setup" in arguments:
                raise
            return 0 if open_setup() else 1
        if not WINDOWS and not webkit_available():
            if "--after-setup" in arguments or not open_setup():
                raise RuntimeError(f"WebKitGTK is not available to Python. Run {SETUP.name} --setup")
            return 0
        if WINDOWS:
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_ID)
        language, theme = preferences()
        window = webview.create_window(
            TITLE, html=loading_page(language, theme), width=1600, height=900, min_size=(1024, 640), maximized=True,
            background_color="#F4F6F8" if theme == "light" else "#202020", text_select=True)
        app = App(window, check_update="--no-update" not in arguments, after_setup="--after-setup" in arguments)
        window.events.closing += app.on_closing

        def started():
            window.events.shown.wait()
            if not WINDOWS:
                window.events.loaded.wait(15)
                app.run()
                return
            handle = window.native.Handle.ToInt64()
            window_file.write_text(json.dumps({"window": handle, "pid": os.getpid()}), encoding="utf-8")
            if webview.renderer != "edgechromium":
                _user32().MessageBoxW(handle, app.text("no_webview"), TITLE, 0x10)
                app.quit()
                return
            window.events.loaded.wait(15)
            try:
                use_native_dialogs(window)
            except Exception:
                log.exception("The page's own dialogs are used")
            app.run()

        try:
            webview.start(started, gui="edgechromium" if WINDOWS else "gtk", private_mode=False,
                          storage_path=str(folder / "webview"), icon=str(ICON) if WINDOWS else linux_icon(folder))
        finally:
            app.finished.set()
            app.finish()
            window_file.unlink(missing_ok=True)
        return 0
    finally:
        lock.release()


if __name__ == "__main__":
    sys.exit(main())
