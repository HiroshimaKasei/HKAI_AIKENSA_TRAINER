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

Use `Create AIKENSA Shortcut.bat` to create a desktop shortcut with the
AIKENSA icon, or update the icon on an existing shortcut to this installation.
It will not replace a shortcut pointing elsewhere. Keep the
launcher window open while working; closing it stops the web server.

In **Settings**, choose a project parent folder and optionally a default image
import folder, language and appearance, then save. Preferences are stored per
Windows user in `%LOCALAPPDATA%\AIKENSA Trainer\settings.json`. On the
dashboard, **Project explorer** lists immediate subfolders of that parent
containing `.aikensa`; select one to open it. Use **Refresh** after adding
or removing projects externally. Other folders can still be opened with
**Browse**. To create a project, enter a project name and select **Create project**.
Under **Project workflows**, create named detection, pose/keypoint, or
classification workspaces. Select the active workspace before importing,
labeling, training, or reviewing runs. Each workflow has its own image copies,
labels, runs, and crop batches. Import the same source folder separately into
different workflows if both detection and pose labels are needed; existing
sidecars are not copied. The project-level workspace keeps existing projects
and data usable without migration. Selecting another workspace asks before
discarding unsaved labels. In a named workspace, the label explorer is limited
to that workspace's `images` folder, and the training task is fixed to its type.

Choose a source folder under **Import images** and import;
supported images are copied into the active workspace's `images` folder, preserving
subfolders. Originals remain unchanged. The importer copies images only, not
existing annotation JSON; it refuses conflicting filenames and basenames
instead of overwriting them. You can also open an existing project and use
**Open image explorer**.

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
    .aikensa/crops/         workflow crop batches
    classification/organized/  exported class-folder snapshots
    classification/datasets/   prepared classification datasets
```

1. Select the relevant workflow. Label images in **Label images** and save them.
2. Select **Train labeled images** and choose train, validation and test
   percentages, a task, and a trusted YOLO model in **Train model**. No manual
   conversion is required. Choose GPU 0 or CPU explicitly. Select a YOLOv8, YOLO11, or YOLO26 version and
   n/s/m/l/x model size, or browse to a custom checkpoint. See logs and
   validation metrics on the dashboard.
3. For classification, select a classification workflow. To classify whole
   images, open **Classify images**, browse to a folder, and select **Import**.
   The importer copies images into a new workspace batch; originals are not
   modified. Alternatively, open **Detection → classification**, browse to a
   detection checkpoint (including one in another workflow's `.aikensa/runs`
   folder), and generate crops with **YOLO** (whole-image) or **SAHI**
   (sliced plus whole-image). Open **Classify images** to review those crops.
   SAHI defaults to 1920 × 512 pixels with horizontal overlap
   0.2 and vertical overlap 0, as in the classification preparation
   reference. Adjust dimensions and overlaps if needed. SAHI merges
   overlapping detections class-agnostically with GREEDYNMM, IoS 0.05;
   inspect results because nearby parts can be merged. Larger slices can
   increase GPU memory use.
4. In **Classify images**, choose a batch on the left and select an image.
   Enter a class such as `OK`, `NG`, or `CLIPHANIRE` and assign it. The right
   side groups assigned images across completed batches; select one to
   reassign or unassign it. Discarded and unassigned images remain in the
   explorer but are excluded from export. Assignment is saved immediately.
5. **Export classified images** copies all assigned images from completed
   batches into class folders and opens **Dataset preparation** with the
   exported folder selected. The default destination is a unique folder under
   `classification/organized`; choose a different new folder if desired.
   Re-export after changes to create a new snapshot; existing folders are never
   overwritten. You may instead browse to an existing folder with one
   subfolder per class in **Prepare classification dataset**.
6. Set train, validation and optional test percentages and create the dataset.
   The default is a unique folder under `classification/datasets`. Every class
   must have enough distinct source images for each nonzero split. For an
   AIKENSA organized export, crops from the same source stay in the same split;
   for external class folders, each file is treated as an independent source.
   The prepared dataset is selected automatically for classification training.
   If working in a detection or pose workflow, switch to a classification
   workflow and browse to the dataset before training.

Switch languages using **日本語** / **EN**, and switch light/dark mode using
the icon beside them. These choices are saved in the same per-user settings.
Runtime/library
errors and training logs may remain in English.
Read [DECISIONS.md](DECISIONS.md) for limitations before use.

## Labeling workflow

1. Open **Label images**, use **Browse** to choose an image folder, and open
   an image using the thumbnail explorer. Enter a label and draw rectangles for detection,
   or points and lines for pose. Existing compatible LabelMe JSON files open
   automatically; the dot beside a filename indicates a sidecar exists, not
   that it has been reviewed. In a named workflow, browse only within its
   imported images folder; the project-level workspace can also browse external folders.
2. Select an annotation in the list or on the canvas to drag it or its
   vertices. Change its label or group ID with **Apply to selected**. Use
   **   Delete selected**, Undo/Redo, Fit, the zoom controls or mouse wheel, and
   the Pan tool or middle-mouse dragging as needed. For polygons or polylines, click each vertex and
   press Enter (or double-click) to finish. Escape cancels a draft;
   Ctrl+Z/Ctrl+Y undo/redo and Delete removes the selected annotation when
   focus is outside a text field.
3. **Save labels** writes a same-name LabelMe JSON beside the original image;
   the image itself is not modified. Saving an empty annotation asks for
   confirmation. Save before moving to another image or folder; leaving with
   unsaved changes asks for confirmation. If the JSON changed externally,
   saving is refused: reopen the image to reload it before saving again.
4. Open a project on the dashboard, then choose **Train labeled images**.
   When exploring project images, this selects the project's entire images
   folder, including its subfolders; for other folders it selects the current
   folder. The app finds class names in saved annotations recursively.
   Choose detection or pose, model, keypoint count when applicable, and
   train/validation/test percentages totaling 100. Optionally set a tile
   size and overlap. Press **Start training**; preparation and training run
   in the background, with progress and errors on the dashboard.

### Model-assisted labeling

Open an image and a project. Under **Model-assisted labeling**, choose a
trusted local YOLO detection or pose checkpoint, select the matching method,
device and confidence, and select **Suggest labels**. The dashboard's **Use**
button also fills the checkpoint field. Suggestions are shown as dashed shapes
and in a list; uncheck unwanted suggestions, accept the rest or discard all,
then edit accepted shapes and **Save labels**. No
annotation file is changed until you save. Predictions run on the current
image, not the whole folder. Pose detections with missing or low-confidence
keypoints are skipped and reported.

For SAM, select a model from MobileSAM, SAM, SAM 2 or SAM 2.1, then browse
to the corresponding local `.pt` checkpoint using its original filename. Enter the desired
class label, select **SAM point**, click the object, and choose **SAM →
detection box** or **SAM → polygon** before suggesting. The box is computed
from the mask and is suitable for detection training; polygon output is
for LabelMe exchange only and cannot be exported to YOLO by this app.
SAM does not infer pose keypoints. Use a smaller model or CPU if GPU memory
is insufficient. Checkpoint files must be trusted, and SAM weights are not
included or automatically downloaded. See the official
[SAM model documentation](https://docs.ultralytics.com/models/sam/) for
available checkpoints.

Select **Visual example** or the **Example box** tool and choose a method:

- **YOLOE: find similar objects** searches using a trusted, unfused visual-prompt-capable
  checkpoint such as [yoloe-11s-seg.pt](https://github.com/ultralytics/assets/releases/download/v8.3.0/yoloe-11s-seg.pt).
- **SAM: segment the boxed object** uses a selected SAM checkpoint, such as
  [SAM 2 Tiny](https://github.com/ultralytics/assets/releases/download/v8.4.0/sam2_t.pt).
  SAM 2 segments the object in the box; it does not search for other similar objects.
- **YOLOE search + SAM refinement** uses both checkpoints: YOLOE finds similar
  objects, then SAM segments each detected box. Choose a detection rectangle
  derived from each mask or a polygon. SAM polygons cannot be exported to YOLO
  by this app.

Browse to the matching trusted local checkpoint(s), enter the desired label, then drag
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

For **Open vocabulary → text (YOLO-World)**, browse to a compatible YOLO-World checkpoint
(for example `yolov8s-worldv2.pt`), enter an English description such as
`metal bolt`, and enter the class label to assign to the results. YOLO-World
uses text, not image crops; YOLOE provides the visual-prompt workflow instead.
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
percentages exactly. The optional test split is held out, not automatically
evaluated. Each split is assigned before slicing. Class names cannot contain
commas. Existing datasets and manual export remain available separately.

Detection export accepts only rectangles. Pose export accepts individual
points for one-keypoint instances, grouped points for multi-keypoint instances,
or lines/polylines with the specified number of points. Give points on the
same multi-keypoint instance the same group ID and class; grouped points are
ordered by x, then y. For two independent skeleton lines, draw two separate
lines and set the keypoint count to 2; the exporter does not enforce exactly
two lines per image. Polygon and circle shapes can be saved for LabelMe
exchange, but cannot be exported to YOLO by this app. Unsupported shapes
cause an explicit conversion error rather than being skipped.
