# AIKENSA Trainer: decisions and limitations

## Architecture

- A project is an existing user-selected folder. Job records, logs, weights
  and crop batches live in `.aikensa` inside that folder.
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
- Detection/pose conversion optionally slices after source-level splitting;
  partial-object tiles are excluded and export fails if an object would be
  lost. The exporter cannot infer provenance for previously sliced inputs.
- Checkpoints are executable pickle-based files: use only trusted weights.
- Startup performs a fast-forward-only pull solely for a clean checkout of the
  expected origin with an origin tracking branch. It does not initialize or
  publish a repository. Training data and reference files must not be committed.
- Ultralytics synchronization and integrations are disabled in each worker's
  isolated settings; pretrained-weight downloads can still contact the
  upstream provider when a model name is selected.

## Not yet implemented

Browser annotation or correction, auto-label review, SAHI inference,
training cancellation/resume, segmentation, and
robust dataset versioning are not implemented. Crop generation uses ordinary
whole-image YOLO inference, not SAHI. The two-line pose convention does not
enforce that exactly two instances occur in each image.

The app is an early local tool, not a validated production training system.
Ultralytics' license and pretrained-model license must be reviewed before
commercial deployment.
