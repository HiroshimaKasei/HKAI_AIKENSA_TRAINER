# AIKENSA Trainer: decisions and limitations

## Architecture

- A project is an existing user-selected folder. Job records, logs, weights
  and crop batches live in `.aikensa` inside that folder.
- New projects contain `images` and `.aikensa`; import copies supported images
  recursively under `images`, preserving subfolders. The importer does not
  copy existing annotations and refuses overlapping folders or duplicate image
  basenames; source images are never moved or overwritten.
- A project can contain named detection, pose, and classification workflows
  under `workflows/<name>`. Each is an independent workspace with its own
  imported image copies, labels, runs, and crop batches; the project-level
  workspace remains available for existing data. The configured task is
  enforced for training. Images and labels are not shared or migrated
  automatically; importing copies images only. Named-workflow labeling is
  restricted to its own images in the browser.
- All task workspaces use one five-step UI: Project & task, Images,
  Annotate (Check classes for classification), Train, Results. Project and workspace selectors
  remain visible outside the focused annotation editor. Storage boundaries are unchanged; this is not a migration
  to shared images or annotations. Classification import goes directly to a
  batch, and detector crops use that same review screen. Manual exports are
  advanced tools rather than mandatory steps.
- Annotation locks the outer page to the viewport and contains scrolling
  within the image explorer and inspector. Annotations and Assist share one
  inspector with pinned action buttons. Save & next is explicit and advances
  only after a successful save; it never auto-accepts suggestions, suppresses
  empty-image confirmation, or wraps past the last image. Single-letter
  shortcuts do not intercept text input. Opening a folder selects its first
  image without a sidecar, not a guaranteed unreviewed image.
- Classification training from assigned images prepares a new source-separated
  dataset before starting a run, split within each class so that a small class
  keeps its share of validation images. Each attempt creates a fresh snapshot; a preparation or training
  failure is reported and may leave a valid snapshot for inspection/reuse.
  Unassigned and discarded images are explicitly excluded.
- Training uses Ultralytics YOLO, with explicit CPU or CUDA GPU 0. RTX 5060
  requires a Blackwell-compatible CUDA build of PyTorch. The launcher installs
  PyTorch CUDA 12.8 and the required Python packages into a private venv.
  The installed PyTorch build includes sm_86 (RTX 30 series), which NVIDIA
  documents as forward-compatible with sm_89 (RTX 40 series), and sm_120
  (RTX 5060). Each machine still needs a compatible NVIDIA driver, and the app
  runs a small CUDA operation before starting GPU work. Hardware validation
  has only been performed on the RTX 5060.
- A sub-project is a named group of runs inside one task, not a copy of its
  images or labels. Runs without an `experiment` in job.json are shown under
  Default at read time; their files are not migrated. Renaming and deleting
  sub-projects are not implemented.
- Results lists app runs and their latest metrics. Use **Import previous
  run** for an existing Ultralytics run containing `args.yaml` and
  `weights/best.pt`; this adds a reference without copying the run. If it is
  moved or deleted, the imported weights and metrics will be unavailable.
- GPU free memory and conservative risk warnings are informational, not an
  accurate predictor of out-of-memory errors.
- Detection → classification generates crops without modifying originals,
  using whole-image YOLO or SAHI slicing plus whole-image prediction. SAHI
  defaults to 1920 × 512 slices and 0.2 horizontal / 0 vertical overlap;
  its class-agnostic GREEDYNMM/IoS 0.05 merge follows the reference notebook
  and may merge adjacent detections.
  The user assigns or discards every crop. Export requires at least two source
  images per class, keeps each source entirely in one split, and requires every
  class in both splits. The split uses a deterministic bounded search and can
  reject a complicated grouping even if a valid split theoretically exists.
- Pose supports configurable keypoint count. Two independent lines are two
  separate two-point instances, each ordered consistently. LabelMe grouped
  points are sorted by x as in the original pose notebook. Pose boxes are
  generated from the keypoints with an adjustable margin (Train page, default
  3% of the image size per side, 0.5-50%); drawn rectangles are not used as
  pose boxes.
- The browser editor saves LabelMe JSON alongside source images and retains
  existing sidecar metadata and shape attributes. It rejects unsupported
  masks, invalid coordinates, ambiguous image basenames, mismatched image
  dimensions and non-normalized EXIF orientation instead of silently changing
  them. A revision check prevents overwriting sidecars changed since opening.
  Detection export accepts rectangles; pose export accepts points and
  lines/polylines matching the configured keypoint count. Polygon and circle
  annotations can be edited but cannot be exported to YOLO here.
- YOLO detection/pose and click-prompted SAM run locally in a separate worker
  for the current image. Suggestions are not persisted to the label file
  until the user accepts and saves them. The one exception is **Label all
  images** (2026-12-18, requested by the user): an explicit, confirmed run that
  saves a model's labels into many images at once. It keeps existing labels,
  never saves an image where nothing was found (that would mark it as having no
  objects), and records `aikensaModelLabels` in the LabelMe file so the images
  stay visible as unchecked (◐) until a person saves them. SAM detection boxes are derived
  from mask extents; SAM polygons are exchange-only, not segmentation export.
  Catalog SAM weights download to the per-user model cache; trusted local
  SAM checkpoints are also supported. Incomplete pose predictions are
  skipped with warnings. Prediction job records and logs are stored in the
  project's `.aikensa/autolabel` folder.
- YOLO-World uses an English text prompt; its CLIP text encoder is downloaded
  into the project's `.aikensa/models` on first use. Crop-like visual prompting
  uses a separate YOLOE checkpoint and a user-drawn box in the current image.
  Both produce review-only detection rectangles, not segmentation masks or
  pose points. Similarity results require human review.
- YOLOE also supports one English text description mapped to the user's
  annotation label, using the same original text/visual checkpoint. Prompt-free
  and fused heads are rejected before encoding or inference. MobileCLIP is
  cached in the active workspace's `.aikensa/models`; its first use requires
  internet. The worker temporarily changes its own working directory for that
  download, then restores it even on failure. Text encoding and prediction
  respect the selected device, and annotations remain unchanged until saved.
- Detection/pose conversion optionally slices after source-level splitting;
  partial-object tiles are excluded and export fails if an object would be
  lost. Previously sliced inputs need the supported tile manifest to preserve
  original-source grouping; provenance cannot be inferred from pixels alone.
- Direct detection/pose training prepares a run-local dataset snapshot from
  saved labels in the worker. Configurable train/validation/test percentages
  are rounded to whole source images; all requested splits must include
  positive annotations. The optional test split is held out but is not
  automatically evaluated. Project `.aikensa` data is excluded from scans.
- Checkpoints are executable pickle-based files: use only trusted weights.
- Startup performs a fast-forward-only pull solely for a clean checkout of the
  expected origin with an origin tracking branch. It does not initialize or
  publish a repository. Training data and reference files must not be committed.
- Ultralytics synchronization and integrations are disabled in each worker's
  isolated settings; pretrained-weight downloads can still contact the
  upstream provider when a model name is selected.

## Not yet implemented

Batch auto-labeling, SAHI auto-labeling, resuming a stopped run, segmentation training, and
robust dataset versioning are not implemented. The two-line pose convention does not
enforce that exactly two instances occur in each image.

Known limitations found in the 2026-12-15 code review and not yet fixed:

- The GPU status check (`training.gpu_status`) calls torch in the browser
  server process, which then keeps a CUDA context (a few hundred MB of VRAM)
  for as long as the app runs. Training workers have correspondingly less
  memory on small GPUs.
- Split grouping maps tiles to their original image through the tile manifest.
  If one workspace holds both an original image and tiles made from it, the
  two can still land in different splits. Keep originals and their tiles in
  separate workspaces.

Anomaly detection (anomalib) was evaluated on 2026-12-15 and removed at the
user's request; the app stays YOLO-only for now.

The app is an early local tool, not a validated production training system.
Ultralytics' license and pretrained-model license must be reviewed before
commercial deployment.

## Classification review and dataset snapshots

Classification does not reuse the annotation flow (2026-12-16): a folder of
sorted images already states the class, so importing class folders assigns it.
A whole-image classification task therefore starts empty instead of copying the
project images, which also failed when the project had none. Check classes shows
all completed batches together, filtered by class. Changes are shown at once and
saved one after another; a failed save reloads the stored state.

Class folders are compared with the task by file content, not by path. A picture
without a class receives its folder's class, a person's decision is never
overwritten, and a picture in two class folders stays without a class.

Training uses the whole image by default (`image_area` in job.json; runs without
it used Ultralytics' centered square). The worker replaces the validation
transform with a plain resize; it is stored in the checkpoint. It is nested in a
Compose so that Ultralytics' predictor does not rebuild the centered square. Random
crop is off in this mode. This is not available for exported formats, and the
class imbalance is reported rather than corrected.

Assignments are persisted in the existing batch metadata; imported
images are copied into batches and originals are not modified. Exports are new
class-folder snapshots of assigned images only, with source provenance in
`aikensa-classification.json`; unassigned and discarded images are excluded.
Dataset preparation accepts that snapshot or external class folders, writes a
new train/validation/optional test dataset, and keeps each recorded source in a
single split. External class-folder images without a manifest are treated as
independent sources. A bounded deterministic search reports an error if it
cannot find a split containing every class in each nonzero partition.

## Handoff clarification (2026-12-11)

The current first step is Training setup, with Multi AI and Single AI entry
points. Multi AI tasks can copy common project source images; tasks retain
independent image/annotation storage. Single AI uses supplied prepared datasets.
Import tiling can target the current project/task or classification batch.

Annotation crop export supports bounding-region and fixed-size PNG crops;
fixed-size crops are centered, not resized, and padded black at image edges.
Exports retain source grouping in aikensa-classification.json. This does not
add segmentation training.

The app opens in its own WebView2 window through pywebview, the same way as
HKAI_AIKENSA, instead of the default browser. The server stays a separate hidden
process so that a window failure does not end training. The window is maximized,
not full-screen, because training is used next to other programs. Pinning the
open window to the taskbar is not supported; pin the desktop shortcut.

Managed app Close stops all tracked workers. A single training run can be
stopped from Results: its process tree is ended at once (no wait for the epoch
to finish) and it is marked `stopped`. Runs cannot be resumed, and crop or
prediction jobs have no stop button. Deleting a run is permanent, not a move to
the Recycle Bin, and is refused while it trains or predicts. Project deletion is implemented with confirmation and
backend marker/active-work checks; it is destructive to project contents.

For the inspected Git state, uncommitted UI work, verification results, and
resumption checklist, see [HANDOFF.md](HANDOFF.md).

## Layout without a sidebar; tiling per task (2026-12-21)

The user found the earlier layout barely usable: a fixed project sidebar with two
similar dropdowns (current task, task type), a first page asking Multi AI or
Single AI training, and tiling hidden behind a checkbox that applied to the
project's shared images, which new tasks then silently copied.

- **Location in the header** (Projects › project › task) replaces the sidebar.
  The task type dropdown appears only for the project's own images (projects
  from before tasks), because a task's type is fixed when it is created.
- **Projects page and project page** replace Training setup. Multi/Single is
  gone: Single AI was only training on a prepared dataset, which the Train page
  offers in any task.
- **Tiling is chosen per task, when images are added** (Images → Add images →
  Prepare as: Full images / Grid tiles / Left and right ends). Source images stay
  full size. A new detection or keypoint task starts empty and opens on Images
  with the source images preselected, instead of copying them at creation. This
  costs one click but makes the preparation visible and lets tasks of one project
  use different tiles.
- Importing into the project's source images always copies plain images, even
  if that scope was once set to classification, because tasks copy from them.
- Storage, routes and labels are unchanged; existing projects open as before and
  nothing is migrated.

## Ubuntu, and datasets as one file (2026-12-22)

- **WebKitGTK window on Ubuntu**, from apt, through pywebview's GTK backend. Qt WebEngine from pip was not chosen: Ubuntu 24.04 blocks Chromium's sandbox for programs without an AppArmor profile, and turning the sandbox off would weaken security. The virtual environment therefore uses Ubuntu's own Python with `--system-site-packages`. `--browser` is the fallback.
- **WEBKIT_DISABLE_DMABUF_RENDERER=1** is set by default because WebKitGTK can show a blank window with NVIDIA's driver.
- **One launcher script** (`aikensa-trainer.sh`) for setup, start and menu entry. PyTorch comes from the same CUDA index as on Windows; there is no silent CPU installation.
- **Dataset files hold one task, without runs or weights**, so they stay small and can only add a new task. YOLO exports were not reused: they lose tile groups, group IDs and unlabeled images, and cannot be edited further.

## Data loading workers and live progress (2026-12-22)

- Training used `workers=0` since the first version, without a recorded reason; it is a common precaution on Windows, where every worker is a full process. It is now a per-PC setting, because the best number depends on the machine. **Default 2:** measured on this PC (RTX 5060, 16 threads, 32 GB; yolo26n, 640 px, 120 generated 1680×932 PNG images), it nearly halved the epoch time at batch 2 (12.7 → 7.0 s) and batch 8 (5.7 → 3.1 s). 4 and 8 workers were not faster than 2 at either batch size and used more memory (up to 10.9 GB instead of 6.4). Workers start with the training, so very short trainings gain little.
- A failure that looks like exhausted memory with workers names the setting; the training is not restarted with other settings by itself.
- After **Start training** the Train page stays open, because the live progress is there. It used to switch to Results.

## Retraining keeps the class list of the old model (2026-12-22)

Requested by the user through the AIKENSA session, after a retrained detector came back with its classes in another order and without HOLE. AIKENSA checks parts by class name and, in older versions, by id.

- The class list is always the old model's, followed by new classes. It is written into the dataset, because Ultralytics takes names and order from there, not from the starting weights.
- **Unknown labels need a decision.** Similar names are only suggested: training on a wrong guess would be worse than one more click. Matches change the exported copy, never the saved labels.
- **Classes without labels are kept with a warning,** not dropped. That keeps names and ids, not the ability to find them; only their images do that.
- The training refuses to start if the model file has other classes than when it was chosen, and the finished model is read again and compared.
- Not covered: classification (classes come from folders) and prepared YOLO datasets (their labels are already numbered).

## One-click export, a page that stays still, and dataset rules (2026-12-23)

- **Export model copies last.pt into the download folder without a question,** as the user asked, named project_task(_sub-project). Run numbers are not used in the name, because they change when a run is deleted; the start time is. best.pt is used only when last.pt is missing or damaged, and the page says so.
- **A run opens in place of the list,** and the list redraws only what changed. Before, every refresh rebuilt the panel and scrolled the page.
- **Flip order of keypoints:** Ultralytics exchanges keypoints on a flip only by `flip_idx`. For keypoints ordered from left to right it is now the reversed order; before, it was the identity, so half of the flipped images taught the ends the wrong way round. Ultralytics has one table for both kinds of flip, and they need different ones: level keypoints are reversed by a horizontal flip only, upright ones by a vertical flip only. The table is chosen for the flips in use, and the combination is refused. The manifest keeps both tables (`flip_orders`), so that the worker can check a dataset prepared earlier; datasets from elsewhere keep their own order.
- **Split by a hash of the original's file name,** not by a shuffled list: adding photos hardly moves the others, so scores of successive trainings stay comparable. Where names repeat in different folders, as many folder names as needed are added; by name alone, all "left.png" would go to one side. The number of validation images stays exact. A class on two or more photos is placed on both sides where possible. The division of existing tasks changes once with this version.
- **Folder names name a task,** not workflow.json. A renamed or copied task folder used to block the whole project.
- **Accepting suggestions stays an explicit action,** now also with Enter. Auto-save never saves an empty annotation; it only removes a label file that it created itself during the same visit and that has not changed since.
- **Trainings that ended with the PC or the app** are marked failed when none of this server's workers runs them and their files are older than the server and unchanged for some minutes. A worker on another PC that shares the folder, or one that outlived a killed server, keeps writing and is left alone.

## Replacing labels in several images (2026-12-24)

- **Only images that the user checked are changed,** as the user asked after the first version changed all of them. Nothing is checked at first, not even the open image: it could be out of sight in a long list. The exception is a right-click on an annotation, which points at that image.
- **Check marks stay while the dialog is closed,** so that images can be looked at in the editor in between. They are cleared by a replacement and by another folder or task.
- **One table from old to new labels,** applied at the same time, instead of a single "from/to". The same dialog then renames, merges and exchanges labels.
- **Undo keeps a list of the changed annotations** (index, shape and old label), because two labels that became one cannot be told apart afterwards. The record is written before the first label file, so a replacement cut short by the PC can be taken back too. Undo restores only annotations that still have the same shape and the new label.
- **All files or none:** if a file cannot be written, the ones already changed get their old labels back.
- **Unchecked model labels stay unchecked.** Changing a name says nothing about whether the box is right.
- **Not while labels are being read or written:** refused during Label all images and until a training has made its own copy of the labels.
