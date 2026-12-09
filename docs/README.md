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
dashboard, enter a project name and select **Create project**. Choose a source
folder under **Import images** and import;
supported images are copied into the project's `images` folder, preserving
subfolders. Originals remain unchanged. The importer copies images only, not
existing annotation JSON; it refuses conflicting filenames and basenames
instead of overwriting them. You can also open an existing project and use
**Open image explorer**.

The project layout is:

```text
Project/
  images/                   imported image copies and saved label JSON
  .aikensa/project.json     project metadata
  .aikensa/runs/            run settings, prepared datasets, logs and weights
  .aikensa/crops/           detection-to-classification crop batches
```

1. Label images in **Label images** and save them.
2. Select **Train labeled images** and choose train, validation and test
   percentages, a task, and a trusted YOLO model in **Train model**. No manual
   conversion is required. Choose GPU 0 or CPU explicitly. Select a YOLOv8, YOLO11, or YOLO26 version and
   n/s/m/l/x model size, or browse to a custom checkpoint. See logs and
   validation metrics on the dashboard.
3. In **Detection → classification**, choose the detection checkpoint and
   image folder, generate crops, then assign each crop a class or discard it.
4. Export to a new classification dataset folder and train a classification
   model. Crops from the same source remain in the same split.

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
   that it has been reviewed.
2. Select an annotation in the list or on the canvas to drag it or its
   vertices. Change its label or group ID with **Apply to selected**. Use
   **Delete selected**, Undo/Redo, Fit, the zoom controls or mouse wheel, and
   the Pan tool as needed. For polygons or polylines, click each vertex and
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

To find a similar part, select **YOLOE → example search**, browse to a trusted
visual-prompt-capable YOLOE checkpoint (for example `yoloe-11s-seg.pt`), enter
the desired label, select **Example box** and drag around a representative
object in the current image. Suggest, review and save as above. The example is
an image-region prompt, not a saved crop or annotation. It searches only the
current image; it is not guaranteed to match every similar part.

For **YOLO-World → text search**, browse to a compatible YOLO-World checkpoint
(for example `yolov8s-worldv2.pt`), enter an English description such as
`metal bolt`, and enter the class label to assign to the results. YOLO-World
uses text, not image crops; YOLOE provides the visual-prompt workflow instead.
On the first text search, CLIP text-encoder weights are downloaded into the
project's `.aikensa\models` folder, requiring internet and additional disk
space. The launcher installs the CLIP dependency from GitHub and needs Git.
Both methods return detection rectangles, not segmentation or keypoints.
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
