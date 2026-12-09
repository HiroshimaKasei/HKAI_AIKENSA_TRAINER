"""Native file and folder picker, run in a separate process."""

import json
import sys
import tkinter as tk
from tkinter import filedialog

root = tk.Tk()
root.withdraw()
root.attributes("-topmost", True)
kind = sys.argv[1]
if kind == "folder":
    selected = filedialog.askdirectory(title="AIKENSA Trainer")
elif kind == "file":
    selected = filedialog.askopenfilename(title="AIKENSA Trainer")
else:
    raise ValueError("Unsupported dialog type")
root.destroy()
print(json.dumps(selected, ensure_ascii=True))
