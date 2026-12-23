import json
import subprocess
import sys
import tempfile
import threading
import time
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from aikensa_trainer import app, instance, server, settings, update


class FakeWindow:
    """Records what the app does with its window."""

    def __init__(self, answer=True):
        self.answer, self.scripts, self.urls, self.pages, self.destroyed = answer, [], [], [], 0

    def run_js(self, script):
        self.scripts.append(script)
        return self.answer

    def load_url(self, url):
        self.urls.append(url)

    def load_html(self, page):
        self.pages.append(page)

    def destroy(self):
        self.destroyed += 1


class AppTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        change = patch.object(settings, "SETTINGS_PATH", self.folder / "settings.json")
        change.start()
        self.addCleanup(change.stop)
        self.window = FakeWindow()
        self.app = app.App(self.window)
        self.session = {"port": 5000, "token": "secret", "pid": None}

    def save_session(self, **changes):
        instance.session_path().write_text(json.dumps({**self.session, **changes}), encoding="utf-8")

    def test_loading_page_is_complete_in_both_languages(self):
        self.assertEqual(app.TEXT["en"].keys(), app.TEXT["ja"].keys())
        for language, theme in (("en", "dark"), ("ja", "light")):
            page = app.loading_page(language, theme)
            self.assertNotIn("__", page)
            self.assertIn(f'<body class="{theme}">', page)
            for step in app.STEPS:
                self.assertIn(f'id="{step}"', page)
            for code in ("current", "updated", "local_changes", "no_source", "no_git", "failed"):
                self.assertIn(code, app.TEXT[language])

    def test_running_server_is_shown_without_updating_or_starting(self):
        with patch.object(instance, "running_session", return_value=self.session), \
                patch.object(update, "pull_update") as pull, patch.object(self.app, "watch"), \
                patch.object(app.subprocess, "Popen") as popen:
            self.app.run()
        pull.assert_not_called()
        popen.assert_not_called()
        self.assertEqual(self.window.urls, ["http://127.0.0.1:5000/#secret"])

    def test_start_updates_checks_packages_and_opens_the_server(self):
        with patch.object(instance, "running_session", side_effect=[None, None, self.session]), \
                patch.object(update, "pull_update", return_value="local_changes"), \
                patch.object(update, "missing_packages", return_value=[]), patch.object(self.app, "watch"), \
                patch.object(app.subprocess, "Popen", return_value=Mock(**{"poll.return_value": None})) as popen:
            self.app.run()
        command = popen.call_args.args[0]
        # Workers need a Python with a console on Windows; elsewhere the app's own one is right.
        self.assertEqual(Path(command[0]), Path(sys.executable).with_name("python.exe") if app.WINDOWS else Path(sys.executable))
        self.assertEqual(command[-2:], ["aikensa_trainer.server", "--app"])
        self.assertTrue(self.app.shown)
        self.assertTrue(any('"update","warn"' in script for script in self.window.scripts))

    def test_missing_packages_open_setup_once(self):
        with patch.object(instance, "running_session", return_value=None), \
                patch.object(update, "pull_update", return_value="updated"), \
                patch.object(update, "missing_packages", return_value=["pywebview"]), \
                patch.object(app, "open_setup") as setup:
            self.app.run()
            setup.assert_called_once()
            self.assertEqual(self.window.destroyed, 1)
            again = app.App(FakeWindow(), check_update=False, after_setup=True)
            again.run()
            setup.assert_called_once()
        self.assertEqual(again.window.destroyed, 0)
        self.assertIn("pywebview", again.window.scripts[-1])

    def test_server_that_fails_to_start_is_reported(self):
        with patch.object(instance, "running_session", return_value=None), \
                patch.object(update, "missing_packages", return_value=[]), \
                patch.object(app.subprocess, "Popen", return_value=Mock(**{"poll.return_value": 1})):
            failed = app.App(self.window, check_update=False)
            failed.run()
        self.assertFalse(failed.shown)
        self.assertIn("server.log", self.window.scripts[-1])
        # The X still works on the error screen, and no server is left behind.
        failed.ask_close()
        self.assertEqual(self.window.destroyed, 1)

    def test_x_presses_the_apps_own_close_button(self):
        self.app.session, self.app.shown = self.session, True
        asked = threading.Event()
        with patch.object(self.app, "ask_close", side_effect=asked.set):
            self.assertFalse(self.app.on_closing())
            self.assertTrue(asked.wait(2))
        with patch.object(self.app, "confirm_force") as force:
            self.app.ask_close()
            force.assert_not_called()
        self.assertIn("appClose", self.window.scripts[-1])
        self.assertEqual(self.window.destroyed, 0)  # the page asks first; the server then ends the window
        self.app.finished.set()
        self.assertTrue(self.app.on_closing())

    def test_unresponsive_page_closes_only_after_confirmation(self):
        self.app.session, self.app.shown = self.session, True
        self.window.answer = None
        with patch.object(instance, "request") as request:
            with patch.object(self.app, "confirm_force", return_value=False):
                self.app.ask_close()
            request.assert_not_called()
            self.assertEqual(self.window.destroyed, 0)
            with patch.object(self.app, "confirm_force", return_value=True):
                self.app.ask_close()
            self.assertEqual(request.call_args.args[1], "/app/close")
        self.assertEqual(self.window.destroyed, 1)

    def watch(self, change):
        self.app.session = self.session
        self.save_session()
        thread = threading.Thread(target=self.app.watch)
        thread.start()
        time.sleep(0.5)
        self.assertEqual((self.window.destroyed, self.window.pages), (0, []))
        change()
        thread.join(5)
        self.assertFalse(thread.is_alive())

    def test_window_closes_when_the_server_has_closed(self):
        self.watch(instance.session_path().unlink)
        self.assertEqual((self.window.destroyed, self.window.pages), (1, []))

    def test_dead_server_is_reported_and_the_window_stays(self):
        self.app.process = Mock(**{"poll.return_value": None})
        self.watch(lambda: self.app.process.poll.configure_mock(return_value=1))
        self.assertEqual((self.window.destroyed, len(self.window.pages)), (0, 1))
        self.assertIn("stopped unexpectedly", self.window.scripts[-1])

    def test_second_window_is_refused_while_one_is_open(self):
        from filelock import FileLock

        with FileLock(self.folder / "window.lock"), patch.object(app, "focus_window", return_value=True) as focus:
            self.assertEqual(app.main([]), 0)
        focus.assert_called_once_with(self.folder / "window.json")
        self.assertFalse(app.focus_window(self.folder / "window.json", wait=0))

    def test_linux_second_start_asks_the_open_window_to_come_forward(self):
        request = self.folder / "window.show"
        with patch.object(app, "WINDOWS", False):
            self.assertFalse(app.focus_window(self.folder / "window.json", wait=0))
            self.assertFalse(request.exists())
            self.window.restore = Mock()
            self.app.session = self.session
            self.save_session()
            with patch.object(self.app, "server_alive", return_value=True):
                watcher = threading.Thread(target=self.app.watch, daemon=True)
                watcher.start()
                self.assertTrue(app.focus_window(self.folder / "window.json"))
                self.app.finished.set()
                watcher.join(5)
        self.window.restore.assert_called_once_with()

    def test_linux_setup_opens_in_a_terminal_or_is_explained(self):
        with patch.object(app, "WINDOWS", False), patch.object(app.subprocess, "Popen") as start:
            with patch.object(app.shutil, "which", side_effect=lambda name: name == "konsole"):
                self.assertTrue(app.open_setup())
            self.assertEqual(start.call_args.args[0][:3], ["konsole", "-e", "bash"])
            with patch.object(app.shutil, "which", return_value=None):
                self.assertFalse(app.open_setup())
                with patch.object(instance, "running_session", return_value=None), \
                        patch.object(update, "missing_packages", return_value=["sahi"]):
                    app.App(self.window, check_update=False).run()
        self.assertEqual(self.window.destroyed, 0)
        self.assertIn("sahi", self.window.scripts[-1])

    def test_questions_in_the_windows_window_can_take_typed_text(self):
        box = Mock(return_value="HOLE")
        forms = Mock(DialogResult=types.SimpleNamespace(OK=1))
        forms.MessageBox.Show.return_value = 1
        modules = {"clr": Mock(), "System": types.SimpleNamespace(Action=lambda action: action), "System.Windows": Mock(),
                   "System.Windows.Forms": forms, "Microsoft": Mock(),
                   "Microsoft.VisualBasic": types.SimpleNamespace(Interaction=types.SimpleNamespace(InputBox=box))}
        modules["System"].Windows = types.SimpleNamespace(Forms=forms)
        handlers = []

        class Opening:
            def __iadd__(self, handler):
                handlers.append(handler)
                return self

        core = types.SimpleNamespace(Settings=types.SimpleNamespace(), ScriptDialogOpening=Opening())
        form = types.SimpleNamespace(browser=types.SimpleNamespace(webview=types.SimpleNamespace(CoreWebView2=core)),
                                     Invoke=lambda action: action(), BeginInvoke=lambda action: action(), Activate=Mock())
        box.side_effect = lambda *_: self.assertTrue(form.Activate.called) or box.return_value  # else it can open behind
        with patch.dict(sys.modules, modules):
            app.use_native_dialogs(types.SimpleNamespace(native=form))
            for kind, typed, accepted in (("Prompt", "HOLE", True), ("Prompt", "", False), ("Confirm", None, True)):
                box.return_value = typed
                args = Mock(Kind=kind, Message="New label", DefaultText="item", ResultText=None)
                handlers[0](None, args)
                self.assertEqual((args.Accept.called, args.ResultText), (accepted, typed or None))
                args.GetDeferral.return_value.Complete.assert_called_once_with()

    def test_folder_picker_uses_the_linux_desktop_dialog(self):
        from aikensa_trainer import dialog

        answer = Mock(returncode=0, stdout="/home/me/images\n")
        with patch.object(dialog.os, "name", "posix"), patch.object(dialog.shutil, "which", return_value="/usr/bin/zenity"), \
                patch.object(dialog.subprocess, "run", return_value=answer) as run:
            self.assertEqual(dialog.pick("folder"), "/home/me/images")
            self.assertIn("--directory", run.call_args.args[0])
            dialog.pick("folder", str(self.folder))
            self.assertIn(f"--filename={self.folder}/", run.call_args.args[0])
            dialog.pick("folder", str(self.folder / "gone"))
            self.assertFalse(any("--filename" in part for part in run.call_args.args[0]))
            answer.returncode, answer.stdout = 1, ""
            self.assertEqual(dialog.pick("file"), "")
            self.assertNotIn("--directory", run.call_args.args[0])

    def test_server_keeps_its_port_and_opens_no_browser_for_the_app(self):
        first = server.create_server(False)
        self.addCleanup(first.server_close)
        second = server.create_server(False)
        self.addCleanup(second.server_close)
        self.assertNotEqual(first.server_port, second.server_port)
        with patch.object(server.webbrowser, "open") as browser:
            first.open_view()
            time.sleep(0.1)
        browser.assert_not_called()

    def test_saved_session_is_validated(self):
        self.assertIsNone(instance.read_session())
        self.save_session()
        self.assertEqual(instance.read_session(), self.session)
        self.save_session(pid=12)
        self.assertEqual(instance.read_session()["pid"], 12)
        for changes in ({"port": "5000"}, {"port": 0}, {"token": None}):
            self.save_session(**changes)
            self.assertIsNone(instance.read_session())


class UpdateTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()

    def git(self, folder, *args):
        subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.com", *args], cwd=folder,
                       check=True, capture_output=True)

    def commit(self, name):
        (self.source / name).write_text(name)
        self.git(self.source, "add", ".")
        self.git(self.source, "commit", "-m", name)

    def test_only_a_clean_checkout_of_the_expected_source_is_updated(self):
        self.source, clone = self.root / "source", self.root / "clone"
        self.source.mkdir()
        self.assertEqual(update.pull_update(self.source), "no_source")
        self.git(self.source, "init", "-b", "main")
        self.commit("one")
        self.git(self.root, "clone", str(self.source), str(clone))
        self.assertEqual(update.pull_update(clone), "no_source")
        with patch.object(update, "REMOTES", {str(self.source)}):
            self.assertEqual(update.pull_update(clone), "current")
            self.commit("two")
            self.assertEqual(update.pull_update(clone), "updated")
            self.assertTrue((clone / "two").is_file())
            self.commit("three")
            (clone / "mine").write_text("local")
            self.assertEqual(update.pull_update(clone), "local_changes")
            self.assertFalse((clone / "three").exists())
            (clone / "mine").unlink()
            self.git(clone, "commit", "--allow-empty", "-m", "diverged")
            self.assertEqual(update.pull_update(clone), "failed")
        with patch.object(update.subprocess, "run", side_effect=FileNotFoundError):
            self.assertEqual(update.pull_update(clone), "no_git")

    def test_missing_packages_ignores_newer_versions(self):
        path = self.root / "requirements.txt"
        path.write_text("# comment\nnew>=1,<2\nold>=5\nclip @ git+https://example.com/clip.git\nabsent\n")
        versions = {"new": "9.0", "old": "4.9", "clip": "1.0", "torch": "2.7", "torchvision": "0.22"}

        def version(name):
            if name not in versions:
                raise update.PackageNotFoundError(name)
            return versions[name]

        with patch.object(update, "version", version):
            self.assertEqual(update.missing_packages(path), ["old", "absent"])
            del versions["torch"]
            self.assertIn("torch", update.missing_packages(path))


if __name__ == "__main__":
    unittest.main()
