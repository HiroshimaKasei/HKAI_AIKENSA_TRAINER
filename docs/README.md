# AIKENSA Trainer

For future development, start with [HANDOFF.md](HANDOFF.md),
[ARCHITECTURE.md](ARCHITECTURE.md), and [DEVELOPMENT.md](DEVELOPMENT.md).

On Windows, double-click `Start AIKENSA Trainer.bat` (for Ubuntu, see
[Ubuntu](#ubuntu)). A first start creates a virtual
environment and downloads the CUDA PyTorch and YOLO dependencies (several GB).
Python 3 with the Windows Python launcher, a recent NVIDIA driver, and internet
access for installation are required. The launcher prefers standard Python
3.10 when available. Model weights may also be downloaded when using a model
name; local trusted checkpoints work without a weights download.
The CUDA build supports NVIDIA RTX 30, 40, and 50 series; GPU execution has
been tested on this machine's RTX 5060 only. CPU remains an explicit option.

After the first start, run `Create AIKENSA Shortcut.bat` once. Its desktop icon
opens AIKENSA Trainer in its own window, without a browser or a console. Run it
again on PCs whose shortcut was made earlier: the old shortcut still works, but
shows a console for a moment. It does not replace a shortcut that points
elsewhere. Dragging this icon to the taskbar pins it; pinning the open window
does not work.

### Ubuntu

Ubuntu 22.04 or newer with a recent NVIDIA driver. In a terminal, as your normal
user (not with `sudo`):

```bash
git clone https://github.com/HiroshimaKasei/HKAI_AIKENSA_TRAINER.git
cd HKAI_AIKENSA_TRAINER
./aikensa-trainer.sh
```

The first start asks for your password to install a few Ubuntu packages (the
window library, the file dialog, Python's venv), then downloads the CUDA PyTorch
and YOLO dependencies (several GB) and opens the window. Afterwards:

- `./aikensa-trainer.sh --shortcut` adds AIKENSA Trainer to the application menu
  and the desktop.
- `./aikensa-trainer.sh --setup` repairs or completes the installation.
- `./aikensa-trainer.sh --browser` shows the app in the web browser, if the
  window does not open or stays blank on your graphics driver.

Settings and logs are in `~/.local/share/aikensa-trainer`. Everything else works
as on Windows. Project and task names follow Windows' naming rules on both, so
folders and datasets can be moved between them.

### The window

The window opens with a loading page that shows three steps:

- **Update:** a clean Git checkout of the AIKENSA Trainer repository is updated
  with `git pull --ff-only`. If Git is missing, files were changed on this PC,
  or the PC is offline, the page says so and the installed version starts.
  Local edits are never reset or overwritten.
- **Program packages:** if an update needs new packages, a setup window installs
  them and then opens the app again.
- **AIKENSA Trainer:** starts the hidden local server. If it cannot start, the
  page shows where the log is.

One Trainer runs per user. Double-clicking the icon again brings the
open window to the front.

Use **Close** in the app header or the window's **X** to exit; both ask first.
Save labels before closing. Closing stops training, predictions, crop jobs and
the server. If only the window fails, training continues: start the app again to
reconnect. The window needs the Microsoft Edge WebView2 Runtime, which is part
of Windows 11. Logs are in `%LOCALAPPDATA%\AIKENSA Trainer\logs`
(Ubuntu: `~/.local/share/aikensa-trainer/logs`).

### Finding your way around

The header always shows where you are: **Projects › project › task**. Click
**Projects** for the list of projects, the project name for its overview, and
use the task list to switch task. The gear button opens **Settings**. There is
no sidebar, so every page, including the annotation editor, uses the full
window.

- **Projects** lists the projects in your projects folder as cards. On first
  start it asks you to **Choose folder…**; **Change folder** switches to another
  one later (this is the same preference as *Parent folder* in Settings).
  **New project** creates one; **Open a project from another folder** opens a
  project saved elsewhere. **Delete** on a card removes a project after
  confirmation.
- **The project page** shows its **Tasks** as cards (type and image count) and
  the project's **Source images**. Click a task to open it: a task with images
  opens in Annotate, an empty one on Images. **New task** asks for a name and a
  type: **Detection**, **Both-end keypoints**, **Whole-image classification**,
  or **Detection crops → classification**.
- Inside a task, the step bar shows **Images → Annotate → Train → Results**
  (Annotate is **Check classes** for classification). Each task has its own
  images, labels and training runs.

Preferences (projects folder, default import folder, language, appearance, data
loading workers) are stored per user in `%LOCALAPPDATA%\AIKENSA Trainer\settings.json`.

**Data loading workers** (Settings → Training, 0–16, default 2) are extra
processes that prepare images while the GPU trains. The number is used by every
training started on this PC from then on. More is not always faster: on the RTX
5060 PC with 1680 × 932 images, an epoch took 12.7 s with 0 workers, 7.0 s with
2, 7.4 s with 4 and 8.7 s with 8 (batch 2), while memory use rose from 2.9 to
10.9 GB. Checking the validation images uses up to twice the number. If a
training stops with a memory or paging file error, lower the number; 0 uses no
extra processes.

### Source images and tiling

The project's **source images** are the original images shared by its tasks,
kept full size. Add them with **Add or view source images** on the project
page. A task does not change them: it copies them when you add images to it.

Each task's **Images** page has one **Add images** card with these choices:

- **Images from:** **Project source images** (copies the project's source
  images into this task) or **Another folder**.
- **Share of images (%):** how many of the folder's images to add. 10% of 300
  images adds 30, picked at random; the page shows the number. Adding again
  continues with images that are not in the task yet, so another 10% adds 30
  different ones and 100% adds the rest. A picture that is already in the task
  is skipped, even if it has another name or comes from another folder. Another
  picture with the name of an existing one is refused. Tiles and end crops count
  separately from full images, so do not add both of the same photos to one task.
- **Prepare as:**
  - **Full images** copies each image as it is.
  - **Grid tiles** cuts each image into overlapping tiles of the width,
    height and overlap you set, so small parts stay large enough for the
    model. Tile width and height follow the largest image in the source: the
    page shows that size and lowers any larger value to it (for example, a
    1024 px height becomes 512 px for 3072 × 512 images). Each field
    remembers the value you entered (1024 px by default), so it goes back up
    for larger images.
  - **Left and right ends** (detection and keypoint tasks, and the project's
    source images) keeps a From x / To x range for left images and one for right images. A
    range keeps the columns from From x up to, but not including, To x (like
    `image[:, from:to]`). Images whose file name contains "left" keep the left
    range, "right" images keep the right range, and images naming neither side
    give one crop of each. A name containing both words, or a range wider than
    an image it applies to, stops the import and nothing is imported. The
    ranges start at 0–512 and the last 512 px of the widest image until you
    edit them.

Each task remembers its own folder, tile size and end ranges. The share starts at
100% again when you open another task.

While images are added, a progress bar shows how many have been processed:
first **Cutting images** (source images, for tiles and end crops), then **Saving
images** (the resulting files). Importing class folders shows the same bar.

A new detection or keypoint task opens on its Images page with **Project source
images** and **Full images** selected: choose the preparation, then **Add
images**. So one project can hold, for example, a detection task on grid tiles
and a keypoint task on end crops of the same originals. Tiles and crops from one
original stay in the same training or validation split. Copies do not
synchronize later edits, and existing annotation files are not copied.

The Train page's **Advanced: tile only for this training run** is different: it
tiles the labeled images when the dataset is built and leaves the task's images
as they are.

**Training on a prepared dataset** (formerly *Single AI training*): create a
task of the right type, then on its Train page choose **Existing YOLO dataset**
(or a prepared train/val folder for classification).

The project's own images (**Project source images** in the task list) can still
be labeled and trained for projects made before tasks existed; the header then
shows a task type list for them. Existing folders are not migrated.

### Retrain an existing model

To replace a model that is in use, its class names and ids must stay the same. A
new training numbers the classes alphabetically from the labels and leaves out
classes without labels. Retraining keeps the old list instead (detection and
keypoint tasks):

1. On the Train page, use **Labeled image folder** as training data. In step 2
   choose **Start from: Retrain an existing model**, then the `.pt` file. Its
   task, classes, image size and keypoints are read and used.
2. Labels the old model does not know are listed. Choose for each one **Same as
   …** (for example CLIPWHITE is WHITECLIP; similar names are suggested) or **New
   class**. Your saved labels are not changed, only the copy for this training.
3. Check **Classes of the new model**: old classes keep their ids, new ones
   follow. Classes without labels are marked. They stay in the list, but the
   model will probably forget how to find them, so add the images and labels
   they were trained on.
4. Start the training. Afterwards the saved model is read again, and the Train
   page and Results say whether the classes are the same as before. Do not
   replace the old model if they report a difference.

Use model files from sources you trust: opening one can run code stored in it.

### Move a dataset to another machine

Label on one machine and train on another, Windows or Ubuntu:

1. Open the task and choose **Images → Export dataset…**, then a folder, for
   example on a USB stick or a shared drive. This writes one file,
   `<project>_<task>_<date>.aikensa.zip`, with the task's images, annotations, class
   assignments, and the record of which tiles belong to the same original.
2. On the other machine, open or create a project and choose **Import
   dataset…** beside **New task**, then the file. It becomes a new task with the
   same name; if that name is taken, `-2` is added. Existing tasks are never
   changed.
3. Open the task and train as usual.

Training runs, weights and the project's source images are not included. To
bring a trained model back, use **Export model** in **Results**. The two copies are
independent: labels changed afterwards are not synchronized. Import checks the
whole file first; a damaged or unknown file adds nothing.

### Export annotation crops

Use **Export crops** in the annotation editor to export labeled regions as PNG
class folders. Rectangle, polygon, and circle regions produce rectangular crops;
points and lines are not crop regions. A fixed width/height centers a crop on
the annotation bounds without resizing the source; regions outside the image
are filled black. Without fixed dimensions, bounds are clipped to the source.
Each export creates a new crops-* folder and a source-provenance manifest.
Keep aikensa-classification.json alongside the images when preparing them for
classification training. This is separate from running a detector to generate
reviewable crop batches.

### Delete a project

Each project card on the Projects page has **Delete**, which asks for confirmation. This removes
project contents, including its task data and outputs; back up anything needed
first. Active work and project-marker checks guard deletion. Do not use deletion
as a troubleshooting step for an ordinary startup or training error.

## One workflow for every task

Inside a task, follow the steps **Images → Annotate (Check classes for
classification) → Train → Results**. The header and step bar stay visible on
every page, including the annotation editor. Choosing another task in the header
stays on the current step, and each page opens again at the position where you
left it. Labels are saved first, or the app asks before discarding them.

1. **Project page:** open a project from **Projects**, then open or create a task.
2. **Images:** add images from the project's source images or another folder,
   as full images, grid tiles or end crops (see
   [Source images and tiling](#source-images-and-tiling)). Supported images are
   copied into the task's `images` folder, preserving subfolders. Existing
   annotation JSON is not copied, and conflicting names are refused.
   Classification adds a class-folder import, described below. Originals stay
   unchanged. **Continue to annotate** resumes existing work.
3. **Annotate:** detection and pose use the annotation canvas; their
   main drawing tools match the task. The **Annotations** and **Assist** buttons
   switch the right-hand panel without moving the canvas. The drawing tools
   stay visible in the canvas toolbar. Save canvas annotations before training.
   In a classification task this step is **Check classes**, described below.
4. **Train:** the page is laid out as three numbered steps, with a readiness
   strip above them and a pinned summary bar with **Start training** below.
   The readiness strip shows the task and workspace, how many saved labels
   were found (with a shortcut back to labeling when there are none), and the
   GPU name and free VRAM. **1 Training data** chooses the data source as
   cards and sets the split with presets (80/20, 70/30, 70/20/10), a live bar
   and a total check. **2 Model** picks the YOLO version and size (n–x cards)
   and shows the starting weights. **3 Training settings** offers Quick check
   (10 epochs), Standard (50) and Thorough (150) presets, image and batch size,
   and the device with live GPU status. **4 Data augmentation** sets how
   training images are varied (see below). Start is disabled, with the reason
   shown, when the split does not total 100%, the checked folder has no saved
   labels, no prepared dataset is chosen, or GPU 0 is selected but unavailable
   (the app does not switch to CPU for you). The start confirmation repeats the
   run summary and the augmentation level. After starting, the page stays open
   and **Training now** at the top of the side column shows the live progress:
   the whole training (epoch, percent, time left), the current epoch (batches,
   then validation images), losses and the latest score, with **Stop training**
   and **Open results**. You can leave the page and come back; the training
   continues. The time left appears after the first epoch. Saved detection/pose
   labels are converted automatically. Classification defaults to **Assigned
   images in this workspace**, shows the number of images per class, and
   prepares a new dataset when training starts. Unassigned/discarded images
   are excluded. Each source remains in one split; every class must occur in
   every nonzero classification split. Small datasets may need a larger
   validation percentage. Training defaults to 80% train, 20% validation and
   no test split. You can still select an **Existing YOLO dataset**.
5. **Results:** monitor runs, logs, validation metrics and checkpoints for the
   active workspace. Each run shows a status badge; active runs show an epoch
   progress bar, failed runs show the error inline, and metrics use readable
   names (Precision, Recall, mAP50, mAP50-95, Top-1 accuracy). **Export
   model** saves a run's model in your download folder. Compare runs using the same dataset and split; see
   **Compare runs with sub-projects** below.
   When a run finishes, a notice appears with a button to its results; the page
   you are on does not change. If a training, crop or prediction worker stops
   unexpectedly (for example its console window is closed), the run or job is
   marked failed and points to its worker.log instead of staying "running".

### What the Train page remembers and checks

- **Settings belong to each task.** They stay while you switch between tasks.
  After a restart, a task goes on with the settings of its newest training. Only
  the box margin and the augmentation are remembered for the whole PC.
- **Class ids** follow the order under **Classes**. An order you typed is kept and
  new labels are added at the end; **Find classes** goes back to alphabetical
  order. The start question lists the ids.
- **"Same class?"** means that two labels look like two spellings of one class,
  for example `CLIP WHITE` and `CLIPWHITE`. Correct the labels if they are. The
  training is not blocked.
- **Keypoints per instance** is read from the labels. If objects have different
  numbers of points, the page says so; correct those labels first.
- **Two trainings at once:** the app names the one that is running and asks before
  it starts another. They share the GPU memory. **Close** also names a training
  that would be lost.
- **Interrupted trainings:** if the PC or the app stopped during a training, the
  run is shown as failed after the next start. This can take up to 5 minutes. The
  weights of its last finished epoch can still be used.
- **Not enough memory:** the message says whether the GPU memory or the PC's
  memory ran out and which setting to lower. Ultralytics may reduce the batch size
  itself during the first epoch; **Training now** then shows the size really used.

### How images are divided into training and validation

Each original photo, with all its tiles and crops, goes to one side. The side
follows from the photo's file name, so photos mostly keep their side when you add
more and trainings stay comparable. A few can still move, because the number of
validation images is exact. Renaming a photo can change its side. Photos with the
same name in different folders (`part_01/left.png`, `part_02/left.png`) are told
apart by their folder.

A class that is on at least two photos is put on both sides where possible, so
there can be slightly more validation images than you chose. Classes without a
validation image are listed with the run: its scores say nothing about them.

**Trainings from before 2026-12-23** used another division. The first retraining of
an older model can therefore be checked on photos that the old model has already
seen, which makes its score look better than it is.

### Data augmentation for robustness

Step **4 Data augmentation** on the Train page varies the training images
randomly every epoch, so the model copes better with blur, noise, lighting and
position changes it did not see in the labeled images. Validation and test
images are never augmented, and source images and labels are never changed.

- **Level:** **Off**, **Light**, **Standard** (Ultralytics defaults plus
  occasional blur, noise and lighting changes; the default) or **Strong
  (robustness)**. Editing any value shows **Custom**. Settings are remembered
  per task type (detection/pose or classification) on this PC.
- **Position and color (Ultralytics):** for detection and pose: hue,
  saturation, brightness, rotation, shift, zoom, horizontal/vertical flip,
  mosaic and MixUp. Boxes and keypoints move with the image. Ultralytics turns
  mosaic off for the last 10 epochs, so very short runs use no mosaic. For
  classification, the existing automatic policy, flip, erasing, crop and color
  settings appear here instead.
  For keypoints that all run the same way, such as the two ends of a line, the app
  keeps the order right in flipped images. Ultralytics allows one order per
  training, so **horizontal and vertical flip cannot be combined** for them; the
  training then stops with a message. Set the vertical flip to 0%.
- **Robustness effects (Albumentations):** blur, motion blur, defocus,
  Gaussian noise, ISO noise, JPEG compression, low resolution,
  brightness/contrast, gamma, local contrast (CLAHE), shadows, sharpen and
  grayscale. Each has a chance (0% = off) and a strength. They change pixels
  only, so every label stays valid; they apply to detection, pose and
  classification.
- **Preview:** under **Customize augmentation**, choose an image or a folder
  (the training source by default) and select **Preview effects** to see the
  original and six random results, each captioned with the effects applied.
  **Next image** / **Previous image** step through a folder.

The effects need the albumentations package, which the launcher installs. If
it is missing, a run with effects fails with a message instead of training
without them. Results → **View results** shows each run's augmentation level
and effects, and **All files…** records them in model-info.json.

### Compare runs with sub-projects

A sub-project is a named group of training runs inside one task, for example
"Baseline" or "Box margin 8%". All sub-projects of a task use the same images
and labels; only the runs are grouped.

- **Train:** choose the **Sub-project** next to **Start training**, or select
  **+ New sub-project…**. The app remembers the last choice for each task.
- **Results:** select a sub-project tab to see only its runs, one row per run
  with its settings and metrics. The best finished value in each column is
  highlighted. Runs are numbered from the oldest within their sub-project;
  hover over a run to see its full ID. **All runs** shows everything.
- **Compare runs:** tick runs to overlay their curves, and choose the metric.
  Up to 12 runs are drawn; the five newest with results are ticked at first.
- **⋯ → Move to sub-project** puts a finished run into another one. This can change
  run numbers, because each sub-project counts its own runs.

Runs from before this feature appear under **Default**. Sub-projects cannot be
renamed or deleted in the app.

### Stop or delete a run

- **Stop** (in Results, on a run that is training) ends it immediately after
  you confirm. The run is marked **Stopped** and cannot be resumed. Weights
  from the last finished epoch, if any, can still be used, exported and tried.
- **⋯ → Delete…** (on a run that is not training) permanently removes the run's
  folder after you confirm: weights, metrics, logs, its prepared dataset copy
  and predictions. The task's images and labels are kept. For an imported run,
  the original run folder is also kept. Export weights first if you need them.

### Export a trained model

Press **Export model** on a run in **Results** (also on the run's own page, and
on the Train page when a training has finished). It copies `last.pt`, the model
after the last epoch, into your download folder. There is nothing to fill in.

- **Name:** project, task and sub-project, for example
  `828XXW0X0P_Clips_Box margin 8%.pt`. The sub-project "Default" is left out. If
  the sub-project has several runs, the start time of the run is added, so the
  files cannot be mixed up: `828XXW0X0P_Clips_2026-12-22_18-56.pt`. Characters
  that file names cannot contain become `-`.
- **Folder:** the download folder your system is set to. On Ubuntu that is the
  one of your desktop, for example `~/ダウンロード` with a Japanese desktop.
- **Show in folder** in the notice opens the folder with the file selected.
- Existing files are never overwritten: another model with the same name gets
  ` (1)`. The same model is not copied twice.
- A run without a usable `last.pt` (some imported runs, or a training stopped
  while it was being saved) gives `best.pt`; the notice says so. Exporting is not
  possible while the training is running.

**All files…** on the run's page asks for a folder and saves last.pt, best.pt,
args.yaml, the dataset YAML, results.csv, the plots, model-info.json (classes,
settings, final metrics) and a README there, in a new folder with the same name.

### Review a run and try the trained model

In **Results**, select **View results** on a run. It opens in place of the list;
**All runs** goes back. While a run is still training, its details update in
place every 30 seconds (a **Live** line shows the epoch and the last update time,
with **Refresh now**), and nothing else on the page moves.

- **Metrics:** final-epoch validation metrics as cards (Precision, Recall,
  mAP50, mAP50-95; Pose mAP for pose; Top-1/Top-5 accuracy for
  classification), each with its best value and epoch. best.pt is the epoch
  with the best overall score.
- **Training curves:** choose any metric or loss column from results.csv;
  hover to read per-epoch values.
- **Training plots:** the Ultralytics images saved with the run (results,
  confusion matrix, PR/F1 curves, validation predictions).
- **Try the model:** run the model you export (last.pt; best.pt while the run is
  training) on the run's **Validation**, **Test** or
  **Training** images, or on **Other images…** (an image or a folder). Choose
  GPU 0 or CPU explicitly (no automatic fallback) and a maximum image count
  (default 200, up to 2000). Inference runs in a background worker and results
  appear as they arrive. Predictions are kept down to 5% confidence, so the
  **Confidence** slider updates boxes, counts, and precision/recall against the
  dataset labels (IoU ≥ 0.5) instantly without rerunning the model. Dataset
  images show ground truth as dashed outlines (toggle **Show ground truth**);
  classification shows the top-5 classes with the folder label and a
  correct/wrong verdict. Under a detection image, a mismatch reads
  "N extra · N missed": extra predictions with no ground-truth box, and
  ground-truth boxes no prediction matched. If a prediction looks right but a
  box is missed, the object may be labeled twice (see **Two boxes on one
  object** below). Filter the list to images with or without
  predictions, ones that differ from ground truth, or unreadable files. Click an
  image name to show it; use ← → (or ↑ ↓ in the list) to step through. Zoom the
  image with the mouse wheel, **+** / **−** or the zoom buttons, drag to move
  around, double-click to zoom in or back to **Fit**, and press 0 to fit. Images
  are sent at up to 3200 px so zoomed details stay sharp. Earlier inference results stay available under
  **Previous results**. Source images and labels are never modified; results
  are stored under the run's `inference` folder.
  **Found per class** shows how many labeled objects or images of each class were
  found, the weakest first. For keypoints, the largest distance from the label is
  shown in pixels, and two ends found in swapped places are pointed out.
- **Retrain this model** (also in the **⋯** menu) opens the Train page with this
  model as the starting point, so its classes keep their names and ids. **⋯ → Use
  for label suggestions** selects it in Assist and for detector crops, and **⋯ →
  Show log** shows the training log.
- **Training plots** belong to best.pt; click one to enlarge it.

### Tile images before annotation

In **Project & task → Tile images**, choose an image or folder, tile width and
height in pixels, and an overlap percentage. The source defaults to the active
workspace's images folder. Enter a new workspace name, choose detection or pose,
and select **Create tiles and annotate**. The new workspace opens on its first
tile. Tiles start unlabeled and are saved as PNGs at the requested resolution.

Overlap applies in both directions. The last tile can overlap more to cover the
image edge. Tile width and height are capped at the largest source image's
width and height; images smaller than the tile are padded. A manifest records each
tile's original image and crop coordinates. When you train from the saved labels,
tiles from the same original go into the same train, validation, or test split.

### Classification with OK and NG folders

In classification each image gets one class; there are no boxes or points to
draw. If you already have one folder with OK images and one with NG images, the
folders are the annotation:

1. **Project page → New task:** choose the type **Whole-image classification**.
   The project needs no source images for this.
2. **Images → Images already sorted into folders:** choose the folder for OK and
   the folder for NG, then **Import**. Subfolders are included. Add more classes
   with **Add class**, or use **Fill from a parent folder…** to make one class
   from each subfolder. Class names use A–Z, 0–9, `_` and `-`.
   - Images are copied; your folders are not changed.
   - A picture that is already in the task is not copied again. If it had no
     class, it gets the class of its folder; a class you already gave it is kept.
   - A picture that is in both folders is imported without a class and shown
     first, so that you can decide.
   - You can import more folders later in the same way.
3. **Check classes:** look through each class and correct mistakes. Click an image
   and press the class button, or use the keyboard: **1–9** class, **0** no class,
   **X** discard, arrows to move, **Ctrl+A** select all, **Ctrl+Z** undo. Ctrl or
   Shift + click selects several images. **Full size** shows the image at its
   original size. Changes save immediately. The line below the class tabs says
   whether training can start.
4. **Train:** the Assigned images source is already chosen. Every class needs at
   least two source images (three with a test split). The split is made within
   each class, so a small NG class keeps its share of the validation images.

Images that are not sorted yet go through **Images not sorted yet**; they arrive
without a class and you choose it in Check classes.

**Part of the image the model sees** (Train, step 3) is **Whole image** by default:
the image is resized to a square and nothing is cut off. **Centered square only**
is what YOLO classification does on its own; on a 4472 × 423 image it sees only
the middle tenth. With Whole image the random crop augmentation is off, because
it could cut the defect out of an NG image. Long images lose detail when they are
made square, so use a larger image size for small defects. A `.pt` trained with
Whole image keeps this behaviour when Ultralytics loads it elsewhere. Other
export formats do not contain it: there, resize the whole image to the square
image size yourself.

If one class has far more images than the other, top-1 accuracy is misleading:
with 1,500 OK and 100 NG images, always answering OK is already 94% correct.
Check the NG images in Results, and add NG images if you can. The app does not
balance the classes.

### Optional classification inputs and exports

In a classification workspace, **Images → Optional: classify detected parts**
runs a trusted detection checkpoint on a source folder. Use a checkpoint from
any workspace. Choose **YOLO** (whole image) or **SAHI** (sliced plus whole image).
SAHI defaults to 1920 × 512 pixels with horizontal overlap 0.2 and vertical
overlap 0, and merges class-agnostically with GREEDYNMM/IoS 0.05. Inspect crops:
nearby parts can be merged. Larger slices may require more GPU memory.

Generated crops open in Check classes like imported images.
Running batches refresh automatically; failures are shown beside the batch.
There is no separate crop-review or crop-export workflow.

For reusable class folders, expand **Advanced: export class folders** in the
Check classes step. The exported folder is filled in under **Advanced: dataset
tools**, where you can prepare it or browse to external class folders. Manual
LabelMe conversion is also available under Train's advanced dataset tools.
These tools are optional; normal training does not require an export step.
Exports and prepared datasets always use new folders, never overwrite existing
snapshots, and preserve recorded source grouping.

The project layout is:

```text
Project/
  images/                   project-level (legacy) images and label JSON
  .aikensa/project.json     project metadata
  .aikensa/runs/            project-level training runs
  .aikensa/crops/           project-level crop batches
  workflows/<name>/
    images/                 independent imported images and label JSON
    .aikensa/workflow.json  workflow name and task
    .aikensa/runs/          workflow training runs and weights
    .aikensa/experiments.json  named sub-projects (created when first needed)
    .aikensa/crops/         workflow crop batches
    classification/organized/  exported class-folder snapshots
    classification/datasets/   prepared classification datasets
```

To rename a task, close the app and rename its folder under `workflows`. The older
runs keep their weights and metrics, but **Try the model** no longer offers their
validation images. A copied task folder appears as a task of its own.

Switch languages with one click on **日本語** / **EN**, and switch light/dark
mode with one click on the sun/moon button beside them. The change applies at
once on every page, including the labeling editor and Results, and is saved in
the same per-user settings, so the app reopens in the same language and theme.
The layout is designed for a 1920 × 1080 PC screen: pages use up to about
1480 px of content (the annotation editor and Train use the full width), and the
labeling image list is wider so typical file names stay on one line. Windows down
to about 1280 px keep the same layout; smaller ones stack the columns.
Runtime/library
errors and training logs may remain in English.
Read [DECISIONS.md](DECISIONS.md) for limitations before use.

## Development checks

Run the backend tests in the application environment:
`.aikensa-venv-cpython\Scripts\python.exe -m unittest discover -s aikensa_trainer\tests -v`.
With Node.js installed, run the dependency-free navigation tests:
`node --test aikensa_trainer/tests/test_*.js`.

## Labeling workflow

1. Open **Annotate**. The editor opens the first image without a saved
   sidecar in the current folder, or the first image if all have sidecars.
   Use the thumbnail explorer to choose another image; **Images** toggles that
   explorer, and **Folder options** contains Browse, Parent and Refresh.
   Draw rectangles for detection, or points and lines for pose. **Label** starts
   with the last label used in this task. If it is empty, the app asks for the
   name after the first shape; for polygons and the model tools, enter it first.
   Images that cannot be opened are skipped, and the message names them. Existing compatible LabelMe JSON files open
   automatically; the dot beside a filename indicates a sidecar exists, not
   that it has been reviewed. In a named workflow, browse only within its
   imported images folder; the project-level workspace can also browse external folders.
2. Select an annotation in the list or on the canvas to drag it, one of its
   vertices, or any corner of a rectangle. With a drawing tool, a click without
   dragging selects the annotation there. **Right-click** an annotation on the image, with any tool, to
   change its label: click the label or press its number. With several
   selected, the menu changes all of them. Model suggestions that are not
   accepted yet can be changed the same way, or with the menu on their row in
   **Assist**. You can also pick the label in the menu on an annotation's row
   in **Annotations**; **New label…** asks for a name. Or select the
   annotation and press **1–9**: the numbers match the menu, which lists the
   labels used in this folder in alphabetical order. The change can be undone
   and is auto-saved like any edit. Change the group ID with **Apply to selected**. Use the
   trash button beside an annotation to remove that row and **Undo** to restore it.
   **Colours:** each label has its own colour, on the image and in the list;
   labels are coloured in alphabetical order, as classes are in Results (after
   ten labels the colours repeat).
   **Several annotations at once:** with **Select**, drag a box around them. It
   takes every annotation it touches. Start on an empty spot, or hold **Shift**
   to start on top of an annotation or to add to the selection; **Ctrl+click**
   adds or removes one, and **Ctrl+A** selects all. Then choose a label under
   **Change label to…** or press **1–9** to change all of them, press **Delete**
   to remove them, or drag one to move them together. **Apply to selected** sets
   the label and group ID of all of them (different group IDs are kept when the
   field is empty). Each of these is one step for **Undo**.
   **A wrong label in many images:** see
   [Replace labels in several images](#replace-labels-in-several-images).
   **Two boxes on one object:** two rectangles that overlap by at least half are
   treated as the same object labeled twice. Their rows show ⚠ and name each
   other; the image shows ⚠ in the explorer, the filter **Two boxes on one
   object** lists those images, and the count under the list and the Train
   page report them. Delete one box, or change its label if they are different
   objects that happen to overlap. Left in, the duplicate is always counted as
   missed in validation, and two different labels teach the model that the
   object is both.
   Use Fit, the mouse wheel or zoom controls, and the Pan tool or middle-mouse
   dragging to move around the image. Zoom and position stay for the next image
   of the same size, so check the rest of a long image as well; **Fit** (F) shows
   all of it. For polygons or polylines, click each vertex and
   press Enter (or double-click) to finish. Escape cancels a draft;
   Ctrl+Z/Ctrl+Y undo/redo and Delete removes the selected annotation when
   focus is outside a text field.
3. **Save labels** writes a same-name LabelMe JSON beside the original image;
   the image itself is not modified. Saving an empty annotation asks for
   confirmation. Save before moving to another image or folder; leaving with
   unsaved changes asks for confirmation. If the JSON changed externally,
   saving is refused: click the open image in the list to reload it before saving
   again. Images added or removed outside the app appear after **Folder options →
   Refresh**.
   **Save & next** saves and opens the next image in the current folder only
   after saving succeeds. A failed save, cancelled empty-label confirmation,
   unfinished shape, or unreviewed model suggestion prevents advancement.
   The last image is saved without wrapping to the beginning.
   **Auto-save** (next to Save labels, on by default) saves about 1.5 seconds
   after each change and before you open another image, folder or workflow
   step. You can go on editing meanwhile. It never saves pending model suggestions
   or an unfinished shape. If you remove everything you have just drawn on an
   unlabeled image, its new label file is removed too. If you remove everything
   from an image that was labeled before, nothing is saved until you decide: the
   app asks whether to keep it as an image without objects. A failed auto-save is
   shown in the status line and retried only after the next change. Turning
   the checkbox off restores manual saving; the choice is remembered.
4. Choose **Continue to training** or the **Train** step.
   When exploring project images, this selects the project's entire images
   folder, including its subfolders; for other folders it selects the current
   folder. The app finds class names in saved annotations recursively.
   Choose detection or pose, model, keypoint count when applicable, and
   train/validation/test percentages totaling 100. For pose, **Keypoint box
   margin (% of image)** sets the box YOLO pose needs around each object (see
   below). Optionally set a tile
   size and overlap. Press **Start training**; preparation and training run
   in the background, with progress and errors under **Results**.

### Fast annotation controls

The canvas stays fixed while the image explorer and right-hand inspector scroll
independently. Model actions remain at the bottom of the Assist panel. The editor
keeps the header and a compact step bar, so **Images**, **Train** and the other
steps are one click away; the rest of the window is the editor.
Recent annotation labels are offered as input suggestions within the current
workspace, and the selected drawing tool and model settings are retained between
images. After prediction, Model setup collapses so suggestions are visible.

- **Ctrl+S**: save; **Ctrl+Enter**: save and next (also work from a text field).
- **A / D**: previous / next. These and **Save & next** stay within the explorer's
  filter, for example **Model labels to check**.
- **Enter**: accept the checked suggestions, when no shape is being drawn.
- **V / B / P / L**: select / rectangle / point / line, where supported by the task.
- **E**: draw a visual example; **R**: refine a box with SAM; **F**: fit the
  image; **G**: generate suggestions.
- Single-letter shortcuts are disabled while typing. Existing Undo/Redo,
  Delete, Escape and Enter-to-finish controls remain available.

Use **Help & shortcuts** below the canvas for a reminder. No labels or model
suggestions are automatically accepted or saved just by moving between images.

### Model-assisted labeling

Open an image and a project. Select **Assist → Model setup**, then choose a
trusted local YOLO detection or pose checkpoint, select the matching method,
device and confidence, and select **Suggest labels**. In Results, **⋯ → Use
for label suggestions** on a run also fills the checkpoint field. Suggestions are shown as dashed shapes
and in a list; uncheck unwanted suggestions, accept the rest or discard all,
then edit accepted shapes and **Save labels**. No
annotation file is changed until you save. **Suggest labels** runs on the
current image only. Pose detections with missing or low-confidence keypoints
are skipped and reported.

#### Label all images

**Label all images**, in the Assist panel below the model setup, runs the model
on every image in the explorer's folder and its subfolders and saves what it
finds into each image's label file, without asking per image. It works with
YOLO detection, YOLO pose and YOLOE text prompt (the methods that need no click
or example box).

- **Only images without labels** (default) leaves labeled images untouched and
  skips them without running the model. **All images, keeping their labels**
  also adds labels to labeled images: existing labels are kept, and a box is
  not added where a box already covers the object (overlapping by at least
  half), whatever its label. Other shapes are skipped when they repeat one with
  the same label.
- **Suggest labels** leaves a suggested box unchecked when a box is already on
  that object, and says how many it unchecked; tick it to add it anyway.
- Images where the model finds nothing stay unlabeled; they are not saved as
  images without objects.
- Before it starts, save or discard the changes to the open image, and confirm
  the dialog that names the model and the number of images. Progress shows
  below the button; **Stop** ends the run, and images already done keep their
  labels. Suggest labels waits while a run is going.
- Labels saved by a model are marked **◐** in the explorer. Choose
  **Model labels to check** in the explorer's filter to go through them. Saving
  an image (Ctrl+S, Save labels, Save & next, or an auto-saved edit) marks it as
  checked. The Train page reports how many labeled images still have unchecked
  model labels; training uses them either way.

#### Replace labels in several images

When a model gave many parts the wrong label, change them together instead of
image by image. Choose **Replace labels…** below the list in **Annotations** (or
below **Label all images** in **Assist**), or right-click one of the wrong
annotations and choose **Replace in several images…**.

- **Check the images on the left.** Only checked images are changed. The list has
  every labeled image of the folder and its subfolders with its labels, and
  nothing is checked at first (after a right-click: the image you clicked in).
  **Shift+click** checks all images in between, **All … images** checks all that
  are listed, and the field above filters by name or label, for example
  CLIPWHITE. The arrow keys move through the list and **Space** checks an image.
- Point at an image to see it below with its annotations. To look closer, close
  the dialog and open the image in the editor: the check marks are still there
  when you come back. **… checked** shows only the checked images.
- **Choose on the right what a label becomes:** another label, or **New label…**.
  **Change all to…** gives every label the same new one. The numbers count the
  checked images only.
- Several labels can change together, so two mixed-up labels can be exchanged:
  set CLIPBROWN to CLIPWHITE and CLIPWHITE to CLIPBROWN.
- **Only model labels that are not checked yet** leaves everything you labeled or
  checked yourself as it is. It is shown when the folder has images marked ◐,
  and they keep that mark: replacing a label is not checking it.
- Only the label changes. Position, shape, group ID and images stay the same.
- **Undo** in the message takes the replacement back. Later, open the dialog
  again: it shows the last replacement with its own **Undo**. Up to 20
  replacements can be taken back, the newest first, also after two labels became
  one. Annotations that you edited or removed since then stay as they are.
- The open image is saved first when Auto-save is on; otherwise save or discard
  its changes. Replacing waits while Label all images runs or while a training
  is reading the labels.
- Models that are already trained keep their class names. Train again to use the
  new labels.

For suggestions that are not accepted yet, use **Change all … to…** above their
list in **Assist**. It changes the ticked ones.

Choose **SAM box** in the canvas toolbar, enter the object's label, and drag
a rough rectangle around one object. On release, SAM segments the object and
adds a tight rectangle around mask pixels inside the rough box. Use **Select**
to adjust the result, **Undo** to remove it, and **Save labels** to write it
to the annotation file.

For SAM, select MobileSAM, SAM, SAM 2 or SAM 2.1 from the **SAM model** menu.
Built-in SAM and YOLOE checkpoints download automatically when selected and
are reused across projects and app restarts. On Windows, the app saves them
under `%LOCALAPPDATA%\AIKENSA Trainer\models`. Choose **Local checkpoint…**
to use a trusted file you already have. Keep the original filename for SAM
checkpoints. Enter the desired class label and choose **SAM → detection box**
or **SAM → polygon**. Left-click inside the object to add positive points.
Ctrl+left-click areas to exclude. Use **Suggest labels** to apply the points
together or **Clear SAM points** to start over. The box is computed
from the mask and is suitable for detection training; polygon output is
for LabelMe exchange only and cannot be exported to YOLO by this app.
SAM does not infer pose keypoints. Use a smaller model or CPU if GPU memory
is insufficient.

Select **Visual prompt (YOLOE / SAM)** or **Example box** in the canvas toolbar,
then choose a method:

- **YOLOE: find similar objects** searches using the selected YOLOE model.
- **SAM: segment the boxed object** uses the selected SAM model, such as SAM 2 Tiny.
  SAM 2 segments the object in the box; it does not search for other similar objects.
- **YOLOE search + SAM refinement** uses both checkpoints: YOLOE finds similar
  objects, then SAM segments each detected box. Choose a detection rectangle
  derived from each mask or a polygon. SAM polygons cannot be exported to YOLO
  by this app.

Select the model or models to use, enter the desired label, then drag
around a representative object in the current image. Select **Suggest labels**,
review the detection boxes, accept or discard them, and save. Use **Clear
example** or draw another box to change the prompt. The example is an
image-region prompt, not a saved crop or annotation. It searches only the
current image; it is not guaranteed to match every similar part.

GPU predictions check available memory and warn when it is low; the thresholds
are rough heuristics and cannot guarantee a model will fit. An out-of-memory
failure is reported explicitly. Close other GPU applications, use a smaller
checkpoint, or choose CPU if needed. Models run sequentially in the combined
workflow to reduce peak GPU memory.

For **YOLOE → text prompt**, use the **YOLOE model** menu to choose from the same
YOLOE-11, YOLOE-26 and YOLOE-v8 checkpoints as visual prompting.
Enter one English object description, such as `metal bolt`, and the desired
annotation **Label**. Select **Suggest labels**, review the detection-box
suggestions, accept the desired results, then save. No example box is needed.
The description guides the search; the Label determines the saved class name.
Both prompt modes operate on the current image, not the entire dataset.

YOLOE text prompting downloads a MobileCLIP text encoder on first use into the
active workspace's `.aikensa\models` folder (`mobileclip_blt.ts` for YOLOE-11/v8,
`mobileclip2_b.ts` for YOLOE-26). Internet access and additional disk space are
required until the encoder is cached; the CLIP tokenizer dependency is already
installed by the launcher. Both the text encoder and prediction use the selected
CPU/GPU device. Visual prompting does not need a text encoder. Prompt-free
(`-pf`) and fused/fine-tuned checkpoints are rejected for both prompting modes;
use the original text/visual checkpoint instead. Model failures, including GPU
out-of-memory errors, are displayed without silently switching to CPU.

For **YOLO-World → text prompt**, browse to a compatible YOLO-World checkpoint
(for example `yolov8s-worldv2.pt`), enter an English description such as
`metal bolt`, and enter the class label to assign to the results. YOLO-World
uses text, not image crops; YOLOE supports both text and visual prompts.
On the first text search, CLIP text-encoder weights are downloaded into the
project's `.aikensa\models` folder, requiring internet and additional disk
space. The launcher installs the CLIP dependency from GitHub and needs Git.
YOLO-World returns detection rectangles, not segmentation or keypoints.
Official checkpoint information is available for
[YOLOE](https://docs.ultralytics.com/models/yoloe/) and
[YOLO-World](https://docs.ultralytics.com/models/yolo-world/).

The app creates a separate dataset snapshot within the run's
`.aikensa\runs` folder; it does not modify source images or require manual
LabelMe-to-YOLO conversion. It scans JSON files recursively, excluding the
project's `.aikensa` directory; unrelated JSON files in the image folder
can cause errors. Images without JSON are not included. At least two labeled
source images are needed, or three if test is nonzero. Each requested split
must contain a positive annotation. Splits are rounded to whole source
images with at least one per nonzero split, so small datasets may not match
percentages exactly; see [How images are divided](#how-images-are-divided-into-training-and-validation).
The optional test split is held out, not automatically
evaluated. Each split is assigned before slicing. Class names cannot contain
commas. Existing datasets and manual export remain available separately.

Detection export accepts only rectangles. Pose export accepts individual
points for one-keypoint instances, grouped points for multi-keypoint instances,
or lines/polylines with the specified number of points. Give points on the
same multi-keypoint instance the same group ID and class; grouped points are
ordered by x, then y. For two independent skeleton lines, draw two separate
lines and set the keypoint count to 2; the exporter does not enforce exactly
two lines per image. Draw all lines in the same direction, for example always from
the left end to the right end: the first point is keypoint 1. If some labels go the
other way, the app says so.

**Keypoint models trained before 2026-12-23** with horizontal flip learned the two
ends partly exchanged. Train them again if it matters which end is which. This also
applies to keypoint datasets prepared before that date under **Advanced: dataset
tools**: create them again before training on them.

Pose boxes are not drawn; rectangles are ignored for pose. Each object's box is
the tightest box around its keypoints, widened on each side by the **Keypoint
box margin** percentage of the image width and height and clipped to the image.
The default is 3%, as in the original pose notebook; the Train page accepts 0.5%
to 50% (a single point or a level line would have no area at 0%) and
remembers the value on this PC. With one keypoint and 3%, a 512 × 300 image
gets a box of about 31 × 18 px around the point. The Train summary shows the
margin, and each run's job.json and dataset manifest.json record it. The manual
LabelMe conversion under advanced dataset tools always uses 3%.

Polygon and circle shapes can be saved for LabelMe
exchange, but cannot be exported to YOLO by this app. Unsupported shapes
cause an explicit conversion error rather than being skipped.
