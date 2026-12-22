# AIKENSA Trainer

Desktop application for Windows and Ubuntu for image annotation and YOLO detection, pose/keypoint, and classification training, with an English/Japanese interface in its own window.

On Ubuntu 22.04 or newer, run `./aikensa-trainer.sh` (see [docs/README.md](docs/README.md#ubuntu)). On Windows, double-click **Start AIKENSA Trainer.bat** the first time, then run **Create AIKENSA Shortcut.bat** and start the app from its desktop icon. First-time setup needs standard Python 3.10 or newer with the Windows launcher, Git, internet access, and several GB for dependencies. CUDA use requires a compatible NVIDIA driver; CPU is an explicit option. Use **Close** in the app to stop its server and workers after saving labels.

## Documentation

- [User guide](docs/README.md): setup, annotation, training, and results.
- [Future-agent handoff](docs/HANDOFF.md): current state, local changes, verification, and resumption checklist.
- [Architecture and data map](docs/ARCHITECTURE.md): modules, storage, and boundaries.
- [Development and recovery runbook](docs/DEVELOPMENT.md): launch, tests, troubleshooting, and backup.
- [Decisions and limitations](docs/DECISIONS.md): design constraints and unsupported features.
- [Agent instructions](AGENTS.md): repository-wide working rules.

Training data lives in user-selected project folders and is not included in this checkout. Keep the complete project folder and its hidden .aikensa metadata together when backing it up.
