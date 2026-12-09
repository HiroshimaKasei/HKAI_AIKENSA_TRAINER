# AIKENSA Trainer: decisions and limitations

## Architecture

- A project is an existing user-selected folder. Job records, logs, weights
  and crop batches live in `.aikensa` inside that folder.
- New projects contain `images` and `.aikensa`; import copies supported images
  recursively under `images`, preserving subfolders. The importer does not
  copy existing annotations and refuses overlapping folders or duplicate image
  basenames; source images are never moved or overwritten.
- Training uses Ultralytics YOLO, with explicit CPU or CUDA GPU 0. RTX 5060
  requires a Blackwell-compatible CUDA build of PyTorch. The launcher installs
  PyTorch CUDA 12.8 and the required Python packages into a private venv.
  The installed PyTorch build includes sm_86 (RTX 30 series), which NVIDIA
  documents as forward-compatible with sm_89 (RTX 40 series), and sm_120
  (RTX 5060). Each machine still needs a compatible NVIDIA driver, and the app
  runs a small CUDA operation before starting GPU work. Hardware validation
  has only been performed on the RTX 5060.
- The dashboard lists app runs and their latest metrics. Use **Import previous
  run** for an existing Ultralytics run containing `args.yaml` and
  `weights/best.pt`; this adds a reference without copying the run. If it is
  moved or deleted, the imported weights and metrics will be unavailable.
- GPU free memory and conservative risk warnings are informational, not an
  accurate predictor of out-of-memory errors.
- Detection → classification generates crops without modifying originals.
  The user assigns or discards every crop. Export requires at least two source
  images per class, keeps each source entirely in one split, and requires every
  class in both splits. The split uses a deterministic bounded search and can
  reject a complicated grouping even if a valid split theoretically exists.
- Pose supports configurable keypoint count. Two independent lines are two
  separate two-point instances, each ordered consistently. LabelMe grouped
  points are sorted by x as in the original pose notebook.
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
  until the user accepts and saves them. SAM detection boxes are derived
  from mask extents; SAM polygons are exchange-only, not segmentation export.
  SAM weights must be supplied locally. Incomplete pose predictions are
  skipped with warnings. Prediction job records and logs are stored in the
  project's `.aikensa/autolabel` folder.
- YOLO-World uses an English text prompt; its CLIP text encoder is downloaded
  into the project's `.aikensa/models` on first use. Crop-like visual prompting
  uses a separate YOLOE checkpoint and a user-drawn box in the current image.
  Both produce review-only detection rectangles, not segmentation masks or
  pose points. Similarity results require human review.
- Detection/pose conversion optionally slices after source-level splitting;
  partial-object tiles are excluded and export fails if an object would be
  lost. The exporter cannot infer provenance for previously sliced inputs.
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

Batch auto-labeling, SAHI inference, training cancellation/resume, segmentation, and
robust dataset versioning are not implemented. Crop generation uses ordinary
whole-image YOLO inference, not SAHI. The two-line pose convention does not
enforce that exactly two instances occur in each image.

The app is an early local tool, not a validated production training system.
Ultralytics' license and pretrained-model license must be reviewed before
commercial deployment.
