"""Find the active per-user AIKENSA Trainer server."""

import json
import sys
from http.client import HTTPConnection, HTTPException

from aikensa_trainer import settings


def reopen_running_instance():
    path = settings.SETTINGS_PATH.with_name("instance.json")
    try:
        session = json.loads(path.read_text(encoding="utf-8"))
        port, token = session["port"], session["token"]
        if type(port) is not int or not 0 < port < 65536 or not isinstance(token, str):
            return False
        connection = HTTPConnection("127.0.0.1", port, timeout=1)
        try:
            connection.request("POST", "/app/open", b"{}", {
                "Content-Type": "application/json", "Origin": f"http://127.0.0.1:{port}",
                "X-Trainer-Token": token,
            })
            response = connection.getresponse()
            if response.status != 200 or json.loads(response.read()) != {"ok": True}:
                return False
        finally:
            connection.close()
    except (OSError, ValueError, KeyError, TypeError, HTTPException):
        return False
    print("AIKENSA Trainer is already running.", flush=True)
    return True


if __name__ == "__main__":
    sys.exit(0 if reopen_running_instance() else 1)
