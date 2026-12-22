"""Open the real app window, wait until the page is ready, then close it. Used on Ubuntu, where it needs a display.

    python aikensa_trainer/tests/window_check.py

Settings and logs go to a temporary folder.
"""

import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as data:
        environment = {**os.environ, "LOCALAPPDATA": data, "PYTHONPATH": str(ROOT)}
        os.environ["LOCALAPPDATA"] = data
        sys.path.insert(0, str(ROOT))
        from aikensa_trainer import instance, settings

        logs = settings.data_folder() / "logs"
        app = subprocess.Popen([sys.executable, "-m", "aikensa_trainer.app", "--no-update", "--after-setup"],
                               cwd=ROOT, env=environment)
        try:
            deadline, ready = time.monotonic() + 120, False
            while time.monotonic() < deadline and app.poll() is None and not ready:
                log = logs / "server.log"
                # The page asks for the settings itself once its scripts run in the window.
                ready = log.is_file() and "/app/watch" in log.read_text(encoding="utf-8", errors="replace")
                time.sleep(0.5)
            if ready:
                time.sleep(2)
                assert app.poll() is None, "the window closed by itself"
                instance.request(instance.read_session(), "/app/close", timeout=5)
                assert app.wait(30) == 0, "the window did not close cleanly"
                print("The window opened, showed the app and closed.")
                return 0
            print("The window did not show the app.")
            return 1
        finally:
            if app.poll() is None:
                app.kill()
            for name in ("app.log", "server.log"):
                if (logs / name).is_file():
                    print(f"---- {name}", (logs / name).read_text(encoding="utf-8", errors="replace")[-4000:], sep="\n")


if __name__ == "__main__":
    sys.exit(main())
