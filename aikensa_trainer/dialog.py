"""Native file and folder picker, run in a separate process."""

import json
import os
import shutil
import subprocess
import sys

TITLE = "AIKENSA Trainer"


def pick(kind):
    """The chosen path, or "" when the dialog was cancelled."""
    if kind not in {"folder", "file"}:
        raise ValueError("Unsupported dialog type")
    if os.name != "nt" and shutil.which("zenity"):
        # The desktop's own dialog; tkinter is a separate, plainer package on Ubuntu.
        command = ["zenity", "--file-selection", f"--title={TITLE}", *(["--directory"] if kind == "folder" else [])]
        result = subprocess.run(command, stdout=subprocess.PIPE, text=True)
        if result.returncode in {0, 1}:  # 1: cancelled
            return result.stdout.rstrip("\n") if result.returncode == 0 else ""
    import tkinter as tk
    from tkinter import filedialog

    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    try:
        return (filedialog.askdirectory if kind == "folder" else filedialog.askopenfilename)(title=TITLE) or ""
    finally:
        root.destroy()


if __name__ == "__main__":
    print(json.dumps(pick(sys.argv[1]), ensure_ascii=True))
