# AIKENSA Trainer

Double-click `Start AIKENSA Trainer.bat`. A first start creates a virtual
environment and downloads the CUDA PyTorch and YOLO dependencies (several GB).
Python 3 with the Windows Python launcher, a recent NVIDIA driver, and internet
access for installation are required. The launcher prefers standard Python
3.10 when available. Model weights may also be downloaded when using a model
name; local trusted checkpoints work without a weights download.
The CUDA build supports NVIDIA RTX 30, 40, and 50 series; GPU execution has
been tested on this machine's RTX 5060 only. CPU remains an explicit option.

When this folder is a clean Git checkout whose `origin` is the AIKENSA Trainer
GitHub repository and whose current branch tracks `origin`, startup runs
`git pull --ff-only`. If Git is missing, the checkout is dirty, the origin is
different, or the update fails, startup explains the problem and asks before
continuing with the local version. It never resets or overwrites local edits.
This current workspace is not a Git checkout, so automatic updates are
unavailable until the application is placed in a configured checkout.

Use `Create AIKENSA Shortcut.bat` to create a desktop shortcut. Keep the
launcher window open while working; closing it stops the web server. Open or
create a project folder in Explorer, then select it on the dashboard.

1. Prepare LabelMe images/JSON and convert them in **Dataset preparation**.
2. Select the YAML and a trusted YOLO model in **Train model**. Choose GPU 0
   or CPU explicitly. Select a YOLOv8, YOLO11, or YOLO26 version and
   n/s/m/l/x model size, or browse to a custom checkpoint. See logs and
   validation metrics on the dashboard.
3. In **Detection → classification**, choose the detection checkpoint and
   image folder, generate crops, then assign each crop a class or discard it.
4. Export to a new classification dataset folder and train a classification
   model. Crops from the same source remain in the same split.

Switch languages using **日本語** / **EN**, and switch light/dark mode using
the icon beside them. Both choices are stored in the browser. Runtime/library
errors and training logs may remain in English.
Read [DECISIONS.md](DECISIONS.md) for limitations before use.
