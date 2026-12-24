# Future-agent handoff

Snapshot date: **2026-12-11 (Asia/Tokyo)**; session notes below run to 2026-12-24.

## User intent and current status

The user said: “Everything is finished for now. Please generate all of the necessary documents and so future agent can pick up the work in the future”. This is a documentation handoff, not an instruction to start new development. No outstanding feature request was supplied in this session. The application and existing local edits have been preserved.

Read the repository AGENTS.md, this file, ARCHITECTURE.md, DEVELOPMENT.md, and the user guide before continuing. These files capture inspected code and local test results; they are not a certification of production readiness or model accuracy.

## Repository snapshot

- Local checkout: C:\Users\14413\Documents\HKAI_AIKENSA_ModelCreation.
- Origin: https://github.com/HiroshimaKasei/HKAI_AIKENSA_TRAINER.git.
- Branch: main. HEAD at inspection: 1d498a0fb8bf862d88068bcc1d285fa0a573990b.
- Git reported main **ahead of origin/main by one commit**, using the locally cached remote-tracking ref. No fetch was performed, so actual remote state was not verified.
- Latest commit ignores downloaded root-level YOLO weights during launcher update checks.
- Earlier milestones: 23c9d5a (Multi/Single training setup and optional import tiling), 392a664 (fixed-size crop export and class-folder training), edf6812 (crop export, project deletion, managed shutdown), 9d9ad1e (image tiling), 152d910 (SAM box refinement).
- No commit, push, pull, deployment, dependency update, or data migration was performed for this handoff. The new/updated documentation remains in the working tree.

### Pre-existing uncommitted edits

These were present before the documentation work; do not discard or assume they are generated artifacts:

| File | Observed changes |
| --- | --- |
| aikensa_trainer/favicon.svg | Eye/camera-style brand mark replacing the earlier A mark. |
| aikensa_trainer/index.html | Header branding, action icons, and icon-bearing buttons/headings. |
| aikensa_trainer/ui.css | Industrial-console styling, branding colors, navigation/button styling, and responsive adjustments. |

The pre-existing diff was 58 insertions and 21 deletions across those three files. favicon.ico was not modified; verify shortcut/browser icon consistency if branding work is requested later. Visual consistency has not been checked in this handoff session.

## Session 2026-12-11 (later): guided Train page redesign

The user asked to "redesign the UI a bit and make sure the flow for training is nice" and as intuitive as possible. Uncommitted changes from this session:

| File | Change |
| --- | --- |
| aikensa_trainer/index.html | Train section rebuilt as readiness strip + three numbered step cards + pinned action bar (all original element IDs kept); classification sources reordered so "Assigned images" comes first; renderRuns shows status badges, epoch progress, inline failure reason and readable metrics; start confirmation appends the run summary; Results empty state links to Train; project name cleared after creation. |
| aikensa_trainer/training-form.js (new) | Choice cards over the hidden trainSourceMode/modelSize selects, readiness, split/epoch presets, start blockers, summary, Results helpers, EN/JA text. Wraps global updateRisk, updateSourceMode, scanLabels and perform. |
| aikensa_trainer/server.py | Serves /training-form.js. |
| aikensa_trainer/ui.css | Styles for the above (dark and light). |
| aikensa_trainer/tests/test_training_form.js (new), tests/test_server.py | Helper tests (split, presets, progress, metrics, blockers, EN/JA key parity); server test checks the new script is linked and served. |

Start is disabled only for clearly invalid states (split not 100%, scanned folder with zero labels, prepared mode without a dataset, GPU 0 selected but unavailable). A GPU failure is shown as a blocker; the app never switches to CPU itself.

Verification: Python suite 77 passed; Node 30 passed (test_workflow.js, test_training_plan.js, test_training_form.js). Browser review was done against an isolated server copy (scratch LOCALAPPDATA, synthetic images, disposable project): Train page in EN/JA, dark/light, 1440 px and 760 px widths; source/size cards, split and epoch presets, CPU/GPU status (RTX 5060 detected), no-labels blocker, prepared-dataset blocker, classification workspace, confirmation text with cancel (no run started), and Results with hand-written sample run records (running/completed/failed). No real training run, weight download or crop/assist inference was performed, so live epoch progress against a real worker is unverified. Nothing was committed.

### Follow-up: Training setup without scrolling

The user asked for the Training setup page not to scroll. index.html: compact mode cards, project chooser wrapped in #projectChooser with a new #projectCurrent one-line bar, create/open inputs on one row with their buttons, overview and task cards in a two-column .setup-columns grid, Continue to images moved into the task card. training-plan.js: chooser collapses while a project is open; Switch expands it and hides task cards; opening/creating collapses it again; EN/JA text added. ui.css: compact dashboard rules and tighter top spacing for all pages. New test in test_training_plan.js. Verified in the browser at 1915×910 (the user's window): no page scroll with no project, project open, chooser expanded, Japanese, and Single mode. At 1366×650 the project-open state still scrolls about 120 px. JS 31 passed, Python 77 passed.

## Session 2026-12-11 (later): tile size follows the largest image

The user asked that tile height (and width) in the tiling workflow follow the maximum image size. A tile larger than the image was padded with black. Changes:

- projects.py: `source_image_size(source)` reads image headers (EXIF rotation applied, unreadable files skipped) and returns the largest width and height. `create_tiled_workflow` caps tile width/height at those values, records the effective size in image-tiles.json and returns it; tiled imports report `tile_width`/`tile_height`. Images smaller than the cap are still padded.
- server.py: new `POST /projects/image-size` (token and Origin checked like every POST).
- training-plan.js and index.html: when tiling is on, choosing or typing a source folder fetches the largest size, shows it under the fields (EN/JA, `#importTileLimit`), sets the inputs' max, and shows min(value the user typed, largest size). Defaults stay 1024; a value lowered for small images goes back up for a larger folder. Folder browse buttons now fire a `change` event on their field.

Verification: Python 78 passed; Node 33 passed. Browser check on an isolated server (scratch LOCALAPPDATA, disposable Demo project): 1600×600 folder gave 1024×600, typing 2000 height was lowered to 600, a 640×480 folder gave 640×480, returning to 1600×600 gave 1024×600 again, Japanese hint text shown, and a real tiled import produced four 1024×600 tiles with no padding. The Browse dialog path was not exercised (native picker).

## Session 2026-12-11 (later): labeling auto-save

The user asked for auto-save in labeling that does not save when there is no annotation. Changes:

- label-autosave.js (new, served at /label-autosave.js, global `labelAutoSaver`): debounced timer with schedule(key)/flush()/cancel(). Same content keeps its deadline, so hover/zoom renders do not postpone a save; each edit restarts the 1.5 s delay.
- labeling.js: "Auto-save" checkbox (`#labelAutoSave`, on by default, stored in localStorage `aikensa-label-autosave`). Saves only when there is at least one shape, no draft, no gesture, no pending suggestions, and content differs from the saved copy. Pending saves are flushed before opening another image or folder, before Continue to training, and (workflow.js) before leaving the editor for another step. Failures show in the status line and toast, and are not retried until the content changes. Status shows "Saving…" and "Auto-saved". EN/JA text added.
- Other leave paths (project switch, task switch, app Close) still use the existing synchronous unsaved-changes confirmation; they do not flush.

Verification: Python 78 passed; Node 39 passed (new test_label_autosave.js and a workflow flush test). Browser check on an isolated server with the disposable Demo/Parts task: a drawn box auto-saved after about 1.5 s; deleting all boxes was not saved; drawing then pressing A immediately saved before switching (no prompt); with the checkbox off nothing saved; Japanese label and tooltip shown; JSON files written beside the images. The module was renamed to `labelAutoSaver` after the browser check (only the global name changed; tests rerun).

## Session 2026-12-11 (later): run results, trained-model inference and export

The user asked to show metrics when training finishes, to try the trained model on training data or new data interactively, and (mid-task) for an option to export the weights and related files. Changes:

- run_results.py (new): run detail (results.csv history, plot list, dataset split discovery for detect/pose YAML and classify folders), plot images, inference job start/read/image, and export_run.
- inference_worker.py (new): loads best.pt and predicts the chosen images in a background process (5% confidence floor, imgsz from the run, max_det 100); records YOLO-label or class-folder ground truth; per-image errors do not stop the job; a task mismatch fails the job. GPU 0 requires an available GPU; there is no CPU fallback.
- server.py: POST /runs/detail, /runs/plot, /runs/predict (write lock), /runs/prediction, /runs/prediction-image, /runs/export; GET /run-results.js.
- run-results.js (new) plus ui.css/index.html: "View results" on each run row opens a detail card with metric cards (final, best and best epoch), a training-curve chart with a column picker, training plots, Use weights, Export…, and Try the model (Validation/Test/Training/Other images…, device, max images, previous results). The viewer has a live confidence slider, ground-truth overlay and IoU ≥ 0.5 matching summary, filters, prev/next and arrow keys; classification shows top-5 bars and correct/wrong. A notice appears when a run finishes, and Results opens the run automatically when it is visible.
- Export copies best.pt (optionally last.pt), args.yaml, dataset.yaml (detect/pose), results.csv and plots (optional), model-info.json and README.txt into a new `<run>-export[-N]` folder; the parent must exist and be outside the project's .aikensa folder; nothing is overwritten. No ONNX/TensorRT conversion (onnx is not installed in the venv).
- Inference results are stored under `.aikensa/runs/<run>/inference/<job>/`; source images and labels are never modified.

Verification: Python 85 passed; Node 45 passed. Browser check on an isolated server with the disposable Demo/Parts task: trained a real 20-epoch CPU run (yolo11s.pt, 8 synthetic images, metrics 0 as expected); the finish notice appeared on the Train page; the detail card showed metric cards, the curve and plots; GPU 0 inference on the 5 training images finished and showed prediction and dashed ground-truth boxes; dragging the slider to 0.05 updated counts live; export wrote 23 files and the exported best.pt loads in Ultralytics; the Japanese labels updated. Not checked in a browser: classification and pose viewers, Other images… folder inference, the narrow-screen layout and arrow keys (covered only by code review and unit tests).

## Session 2026-12-11 (later): data augmentation

The user asked for a data augmentation workflow with blurring, noise and other effects, including Albumentations, to increase robustness. Changes:

- Dependency: albumentations 2.0.8 was installed into .aikensa-venv-cpython with the user's approval. It pulled opencv-python-headless 5.1, which replaced the cv2 module, so headless was pinned back to 4.11.0.86 (same build as opencv-python) and opencv-python was reinstalled; `pip check` is clean. requirements.txt adds `albumentations>=2.0.8,<3` and `opencv-python-headless>=4.10,<5`; the launcher's import check includes albumentations, so existing installs pick it up on next start (needs internet).
- augmentation.py (new): Ultralytics built-in settings for detection/pose, 13 image-only Albumentations effects with chance and strength, validation, worker transform builder, and `/augment/preview`. Effects are checked once before training because Ultralytics only logs and skips a failing Albumentations setup; a missing package fails the run.
- training.py / worker.py: `augmentation` now accepted for detection/pose (previously classification only), plus `effects` and `augmentation_preset`. Detection/pose effects go to Ultralytics `augmentations` (an empty list also disables Ultralytics' default 1% blur/gray/CLAHE effects); classification uses a ClassificationTrainer subclass that prepends the effects to the training transforms only.
- augmentation-form.js (new) + index.html/ui.css: Train step 4 with Off/Light/Standard/Strong presets (Custom when edited), built-in grid (or the existing classification fieldset, moved into the step), effect table, and preview grid. The start confirmation and Results run details show the augmentation; export's model-info.json records it.
- Behavior change: new detection/pose runs default to the Standard level (Ultralytics defaults plus some effects) instead of sending no augmentation settings.

Verification: Python 94 passed; Node 50 passed. Browser check on an isolated server with the Demo project: step 4 presets, Custom detection, effect table and the Strong preview (six captioned variants) on the Parts images; a real 10-epoch GPU detection run with Strong completed and its log lists all 13 effects with the chosen chances; Results shows the augmentation line in English and Japanese; the classification layout and Light preset fill the classification fields. A real 3-epoch GPU classification run with effects (generated class folders, local yolo26n-cls.pt, run from a script through start_training) completed and its training batch shows noise and blur. The brightness/contrast range was reduced after the preview looked too dark at Strong. Not checked: pose training with effects, narrow-screen layout of step 4, and a fresh install through the launcher.

## Session 2026-12-11 (later): live run details

The user asked that View results update about every 30 seconds while a run is training, and stop once it finishes. run-results.js now refreshes the open run detail in place every 30 s while the run is starting/preparing/running, Results is visible and the browser tab is not hidden. It keeps the chart column, plot, export panel and the Try-the-model section (moved over unchanged), and shows a Live line with epoch progress, last update time and Refresh now. A status change seen by the Results table (10 s) triggers one in-place refresh instead of the previous full reopen; then the timer stops and "Training finished" is shown. View results is now offered for active runs before the first metrics exist.

Verification: Node 51 passed (new isLive/progress test); Python 94 passed. Browser check on an isolated server: a 40-epoch CPU detection run opened from Results before the first epoch; updates arrived at 30 s intervals (epoch 14, then 35 of 40) with the chosen loss chart kept; on completion the details updated once, showed "Training finished", and no /runs/detail requests were made in the following 33 s. Updates pause while the browser pane/tab is hidden, by design.

## Session 2026-12-11 (later): Try-the-model list selection and zoom

The user reported the Try-the-model image list could not be selected and asked for zoom in the preview. Cause: in updateViewer a local `const select` (the filter dropdown) shadowed the `select()` function used by the list items, so every click threw. Fixed by renaming; the list also supports ↑/↓ (focus stays in the list, roving tabindex). The preview now has zoom (wheel around the cursor, + / − buttons and keys, double-click to zoom 3× or back to fit, 0 or Fit to reset, 1×–16×) and drag-to-pan, clamped to the image; zoom resets when another image is chosen and is kept across threshold/filter changes. Drawing was split into drawImage (load, caption) and paint (canvas at the current zoom); the caption is now cleared only after the image loads, fixing possible duplicate captions during fast slider moves. inference_image now sends images up to 3200 px (was 1600) so zoomed detail is real.

Verification: Node 52 passed (new zoom/pan test); Python 94 passed. Browser check on an isolated server with earlier Demo/Parts weights: a real mouse click on a list item selected it with no console errors; ↓ moved to the next image; wheel zoom to 212% around the cursor without scrolling the page; drag panned; double-click returned to 100%; + key 150%, 0 key 100%; choosing another image reset 225% to 100%. Not checked: touch/trackpad pinch gestures and a very large real image.

## Session 2026-12-15: YOLO robustness fixes, one-click theme/language, 1920×1080 layout

The user asked to make the workflow as smooth as possible, add one-click dark/light and English/Japanese switching, target 1920×1080 PCs, review the implementation, and update the documentation. They also asked for simpler anomaly detection with the latest anomalib; that work was started, then stopped and fully reverted at the user's request ("Keep this YOLO for now"). anomalib and the ~50 packages it added were uninstalled from .aikensa-venv-cpython (`pip check` clean; ultralytics, albumentations, sahi and CUDA still load). requirements.txt was never changed.

Fixes kept from the code review:

- Dead workers: training, crop and prediction jobs now start a `processes.watch_job` thread, so a worker that exits early (e.g. console closed) marks the job failed with a pointer to worker.log instead of leaving it "running" forever. Tests that fake Popen patch watch_job.
- Windows file contention: `worker.replace_file` retries `os.replace` for up to ~2 s; used for job.json, batch.json and inference results.json.
- Crop split leakage: crop_worker records the original image (through the tile manifest) as each crop's source, plus the tile path as `image`, so crops from overlapping tiles share one split.
- Augmentation preview "Browse image…" called `browse("image")`, which the server rejects; now `browse("file")`.
- Server: oversized images (Pillow DecompressionBombError) return HTTP 400 with the error message; any other unexpected exception is logged and returned as HTTP 500 JSON instead of dropping the connection. `/runs/export` joined PROJECT_WRITES so it cannot overlap project deletion.
- Imported runs copy imgsz/epochs/batch from args.yaml, so Try the model uses the trained image size.
- Effects preset Off no longer imports albumentations (empty effects still disable Ultralytics' default blur for detection/pose).

UI changes:

- Header: the theme button uses SVG sun/moon icons with a translated tooltip ("Switch to dark/light mode"); the 日本語 / EN buttons have tooltips and hover states. Both apply on every page in one click and persist to settings. A saved light theme is applied by an inline script before first paint (no dark flash on reload).
- Light theme: tinted page background (#f3f5f7) with white cards, and readable light variants for badges, success text, chart line, try-model highlights, live indicator and notices.
- Layout: content width raised from 1280 px to 1600 px (`--content-max`), wider gutters at ≥1700 px, and a wider labeling image list (250 px) and inspector (320 px) so typical file names stay on one line.
- Static files are sent with `Cache-Control: no-cache`.

Verification: Python 94 passed; Node 52 passed. Browser check on an isolated server (scratch LOCALAPPDATA, Demo project) at an emulated 1920 × 950 viewport: Training setup, Images, Train (all four steps), Results and the labeling editor in light and dark, English and Japanese; one click switched each; the light theme persisted across a reload with no flash. Not checked: the robustness fixes with a real training run or a killed worker, Results run details and Try the model in light mode with real runs, the classification review page, and real hardware at 1920 × 1080 (the browser pane scaled the emulated viewport).

Not fixed (recorded in DECISIONS.md): the server process keeps a CUDA context after the GPU status check; an original and its tiles in the same workspace can still be split apart.

## Session 2026-12-15 (later): left/right end crops for both-end keypoints

The user asked for a tiling option for both-end keypoint detection that crops the left and right images by x pixel values. This follows ref/03_Keypoint_edit.ipynb (LEFT_X_RANGE (0, 512), RIGHT_X_RANGE (328, 840), side taken from "left"/"right" in the file name). The user chose: crop at image import (label afterwards; existing labels are not carried over), and images naming neither side give one crop of each.

- projects.py: `create_end_cropped_workflow` and `image_side`; grid tiling and end crops share `_create_cropped_workflow`. Ranges are `[from, to)` whole pixels; a range outside an image's width, or a name with both words, fails the whole import with the file name. Crop names end in `_<index>_<side>_x<from>.png`, and the tile manifest records each crop's original, so both crops of one image share a split.
- Images page: **How to split** (Grid tiles / Left / right ends) appears in pose workspaces and for project-level shared images; From x / To x fields for each side, defaulting to 0-512 and the last 512 px of the widest image until edited; the last ranges are kept in localStorage (`aikensa-end-crop`). EN/JA text added.

Verification: Python 96 passed (two new end-crop tests); Node 54 passed (two new tests). Browser check on an isolated server at 1920 × 950: in the Demo project's shared Images, the mode row appeared, ranges defaulted to 0-512 / 328-840 for 840 × 300 sample images, and importing part_left_01, part_right_01 and whole_01 gave four 512 × 300 crops with the expected originals in image-tiles.json; the Japanese labels displayed. Not checked: labeling and training a pose model on the crops, and the import from inside a pose workspace (covered by the Node test only).

## Session 2026-12-15 (later): adjustable keypoint box margin

The user asked whether pose training has a box option and then asked to make it adjustable in the training settings. Pose boxes were, and still are, generated from the keypoints (dataset._box: tight box plus a margin of the image size per side, clipped), previously a fixed 3% matching the reference notebook's BBOX_TIGHT_PADDING = 0.03.

- dataset.py: `export_labelme(..., box_padding=DEFAULT_BOX_PADDING)` (fraction, 0 < value <= 0.5); recorded as `box_padding` in manifest.json for pose.
- training.py: `labeled.box_padding` in percent (optional, default 3; must be > 0 and <= 50), stored in job.json as a fraction; worker.py passes it (older jobs without it use 3%).
- Train page: **Keypoint box margin (% of image)** under Keypoints per instance, pose only, 0.5-50 in 0.5 steps, remembered in localStorage (`aikensa-box-padding`); the Before you start summary shows "box margin N%". EN/JA text added.
- Tests: three Python tests (dataset margins and clipping, request validation, worker builds labels with a 10% margin). Also patched `processes.watch_job` in two older training tests that faked Popen, which occasionally printed a harmless "Could not update an AIKENSA worker's job status" traceback after the temp folder was removed.

Verification: Python 98 passed; Node 54 passed. Browser check on an isolated server at 1920 × 950 with the Demo project set to pose: the field appears below Keypoints per instance, entering 8 shows "box margin 8%" in the summary, the field hides for detection, and 8 is restored after reload. Not checked: a real pose training run with a changed margin, and the Japanese layout of the new field.

## Session 2026-12-15 (later): sub-projects and run comparison

The user found Results mixed every run of a task together and wanted to train a task several times and compare. They chose sub-projects as named groups of runs sharing the task's images and labels, compared with a table plus an overlay chart.

- training.py: `experiment` on /train and /runs/import (default "Default", reuses existing spelling case-insensitively), `experiments`, `create_experiment`, `move_run` (refused for active runs). Runs without the field are shown under Default; files are unchanged.
- run_results.py: `run_histories` for up to 12 runs. server.py: POST /experiments/list, /experiments/create (write lock), /runs/histories, /runs/experiment (write lock); GET /run-groups.js.
- run-groups.js (new): tabs, table, chart, Train page picker, EN/JA text. The old table in index.html was removed. Starting training is blocked while a new name is still being typed.
- Run details: titled like the table ("Run 2 · Baseline"), and a stray "null" line (an older bug) is gone.

Verification: Python 102 passed; Node 61 passed. Browser check on an isolated server with the Demo project (synthetic runs) at 1920 × 950: creating sub-projects from both pages, moving a run, tabs, All runs, chart, run details, an empty task, Japanese, and light mode. The training request was captured with the right sub-project, not sent, so no real training run was started. Moving runs in a real project and pose/classification tables were not checked in the browser.

## Session 2026-12-15 (later): stop and delete runs

- processes.py: `stop_job` ends one worker and its child processes under the tracking lock, so watch_job does not report it as failed; an active status with no worker is cleared too.
- run_results.py: `stop_run`, `delete_run` (job.json removed last, so an interrupted deletion can be repeated; refused while training or predicting). server.py: POST /runs/stop (no write lock, so it never waits behind an export) and /runs/delete (write lock). projects.py: `_remove_contents` is now `remove_contents`.
- Results: Stop / Delete on each row, Stop in the details of a running run, confirmations, a Stopped status, EN/JA text. Deleted weights are cleared from the model fields.

Verification: Python 106 passed; Node 61 passed. Browser check on an isolated server: a real CPU detection training was stopped at epoch 6 (its worker ended, the saved best.pt loaded) and then deleted; cancelling the confirmation changed nothing. Stopping a GPU run was not tried.

## Session 2026-12-16: desktop app window

The user asked for the Trainer to run as an app like HKAI_AIKENSA, not in a browser.

- app.py, loading.html, update.py (new); server.py `--app`, preferred port 47615 and no address reuse on Windows; instance.py shares session reading and adds the server's process id. The update check moved from Launch AIKENSA Trainer.ps1 to update.py and no longer waits for a key press.
- The launchers open the app; Create AIKENSA Shortcut.ps1 points the shortcut at pythonw and migrates an existing one. The user's desktop shortcut was updated.
- pywebview 6.2.1 and its dependencies (bottle, proxy_tools, pythonnet, clr_loader, cffi, pycparser) were installed into .aikensa-venv-cpython with the user's approval; no other package changed. The package check ignores upper bounds (filelock 4.1 is installed, above the stated <4) so working PCs do not reinstall.
- Remembered choices (end crops, box margin, sub-project) were lost at every restart because the port changed; they now persist.

Verification: Python 120 passed; Node 61 passed. In the real window with an isolated LOCALAPPDATA: start, second start (also from minimised), X with Cancel and OK, close while starting, a real CPU training that continued while the window was killed and reconnected, server killed, connecting to the previous server version, folder picker, Japanese and light mode, both batch files. Not tried: first installation on a clean PC, an update that installs packages end to end, and a PC without WebView2.

## Session 2026-12-16 (later): classification workflow

The user had an OK folder and an NG folder and could not annotate them; classification should have its own workflow. Two causes were found: creating a whole-image classification task failed when the project had no source images, and imported folders arrived without a class, so every image had to be assigned one at a time.

- classification.py: scan_class_folders, import_class_folders, assign_many, class_summary, prepare_assigned; new routes `/classification/scan`, `/import-folders`, `/summary`, `/prepare-assigned`, `/crops/preview`, and `changes` in `/classification/assign`.
- classification.js rewritten: class-folder import on Images and the Check classes page. Existing batches open unchanged; nothing is migrated.
- Train page: image counts per class, start blocked when a class is missing or too small, imbalance notice, and "Part of the image the model sees" (Whole image by default, see DECISIONS.md).

Verification: Python 128 passed; Node 67 passed. Browser check on an isolated server with synthetic images at 1920 × 950: task creation without project images, OK/NG import, keys, undo, bulk change, unsorted import, parent folder, Japanese, light mode, and the unchanged detection pages. A real 25-epoch CPU training on 2236 × 211 images with defects only at the ends classified all 14 validation images correctly, also when the .pt was loaded with plain Ultralytics. 1,605 images of 4472 × 423 (7.9 GB) imported in 93 s; changing all of them at once took 0.2 s. Not tried: the user's own images, GPU classification training, the desktop window (only the browser), and exported formats with Whole image.

## Session 2026-12-18: Label all images

The user asked for Assist to work on all images of the project at once, with the labels saved automatically.

- labeling.py: folder_images, image_count, add_model_shapes (keeps existing labels, skips repeats, never saves an empty result) and the `aikensaModelLabels` mark, removed by save_image; browse_folder reports `unchecked`.
- autolabel.py / autolabel_worker.py: start_apply_all and stop; routes `/labels/apply-all`, `/labels/images`, `/labels/stop`.
- labeling.js / index.html: the Label all images section in Assist, progress and Stop, ◐ and the explorer filter. dataset.label_summary counts unchecked images for the Train page.

Verification: Python 132 passed; Node 67 passed. Browser check on an isolated server with a disposable detection task (16 images) and a real local detector on CPU: the run saved labels to all 16 images, reloaded the open image, marked them ◐, Ctrl+S cleared one mark, the filter showed the other 15, Stop ended a second run, and the Train page showed the count in English and Japanese. Not tried: the user's own project and model, GPU, pose and YOLOE text prompt runs (covered by the shared prediction code and tests only), and the desktop window.

## Session 2026-12-24 (later): choose the images whose labels are replaced

The user asked for an image list in the replace tool, so that only the checked images change.

- relabel.py: `usage` returns the labeled images with their labels (the page counts), `replace` takes `images`, `preview` gives a picture of at most 1400 pixels with the annotations. `/labels/replace` may be up to 16 MB, for the list of paths.
- label-replace.js: pure functions `listed`, `rows` and `plan`; the list is built again only when other images are listed. labeling.js: `loadThumbnail` is shared with the explorer; `changed(place, gone)` gets the labels that no image has any more.
- The pushed first version (8778733) passed the Ubuntu check on 22.04 and 24.04.

Verified on Windows: the Python and JavaScript tests; page_check.py in the real window; and in the browser with 48 labeled demo images: click, Shift+click, arrow keys and Space, filter, checked only, preview (compared with the editor), marks kept after closing, replace in 2 images with the other 46 files unchanged byte for byte, undo; English dark and Japanese light. With 3,000 labeled images the list opened in 2.7 s and a check took 35 ms; replacing in 2,999 of them worked. Not run on Ubuntu.

## Session 2026-12-24: replace labels in all images

The user asked for a tool that gives all detected parts a new ID, because some clips were detected with the wrong one.

- relabel.py (new): `usage`, `replace` and `undo`. Records are in `.aikensa/label-changes/` of the task, the last 20.
- label-replace.js (new): the dialog. Opened by **Replace labels…** in Annotations and Assist, and by **Replace in all images…** in the right-click menu, which puts the focus on the clicked label. labeling.js gives it the hooks (`replacer`): save the open image first, keep the editor still, show the new labels.
- Assist: **Change all … to…** above the suggestions changes the label of the ticked ones before they are accepted.
- `labeling._write_sidecar` now uses `replace_file`, which waits when another program briefly holds a label file on Windows.

Verified on Windows: 208 Python and 139 JavaScript tests; page_check.py in the real window; and in the browser with a demo task of 6 images: replace with a new label, exchange two labels in unchecked images only, undo from the message and from the dialog, with the label files compared to a copy from before; English and Japanese, dark and light. 30,000 labels in 3,000 images took about 8 s. A real Label all images run with a small demo model (GPU) saved two labels in a subfolder; replacing only unchecked labels changed those and no checked ones, and it was refused while the run was going. Not run on Ubuntu.

## Session 2026-12-22/23: one-click export, a page that stays still, review of the whole app

The user asked for a one-click export of last.pt into the download folder, named after project and sub-project, also on Linux; for the page to stop moving; and for other improvements found by a review. DECISIONS.md has the reasons, the user guide the behaviour.

- **Export and Results:** model_export.py; run-groups.js redraws only what changed; a run opens in place of the list; last.pt is the model that is tried and retrained. tests/page_check.py drives the real window and is part of the Ubuntu workflow.
- **Annotate:** auto-save no longer blocks or loses input, four corners, navigation follows the filter, label remembered per task.
- **Dataset:** flip order of keypoints, stable split by file name, classes covered in validation, much faster preparation.
- **Train:** settings per task, lost trainings marked failed, memory messages, notice of a running training.
- **app.py:** text field for typed questions on Windows; SIGHUP and icon on Ubuntu.

**Independent check of the joined change (2026-12-23):** four reviewers reported 22 points and four older faults. 19 points and all four older faults were fixed, most with tests. The important ones: a misclick with a drawing tool changed the label of the following boxes; a chosen retraining was dropped after visiting another task; vertical flips of prepared keypoint datasets swapped the ends; page_check.py could not have passed on Ubuntu (storage off in private mode, eval forbidden by the page's policy). Left as they are: a PNG without its last 12 bytes stops the preparation with a clear message; runs of a renamed task offer no dataset images (user guide); the folder dialog on Ubuntu 24.04 opens one level higher.

**Verified on Windows:** all suites (DEVELOPMENT.md); page_check.py and window_check.py in the real WebView2 window; typed questions in a real window (Japanese text, Cancel, owned by the app window); drawing, corners, undo, delete, label menu, quick image and task changes in the browser, compared with the label files.
**Verified on Ubuntu 22.04 and 24.04** by the GitHub check of commit 0137dfb: both suites, the launcher, opening and closing the window, and the export into `~/ダウンロード` with a page that stays still. That machine has no GPU and no real desktop.
**Not verified:** training on an Ubuntu GPU, and Show in folder and the folder dialog on a real Ubuntu desktop; the effect of the flip order on a trained model; real memory exhaustion; Show in folder with a real Explorer window.
**Known and not built:** deleting tasks or wrongly added images, cutting tiles on several processor cores, original photo names in Try the model, disk space of old classification datasets, server errors in Japanese.

## Session 2026-12-22 (later): retraining with the classes of an existing model

Passed on by the AIKENSA session and approved by the user. See DECISIONS.md and the user guide. `label_summary` also returns `labels` (annotations per label); `export_labelme` accepts `rename`.

Verification: Python 153 passed; Node 82 passed. Browser check on the RTX 5060: a small detector with WHITECLIP, BROWNCLIP, HOLE was retrained on a task labeled CLIPWHITE and CLIPBROWN. The new best.pt has the same three classes, 708 of 708 weight items were transferred, the exported labels have ids 0 and 1, and the task's labels are unchanged. Also seen: a new class at the end, going back to a new model, a model of another type refused, classification without the choice, Japanese. Not tried: keypoint retraining, the user's 828XXW0X0P model, whether accuracy is kept, Ubuntu.

## Session 2026-12-22 (later): workers setting, live training progress

The user asked why training used 0 workers and wanted the number on the Settings page, and live progress on the Train page like YOLO's progress bar.

- settings.py: `train_workers` ("0"–"16", default 2, `training_workers()`); training.py stores it as `workers` in job.json; worker.py uses it (0 for jobs without it) and points to the setting after a memory failure. An older version of the app refuses a settings file with this key.
- worker.py `LiveProgress`, `/runs/progress` (training.run_progress), training-progress.js and `#trainLive`. Starting a training no longer switches to Results.

Verification: Python 149 passed; Node 78 passed. Isolated server on the RTX 5060: workers saved in Settings as 3 and used by a 4-epoch detection training on 120 generated images; the card followed loading, batches, validation, saving and the end; leaving the page and coming back, Japanese, and Stop (all processes gone within 0.3 s). Afterwards the time estimate was changed to leave out the start-up and to disappear while saving; that change has only been tested automatically. Not tried: pose and classification with live progress, Ubuntu, the user's own project.

## Session 2026-12-22 (later): Ubuntu version, dataset export and import

The user asked for an Ubuntu version, and to label on one machine, export the dataset with its annotations, and train on another.

- dataset_transfer.py: `/datasets/export` (task → `.aikensa.zip`) and `/datasets/import` (→ new task). Buttons: Images page and project page. See DECISIONS.md.
- Ubuntu: `aikensa-trainer.sh`; `settings.data_folder()`; app.py `WINDOWS` branches (GTK window, terminal for the setup, `window.show` file to raise the open window); dialog.py uses zenity; `joinPath` in the page; requirement markers in update.py; `.gitattributes` keeps LF in `*.sh`. The script must stay executable in Git (`git add --chmod=+x`).
- projects.py: a project or task name that differs only in case is refused on every system.

Verification on Windows: Python 146 passed; Node 75 passed; window_check.py opened and closed the real window. Browser check: a labeled detection task exported, imported into another project, listed with its labels, and trained for one CPU epoch.
Verification on Ubuntu: this PC has neither WSL nor Docker, so GitHub Actions is the only Ubuntu run so far. The first run (40c6a20) failed because a test expected python.exe; run 51000030403 (2788257) passed on 22.04 and 24.04: both suites, `--shortcut`, and window_check.py, which opened the WebKitGTK window under a virtual display, loaded the app and closed it. `.github/report.py` repeats failures as annotations, readable without signing in.
**Not verified on Ubuntu:** `./aikensa-trainer.sh` installing from scratch (the check installs the same packages itself, with PyTorch for CPU), CUDA training, the window with an NVIDIA driver, the zenity dialogs, how the pages look, and a dataset moved between the two systems.

## Session 2026-12-22 (later): right-click label menu

The user asked to change the ID with a right-click, and that detections must be changeable. labeling.js: `openLabelMenu` / `showLabelMenu` (`#labelMenu`; labels with colour and number key, New label…; arrows, 1–9, Esc) for the annotation under the pointer, for the whole selection when it is part of one, or for a pending suggestion. Rows of pending suggestions have a label menu too (`relabelSuggestion`; not in the undo history, since nothing is added yet).

Verification: Python 138 passed; Node 73 passed (the menu itself has no Node test). Browser check on an isolated server: one annotation, two selected ones (auto-saved), Esc, and suggestions changed by menu key and by list, then accepted and saved. The stock model found nothing on the drawn test images, so two suggestions were injected into its answer. Not tried in the desktop window or on the user's project.

## Session 2026-12-22 (later): label colours, box select, changing several annotations

The user asked for detections in different colours, box select, and changing the ID. Read as: one colour per label (class), and changing the label of all selected annotations.

- label-selection.js (new): palette shared with Results, shapes touched by a box, joint move limit, selection after removal.
- labeling.js: `state.selection` (Set); `state.selected` is its last entry, and assigning it selects one shape. The select gesture starts on empty space or with Shift/Ctrl anywhere. Relabel, delete, move and Apply act on the whole selection as one undo step. Movements up to 3 px count as a click, so selecting no longer nudges a box. Suggestions use their label's colour, dashed. Label names are drawn on coloured tags.

Verification: Python 138 passed; Node 73 passed. Browser check on an isolated server with five labeled clips per image: colours, box select from inside and outside the image, key and menu relabel with auto-save, undo, moving two together, Ctrl+click, Ctrl+A with Apply, delete and undo. Shift+drag was checked with synthetic pointer events because the test tool did not send Shift while dragging. Not seen: coloured model suggestions (no model weights at hand), the desktop window, the user's project.

## Session 2026-12-22 (later): share of images, end crops in detection

The percentage in the previous request meant the number of images (10% of 300 = 30), not the tile size. The tile-size percentage (`unit`, committed in a75330a) was removed again; image-tiles.json files written with it stay readable.

- projects.py `choose_images`: percent of all images in the folder, at least one, random with a fixed seed, only from images not added yet. "Added" means: full copies with identical content under the same name; tiles / end crops by original and kind in image-tiles.json (`_cut_originals`); classification by batch `prepared` and source. Tile numbers follow the whole folder, so names do not depend on the share.
- Changed at 100% too: adding a folder again now adds only its new images instead of refusing the whole folder (detection, keypoints) or duplicating it (classification).
- training-plan.js: **Share of images (%)** with the resulting number, reset to 100 for a new task; **Left and right ends** also for detection; after an import the editor rereads its folder (before, a second import was not listed until Refresh).

Verification: Python 138 passed; Node 69 passed. Browser check on an isolated server with 300 images in a detection task with end crops: 10% → 60 crops, 10% → 60 more, 100% → the remaining 480, then all listed in Annotate. Not tried in the desktop window or on the user's project.

## Session 2026-12-22: percent tiles and import progress

The user asked for tile size as a percentage of the image and for a display of how many images have been processed.

- projects.py: tiling accepts `unit` ("pixels" by default, or "percent" of each image's own width/height); the unit is stored in image-tiles.json.
- import_progress.py: per-thread record, filled by the tiling, copy, classification and class-folder loops; read through `/projects/import-progress`.
- training-plan.js: **Tile size in** choice with separate remembered values per unit, pixel size on the largest image, `window.followImport` (polls every 0.4 s) used by both import cards. ui.css: the tile box had lost its side padding to an older rule.

Verification: Python 136 passed; Node 68 passed. Browser check on an isolated server with 30 images of 5742×932 and one of 2000×400 at 25% × 100%, 20% overlap: bar counted 31 images cut, then 155 saved; tiles were 1436×932 and 500×400; EN and JA. The class-folder import finished before its first count there, so its counting is covered by a unit test only. End crops still take pixels only. Not tried in the desktop window or on the user's project.

## Session 2026-12-21: layout rework (no sidebar, Projects and project pages, tiling per task)

The user asked to recheck the whole UI from scratch, keeping the colours and style, because the positioning and workflow made it barely usable, especially the project list, tiling and task selection.

Found: a fixed sidebar (project list, *Current task* and *Task* dropdowns) on every page including the editor; a first page asking Multi vs Single AI training; tiling hidden behind a checkbox and applied to the project's shared images, which new tasks copied at creation; Annotate hiding the step bar; Train as one 1,900 px wide column; text and handlers overridden in three layers (index.html → workflow.js → training-plan.js).

Changed:
- index.html: header location bar (`#ctxProjects`, `#ctxProject`, `#workflowSelect`, `#trainTask` only for the project's own images), Settings gear; `<aside>` removed; new `#home` (project cards, first-run folder choice, new project, open elsewhere) and `#dashboard` (task cards, New task with type cards, source images card); one `#addImagesCard` (Images from: source/folder; Prepare as: full/grid/ends; existing tile fields kept). Old inline task-creation and import handlers removed (training-plan.js owns them). Train-time tiling relabelled "tile only for this training run".
- workflow.js: pages `home`, `dashboard`, `settings` have no step bar; `body.page-*` classes; header rendering; first page is `home` when no project is remembered.
- training-plan.js: rewritten. Task cards with `/labels/images` counts; a task with images opens in Annotate. New tasks start empty and open on Images with source images preselected (tiling chosen there). Source-scope imports are always plain `/projects/import` and return to the project page.
- classification.js: removed the handler of the deleted "Use project source images" button.
- ui.css: appended layout section (header bar, project/task cards, segmented choices, Train two-column ≥1280 px, Annotate keeps a compact full-width step bar, wider image explorer 1200–1600 px).
- Tests: test_training_plan.js rewritten for the new flow (19); test_workflow.js mock updated, 2 new tests (10). Six tests of removed features (Multi/Single, handoff button, project chooser) were dropped.

Verification: Python 133 passed; Node 66 passed. Browser review on an isolated server (scratch LOCALAPPDATA, generated 3072×512 strips and OK/NG folders) at 1920×1000 and 1366×768, EN and JA, dark and light: first-run Projects page, project cards, project page, New task for keypoints → end crops from source (6 → 12), detection → grid tiles (6 → 24), classification → class folders → Check classes, Annotate drawing a box (auto-saved), Train two-column, Results, Settings. Not tried in the desktop window, on the user's projects, or for a crops (detector) task end to end.

## Session 2026-12-18 (later): two boxes on one object

The user asked why Results showed "0 / 1" against a correct prediction. The caption meant extra / missed, and the ground truth had the same clip labeled twice; 23 of 132 label files in their Detect task had such pairs, some CLIPBROWN on CLIPWHITE (read only; their data was not changed). Likely source: accepted suggestions and Label all images, which only skipped repeats with the same label.

- `dataset.box_iou` / `overlapping_pairs`: rectangles with IoU ≥ 0.5, any label. `label_summary` returns `overlapping`; `browse_folder` entries carry `overlap`.
- `labeling._same_place`: a rectangle on an existing rectangle (IoU ≥ 0.5) is a repeat whatever its label, so Label all images never adds a second label to an object.
- labeling.js: ⚠ on rows and in the explorer, filter **Two boxes on one object**, count under the list; suggestions on an existing box start unchecked with a message.
- run-results.js: the mismatch caption reads "N extra · N missed". training-form.js: the data card turns amber with the overlap count.

Verification: Python 133 passed; Node 67 passed. Browser check on an isolated server with a disposable task: explorer ⚠ and filter (2 of 3 labeled images), row warnings naming each other, deleting one box cleared it after auto-save, Train page amber warning, and a second Suggest on an image whose 8 accepted boxes were saved came back with all 8 unchecked and the message. The Results caption was not seen on screen (no run with weights and a saved inference was at hand); the EN/JA key test covers its text. The isolated server stopped once mid-check with no error in its log; after a restart the same steps worked. Not tried on the user's project or in the desktop window.

## Session 2026-12-18 (later): change an annotation's label in place

The user needed to switch a detected box to another label. labeling.js: each row in Annotations has a label menu (labels saved anywhere in the folder, from `/labels/summary`, plus this session's; sorted), **New label…**, and keys 1–9 for the selected annotation. Changes go through the undo history and auto-save.

Verification: Python 132 passed; Node 67 passed. Browser check on an isolated server with a disposable task: menu change, number key, Ctrl+Z, New label and a refused name with a comma; the saved LabelMe file held the expected labels. Not tried in the desktop window or on the user's project.

## Available functionality

- Multi AI setup: import common source images into a project, create independent detection, both-end pose, whole-image classification, or detector-crop classification tasks.
- Single AI setup: select a prepared YOLO dataset or prepared classification train/val folder and train one model.
- Optional import tiling; separate tiled detection/pose workspace creation; provenance-aware train/validation/test splitting.
- LabelMe-compatible browser annotation, unsaved-change/revision guards, save-and-next, keyboard controls, and model-assisted review.
- YOLO, SAM, YOLOE visual/text, and YOLO-World text assistance; predictions run outside the server and require review before saving labels.
- Class assignment for imported images and generated crops; class-folder export and preparation; annotation crop export including fixed output size.
- YOLO training workers, run logs/metrics/checkpoint selection, and importing references to previous runs.
- Run details (metrics, curves, plots), interactive trained-model inference on dataset splits or other images, and weights/related-file export.
- Data augmentation presets with Ultralytics position/color settings and Albumentations robustness effects (blur, noise, compression, lighting), with previews.
- One-click English/Japanese and dark/light switching from the header, saved per user; layout tuned for 1920 × 1080.
- Left/right end crops at import for both-end keypoints (x ranges per side, side from the file name).
- Per-user preferences, single-instance reuse, managed Close, guarded project deletion, and guarded fast-forward startup updates.

## Verification performed for this handoff

On 2026-12-11, in the existing local environment:

| Check | Result |
| --- | --- |
| Python 3.10.7: python -m unittest discover -s aikensa_trainer\tests -q | 77 tests passed; exit 0. |
| Node v24.21.0: node --test aikensa_trainer/tests/test_workflow.js aikensa_trainer/tests/test_training_plan.js | 23 tests passed; exit 0. |

The Python suite deliberately exercises errors, including mocked CUDA out-of-memory and rejected checkpoints, and prints tracebacks and HTTP 403/400 messages while passing. These are not evidence of a real GPU failure.

Not performed: fresh installation, live browser walkthrough, actual model training/inference, GPU verification, inspection of user datasets or trained model quality, or remote repository synchronization. Prior documentation reports RTX 5060 testing; that was not repeated here.

The tool's PowerShell launch failed with “Your Windows doesn't fully support CET. Please install all available Windows updates.” Commands worked through cmd.exe and documentation I/O through Node. Treat this as an observed session/tool limitation; whether ordinary desktop PowerShell startup is affected was not established. No system configuration was changed.

## Resume checklist

1. Read the agent guidance and run git status -sb and git diff. Re-check HEAD and the local edits; this snapshot will become stale.
2. Clarify the next task from the user's new request. There is no required implementation backlog from this handoff.
3. Use .aikensa-venv-cpython\Scripts\python.exe. Other environment folders exist locally but are not the launcher's selected environment.
4. Find the intended user project through Settings or the user's supplied path. The active dataset, class taxonomy, preferred checkpoint, run quality, and production acceptance criteria were not established here; do not guess them from ignored files.
5. Run the baseline tests before risky code changes and targeted checks afterward. Use disposable project data for UI/training verification.
6. Preserve the uncommitted styling edits and the complete project metadata. Review any publish/commit request against the current diff.
7. Refresh this handoff when work resumes and materially changes the state.

## Future considerations, only if requested

See DECISIONS.md for unsupported features. Potential follow-up checks include a fresh-install smoke test, a real small GPU training/inference run, light-mode review of Results with real runs, and favicon/shortcut consistency. Batch auto-labeling, SAHI auto-labeling, resuming a stopped run, segmentation training, and robust dataset versioning remain outside the implemented feature set. App Close does stop all managed workers; it is distinct from a per-run cancel/resume feature.
