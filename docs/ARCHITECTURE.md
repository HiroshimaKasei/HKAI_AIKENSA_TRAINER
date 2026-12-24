# Architecture and data map

## Runtime

AIKENSA Trainer is a desktop window (pywebview on Microsoft Edge WebView2, as in HKAI_AIKENSA) that shows a Python local HTTP server with static HTML/CSS and plain JavaScript. There is no frontend package manager or build step. The server binds to 127.0.0.1 on port 47615, or a free port when that one is taken; keeping the port keeps the page's localStorage between starts. A per-session token is passed to the page in the URL fragment; state-changing requests also require the expected origin. Do not publish session tokens in logs or handoffs.

Startup is the desktop shortcut → pythonw -m aikensa_trainer.app. The app takes window.lock (a second start only focuses the open window), shows loading.html, and connects to a running server if there is one. Otherwise it updates a clean, correctly tracked checkout, checks the installed packages (update.py) and starts python -m aikensa_trainer.server --app as a hidden process. Start AIKENSA Trainer.bat → Launch AIKENSA Trainer.ps1 does the same on an installed PC; on a new PC it runs Run AIKENSA Trainer.bat, which creates the private CPython environment, installs dependencies and then opens the app. Without --app the server opens the default browser instead, for development.

The window's X presses the page's own Close button, so both ask the same question; the window ends once the server has removed instance.json. The server owns the workers: a window that fails does not end training. Heavy training, crop inference, and annotation inference use separate worker processes. Managed shutdown terminates tracked workers.

## Source map

| File(s) under aikensa_trainer/ | Responsibility |
| --- | --- |
| app.py, loading.html | Desktop window: one window per user, loading page, server start, reconnect, close, native message boxes. EN/JA text for the loading page is in app.py. |
| update.py | Fast-forward update and package check used by the app and the setup batch file. |
| server.py | HTTP handlers, static assets, request authentication/origin checks, application lifecycle. |
| instance.py, processes.py | Per-user instance reuse and managed worker process lifecycle. `processes.watch_job` runs in a thread for every training, crop and prediction worker and marks the job failed (pointing to worker.log) if the process exits while its status is still starting/preparing/running. |
| settings.py, dialog.py | User preferences and native folder/file selection. |
| dataset_transfer.py | Export a task's images, annotations and class batches as one `.aikensa.zip`, and import it as a new task. Import accepts only the entries an export writes and publishes the task only when it is complete. |
| import_progress.py | In-memory progress of the import running in a request thread; `/projects/import-progress` reads it (not a project write, so it answers while the import holds that lock). |
| projects.py | Project/task creation, image import, tiling, project listing/deletion. Grid tiles (`create_tiled_workflow`) and left/right end crops for both-end keypoints (`create_end_cropped_workflow`, side from the file name) share `_create_cropped_workflow`, which writes crops and the image-tiles.json provenance; import tiling accepts `{width, height, overlap_percent}` or `{mode: "ends", left: [from, to], right: [from, to]}`. |
| dataset.py | LabelMe-to-YOLO conversion, shape validation/export rules, source grouping and tiling provenance, the split by file name hash with class coverage (`val_missing`), and the keypoint flip order (`flip_idx`, `lines_against`). |
| labeling.py | Image/sidecar access, validation, revision-aware saves, label summaries. `/labels/save` with `shapes: null` removes a label file that auto-save created. |
| label_crops.py | Class-folder PNG crops from annotations, fixed-size cropping, provenance manifest. |
| relabel.py | Replace labels in chosen images of a folder (`/labels/usage` lists the labeled images with their labels, `/labels/preview`, `/labels/replace` with `images`, `/labels/replace-undo`). Works under `labeling.SAVE_LOCK`, changes only `label`, and writes a record to `.aikensa/label-changes/` before the first file, which undo reads. |
| autolabel.py, autolabel_models.py, autolabel_worker.py | Prediction job orchestration (one image, batch crop export, Label all images with Stop), model catalog/cache, YOLO/SAM/YOLOE/World inference. |
| crops.py, crop_worker.py | Detector-generated crop batches and associated background work. |
| classification.py | Image batches, import of sorted class folders (duplicates found by content), single and bulk class changes, class counts, organized exports and classification dataset preparation. |
| training.py, worker.py | Run configuration/validation, background dataset preparation and YOLO training, run results. |
| augmentation.py | Augmentation settings: Ultralytics built-in arguments for detection/pose, the Albumentations robustness-effect catalog (image-only, label-safe), validation, the worker-side transform builder and the `/augment/preview` image previews. job.json stores `augmentation` (train arguments), `effects` and `augmentation_preset`; the worker passes effects as Ultralytics `augmentations` (detection/pose) or through a ClassificationTrainer subclass that prepends them to the training transforms (classification), and fails the run if albumentations is missing. |
| model_export.py | One-click export of a run's last.pt into the user's download folder (Windows known folder; `user-dirs.dirs` on Ubuntu), its file name, "All files…", and showing the result in the file manager. |
| run_results.py, inference_worker.py | Run details (results.csv history, plot list/images, dataset split discovery) and trained-model inference jobs stored under `.aikensa/runs/<run>/inference/<job>/` (job.json, images.json, results.json). The worker predicts down to a 5% confidence floor and records YOLO label / class-folder ground truth. `run_log` gives the log as a terminal would show it. |
| index.html | Main DOM, base translations, shared frontend state and application handlers. |
| workflow.js | Page switching (Projects, project page, task steps, Settings), the header location bar, scope guards, annotation/classification routing. |
| training-plan.js | Project page (task cards, image counts, New task), the Images page's Add images card (source: project source images or a folder; preparation: full, grid tiles, left/right ends; tile-size limits). |
| training-form.js | Guided Train page: source/size choice cards over hidden selects, readiness strip, split and epoch presets, start blockers, run summary, Results status/progress/metric helpers. Pure helpers are exported for Node tests. |
| labeling.js, classification.js | Annotation editor; class-folder import and the Check classes page (classReviewLogic holds the tested rules). |
| augmentation-form.js | Train page step 4: augmentation presets, built-in settings, effect table, preview grid; stores settings per task type in localStorage and adds them to the /train request. Exported logic for Node tests. |
| retrain-form.js, model_info.py | Retraining with the old model's classes. model_info.py reads a checkpoint in its own process (`/models/info`); retrain-form.js plans the class list and label matches and shows the check afterwards. The run's job.json holds them as `retrain` (`names`, `added`, `rename`, then `result` or `check_error`). |
| training-progress.js | "Training now" in the Train page's side column. Polls `/runs/progress` every second while a run is active and the page is open. The training worker's `LiveProgress` callbacks write `.aikensa/runs/<run>/progress.json` about once a second. |
| run-groups.js | Results page run list: sub-project tabs, comparison table, overlay chart, and the Train page sub-project picker. index.html's renderRuns delegates to it; it loads before run-results.js and calls `window.runResults` for View results and Export. The list refreshes every 10 seconds, so every part is drawn again only when its content changed (`changed()`, `place()`). Pure helpers exported for Node tests. |
| run-results.js | Results page run detail: metric cards, SVG training curve, plots, Try the model panel and interactive viewer (threshold, ground-truth matching, filters). Wraps renderRuns and translate; pure helpers exported for Node tests. |
| label-selection.js | Label colours and selection geometry of the annotation editor (box select, moving several shapes). No page access; exported for Node tests. The palette must match run-results.js (tested). |
| label-replace.js | The "Replace labels in several images" dialog and its texts (global `labelReplacer`, loaded before labeling.js, which supplies the hooks). Exported for Node tests. |
| label-autosave.js | Debounced auto-save timer for the annotation editor (loaded before labeling.js; labeling.js decides when saving is allowed). Exported for Node tests. |
| ui.css, labeling.css | General and focused-editor styling; index.html also contains base styles. Dark is the default; `body.light` overrides form the light theme, and a small inline script at the top of `<body>` applies a saved light theme before first paint. `--content-max` (1600 px) sets the page width for the 1920 × 1080 target. |
| tests/ | Python unit/integration tests and Node frontend behavior tests. |

Frontend scripts share globals and layer handlers/render hooks. Check script load order and handler wrapping before refactoring; index.html alone is not the complete UI behavior. training-form.js loads last and wraps the global updateRisk, updateSourceMode, scanLabels and perform functions so every path that changes training state re-renders the Train page; keep those names if refactoring index.html. Tests for workflow.js, training-plan.js, training-form.js, label-autosave.js, run-groups.js, run-results.js and augmentation-form.js exercise guards and orchestration without proving real-browser layout.

## Data ownership

A code checkout is separate from a user-selected training project. The project-level workspace remains supported for legacy data and common source images. Named tasks live under workflows/<name> and have independent copies, annotations, and outputs. Creating a task from common project images copies data; later source edits are not live synchronization.

Typical layout (some directories exist only after their feature is used):

~~~text
Project/
  images/                         source image copies and LabelMe JSON
  .aikensa/
    project.json                  project marker
    image-tiles.json               tile provenance, when applicable
    runs/                         training records, logs, snapshots, weights
    crops/                        imported/classified image and crop batches
    autolabel/                    prediction jobs and logs
    label-changes/                the last 20 label replacements, for undo
    models/                       workspace-specific encoder caches
  workflows/<name>/
    images/                       independent task images/labels
    .aikensa/workflow.json         name and task marker
    .aikensa/                     equivalent task-local outputs/metadata
    .aikensa/experiments.json      named sub-projects; each run's job.json holds its "experiment"
    classification/organized/     exported class-folder snapshots
    classification/datasets/      prepared datasets
~~~

Annotation crop exports use a new crops-* subfolder beneath the chosen destination. Their aikensa-classification.json manifest records source identities for later grouping. Keep manifests with exported data. Imported previous runs are references to external folders, not full copies.

Per-user files live under %LOCALAPPDATA%\AIKENSA Trainer (Ubuntu: ~/.local/share/aikensa-trainer): settings.json, transient instance.json/window.json and lock files, logs/ (app.log, server.log), webview/ (the window's WebView2 profile) and models/ for catalog checkpoints. Treat instance data as transient/authentication-sensitive; it is not a portable project configuration. Multi/Single workflow preference is stored in the window's localStorage per project, rather than project metadata.

## Invariants

- Preserve source images; save label changes explicitly and reject concurrent sidecar modifications.
- Keep derived tiles/crops from one original in one split. Without a provenance manifest, external class-folder images are treated as independent sources.
- Training snapshots are new outputs, not in-place dataset rewrites. A failed orchestration may leave a useful snapshot for inspection.
- GPU execution is explicit and failures surface to the UI; memory warnings are approximate.
- Annotation suggestions are temporary until accepted and saved, except for Label all images, which writes LabelMe files through `labeling.add_model_shapes` and marks them with a top-level `aikensaModelLabels` object (model, number of shapes added); `labeling.save_image` removes the mark. Other tools keep unknown top-level keys, so the files stay valid LabelMe. SAM polygon support does not mean YOLO segmentation export/training is supported.
- New data formats should preserve legacy project access and be covered by focused tests before any migration is considered.
- Job records (job.json, batch.json, results.json) are written to a temporary file and replaced with `worker.replace_file`, which retries briefly when Windows reports the target as in use by a concurrent reader.
- Static files are served with `Cache-Control: no-cache` so an updated checkout never runs with stale scripts or styles. index.html, labeling.js/.css, classification.js and workflow.js are still read once when the server starts; restart the app after changing them.
