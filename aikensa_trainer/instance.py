"""Find the active per-user AIKENSA Trainer server."""

import json
import sys
from http.client import HTTPConnection, HTTPException

from aikensa_trainer import settings


def session_path():
    return settings.SETTINGS_PATH.with_name("instance.json")


def read_session():
    """The server's saved port, token and process id, without checking that it still answers."""
    try:
        session = json.loads(session_path().read_text(encoding="utf-8"))
        port, token = session["port"], session["token"]
    except (OSError, ValueError, KeyError, TypeError):
        return None
    if type(port) is not int or not 0 < port < 65536 or not isinstance(token, str):
        return None
    pid = session.get("pid")
    return {"port": port, "token": token, "pid": pid if type(pid) is int else None}


def request(session, path, timeout=1):
    """POST an empty request to the server; its JSON answer, or None when it does not accept the request."""
    port = session["port"]
    try:
        connection = HTTPConnection("127.0.0.1", port, timeout=timeout)
        try:
            connection.request("POST", path, b"{}", {
                "Content-Type": "application/json", "Origin": f"http://127.0.0.1:{port}",
                "X-Trainer-Token": session["token"],
            })
            response = connection.getresponse()
            return json.loads(response.read()) if response.status == 200 else None
        finally:
            connection.close()
    except (OSError, ValueError, HTTPException):
        return None


def running_session():
    """The saved session if its server answers."""
    session = read_session()
    return session if session and isinstance(request(session, "/settings/load"), dict) else None


def reopen_running_instance():
    session = read_session()
    if session is None or request(session, "/app/open") != {"ok": True}:
        return False
    print("AIKENSA Trainer is already running.", flush=True)
    return True


if __name__ == "__main__":
    sys.exit(0 if reopen_running_instance() else 1)
