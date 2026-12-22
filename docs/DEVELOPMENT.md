# Development, operation, and recovery

## Start and stop

Run commands from the repository root. Users start the app from the desktop shortcut or **Start AIKENSA Trainer.bat**. A dirty checkout, including untracked files, starts the local version without updating.

**Run AIKENSA Trainer.bat** sets up the environment and then opens the app without the update. For an already configured environment:

~~~bat
.aikensa-venv-cpython\Scripts\python.exe -m aikensa_trainer.app --no-update
.aikensa-venv-cpython\Scripts\python.exe -m aikensa_trainer.server
~~~

The first opens the app window with its messages in this console. The second runs only the server and opens it in the default browser, which is useful for browser developer tools. Do not share the session token. Save labels and use **Close** to terminate the app and its managed jobs; closing a browser tab alone does not stop the server.

To test without touching a Trainer that is in use, set LOCALAPPDATA to a temporary folder first: locks, session, settings and logs then live there.

## Environment

Use standard CPython 3.10 or newer; the launcher prefers 3.10 and rejects Anaconda for environment creation. The selected environment is .aikensa-venv-cpython. .aikensa-venv and .venv also exist in this checkout but are not the selected launcher environment.

The launcher installs torch/torchvision from the CUDA 12.8 wheel index when required, then aikensa_trainer/requirements.txt. That file specifies Pillow, Ultralytics, SAHI, PyYAML, albumentations (with opencv-python-headless kept below 5 to match Ultralytics' opencv-python), filelock, psutil, pywebview, and a Git-pinned CLIP dependency. The launcher reinstalls requirements when any of these imports fails, including albumentations. Git and internet access are needed for initial setup; model selection may trigger additional weight downloads. Version ranges are not an exact environment lockfile. Do not treat copying a Windows virtual environment to another machine as a supported installation method.

## Automated checks

`.github/workflows/ubuntu.yml` runs both suites on Ubuntu 22.04 and 24.04 for every push to main, and opens the window once under a virtual display with `aikensa_trainer/tests/window_check.py`. That script also runs on Windows; it shows the real window for a few seconds, with temporary settings.

~~~bat
.aikensa-venv-cpython\Scripts\python.exe -m unittest discover -s aikensa_trainer\tests -v
node --test aikensa_trainer/tests/test_workflow.js aikensa_trainer/tests/test_training_plan.js aikensa_trainer/tests/test_training_form.js aikensa_trainer/tests/test_label_autosave.js aikensa_trainer/tests/test_run_results.js aikensa_trainer/tests/test_augmentation_form.js aikensa_trainer/tests/test_run_groups.js aikensa_trainer/tests/test_classification_page.js
~~~

The Python suite covers project/storage behavior, annotation and crop export, dataset preparation, training configuration, model assistance, settings, and HTTP boundaries. Some error-path tests deliberately print tracebacks and HTTP failures; use the suite summary and exit code to assess success. Node tests use the built-in test runner and require no npm installation. Latest baseline: 149 Python and 78 JavaScript tests passed on 2026-12-22 (Windows) after the workers setting and live training progress; see HANDOFF.md for scope.

## Manual checks for future changes

Use disposable input copies and a disposable project. Verify only the flows affected by the change:

1. Launch/reopen a single instance; check language and theme changes (one click each, applied on every page, kept after reload) at 1920 × 1080 and at a narrower window size.
2. Create/open a project, import images, optionally tile, and create a named task. Confirm sources are unchanged.
3. Draw/save/reopen labels; verify unsaved-change prompts and save-and-next behavior.
4. For classification, import an OK and an NG folder, correct a class by button and by key, undo it, and train. Also import unsorted images and check the class counts on the Train page.
5. If training/inference changed, run a small job on the explicitly chosen device and inspect status, logs, metrics, and generated files. Automated tests do not prove model accuracy or GPU compatibility.
6. Confirm Close stops managed workers. Test deletion only on a disposable project after reading the displayed confirmation.

## Troubleshooting

| Symptom | Where to start |
| --- | --- |
| Update skipped | Read Git status, origin and upstream; preserve local changes. Do not reset the checkout to make startup update. |
| PowerShell fails with a CET error | This occurred in the handoff tool environment. cmd.exe worked for tests; try the direct Python entry point in an already configured environment. Desktop launcher behavior was not retested. |
| App window does not open, or shows an error | Read %LOCALAPPDATA%\AIKENSA Trainer\logs\app.log (window) and server.log (server), then run the app from a console as above. |
| Dependencies missing | Confirm the selected interpreter and launcher output. Use the setup batch file; avoid installing into an unrelated environment. |
| GPU failure | Inspect worker logs and explicit device selection. Reduce model/image/batch size or explicitly select CPU; do not mask the failure. |
| Export/split rejected | Check supported shapes, keypoint counts, positive labels, source groups, and enough sources per class in each requested split. |
| Save refused | Reopen externally changed sidecars after preserving any unsaved work; check image dimensions and EXIF orientation. |
| Run/checkpoint disappeared | Check the active task and external path for imported previous runs; imported runs are references. |
| Worker failed | Inspect the active workspace's .aikensa job records and worker logs. Preserve evidence before retrying. |

## Backup and transfer

Save labels and close the app before taking a consistent backup. Copy the **whole project**, including hidden .aikensa metadata, workflows, images, labels, manifests, and desired run outputs. Back up externally referenced runs and original sources separately. Copy settings only if needed for preferences; absolute paths may need correction on a new machine. Do not carry transient instance.json into a new installation.

Git excludes reference material, virtual environments, .aikensa directories, and root-level YOLO weights. A source-code push is therefore not a project/data backup. Preserve ref/ independently. Review git status before publishing; never add user images, datasets, checkpoints, credentials, or session tokens incidentally.

After restoring to another path, open the restored project and verify referenced paths, crop provenance, run access, and a small export before relying on it. There is no general path migration or robust dataset-versioning facility promised by this application.
