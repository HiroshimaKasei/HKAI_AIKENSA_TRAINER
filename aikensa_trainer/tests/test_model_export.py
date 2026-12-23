import io
import json
import os
import tempfile
import unittest
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from aikensa_trainer import model_export
from aikensa_trainer.projects import create_project, create_workflow
from aikensa_trainer.training import runs


def checkpoint(content):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as archive:
        archive.writestr("data.pkl", content)
    return stream.getvalue()


class ModelExportTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        project = create_project(str(self.root), "828XXW0X0P")["project"]
        self.task = create_workflow(project, "Clips", "detect")["path"]
        self.downloads = self.root / "downloads"
        self.downloads.mkdir()
        change = patch.object(model_export, "downloads_folder", return_value=self.downloads)
        change.start()
        self.addCleanup(change.stop)

    def run_folder(self, run_id, status="completed", last=b"last", best=b"best", **job):
        weights = Path(self.task) / ".aikensa" / "runs" / run_id / "output" / "weights"
        weights.mkdir(parents=True)
        for name, content in (("last.pt", last), ("best.pt", best)):
            if content is not None:
                (weights / name).write_bytes(checkpoint(content))
        (weights.parents[1] / "job.json").write_text(json.dumps({"id": run_id, "task": "detect", "status": status, **job}))
        return weights

    def test_last_pt_goes_to_downloads_under_the_project_and_task_name(self):
        weights = self.run_folder("20261222-100000-aa")
        result = model_export.export_model(self.task, "20261222-100000-aa")
        self.assertEqual((result["name"], result["weights"], result["existed"]), ("828XXW0X0P_Clips.pt", "last.pt", False))
        self.assertEqual((self.downloads / result["name"]).read_bytes(), (weights / "last.pt").read_bytes())
        # The same model is not copied twice; another model with that name is never overwritten.
        self.assertTrue(model_export.export_model(self.task, "20261222-100000-aa")["existed"])
        (self.downloads / result["name"]).write_bytes(b"other")
        self.assertEqual(model_export.export_model(self.task, "20261222-100000-aa")["name"], "828XXW0X0P_Clips (1).pt")
        self.assertEqual((self.downloads / result["name"]).read_bytes(), b"other")
        self.assertEqual(len(list(self.downloads.iterdir())), 2)  # nothing half-written is left

    def test_sub_project_and_run_number_are_in_the_name(self):
        self.run_folder("20261222-100000-aa", experiment="Box 8% / test")
        self.run_folder("20261222-120000-bb")
        self.run_folder("20261222-110000-cc")
        names = [model_export.export_model(self.task, run)["name"] for run in
                 ("20261222-100000-aa", "20261222-110000-cc", "20261222-120000-bb")]
        # The start time tells runs of one sub-project apart; it stays the same when another run is deleted.
        first, second = (datetime(2026, 12, 22, hour, tzinfo=timezone.utc).astimezone().strftime("%Y-%m-%d_%H-%M") for hour in (11, 12))
        self.assertEqual(names, ["828XXW0X0P_Clips_Box 8%-test.pt", f"828XXW0X0P_Clips_{first}.pt", f"828XXW0X0P_Clips_{second}.pt"])
        self.assertEqual({run["id"][-2:]: (run["number"], run["group_size"]) for run in runs(self.task)},
                         {"aa": (1, 1), "bb": (2, 2), "cc": (1, 2)})

    def test_best_pt_only_when_last_pt_is_unusable_and_never_while_training(self):
        weights = self.run_folder("20261222-100000-aa", status="stopped")
        (weights / "last.pt").write_bytes(checkpoint(b"cut off")[:-30])
        self.assertEqual(model_export.export_model(self.task, "20261222-100000-aa")["weights"], "best.pt")
        self.run_folder("20261222-110000-bb", status="running")
        with self.assertRaisesRegex(ValueError, "still running"):
            model_export.export_model(self.task, "20261222-110000-bb")
        self.run_folder("20261222-120000-cc", status="failed", last=None, best=None)
        with self.assertRaisesRegex(ValueError, "no trained model"):
            model_export.export_model(self.task, "20261222-120000-cc")

    def test_all_files_go_into_a_new_folder(self):
        self.run_folder("20261222-100000-aa")
        first = model_export.export_files(self.task, "20261222-100000-aa", str(self.downloads))
        self.assertEqual(first["files"], ["README.txt", "best.pt", "last.pt", "model-info.json"])
        self.assertEqual(model_export.export_files(self.task, "20261222-100000-aa", str(self.downloads))["name"], "828XXW0X0P_Clips (1)")
        with self.assertRaisesRegex(ValueError, "existing folder"):
            model_export.export_files(self.task, "20261222-100000-aa", str(self.root / "missing"))

    def test_a_cut_off_last_pt_is_neither_offered_nor_copied(self):
        weights = self.run_folder("20261222-100000-aa", status="stopped")
        (weights / "last.pt").write_bytes(checkpoint(b"cut off")[:-30])
        run = runs(self.task)[0]
        self.assertEqual((run["last"], run["best"]), (None, str(weights / "best.pt")))  # the page then uses best.pt
        result = model_export.export_files(self.task, run["id"], str(self.downloads))
        self.assertEqual(result["files"], ["README.txt", "best.pt", "model-info.json"])
        self.assertIn('YOLO("best.pt")', (Path(result["path"]) / "README.txt").read_text(encoding="utf-8"))

    def test_a_full_disk_leaves_no_half_folder(self):
        self.run_folder("20261222-100000-aa")
        with patch.object(model_export.shutil, "copy2", side_effect=OSError(28, "No space left on device")), \
                self.assertRaisesRegex(ValueError, "No space left"):
            model_export.export_files(self.task, "20261222-100000-aa", str(self.downloads))
        self.assertEqual(list(self.downloads.iterdir()), [])

    def test_long_names_keep_the_start_time(self):
        for hour in ("10", "11"):
            self.run_folder(f"20261222-{hour}0000-aa", experiment="試験" * 30)
        names = [model_export.export_model(self.task, run["id"])["name"] for run in runs(self.task)]
        for name in names:
            self.assertRegex(name, r"^828XXW0X0P_Clips_試.*_2026-12-2\d_\d\d-00\.pt$")
            self.assertLessEqual(len(name.encode()), model_export.NAME_BYTES + 3)
        self.assertEqual(len(set(names)), 2)

    def test_only_exported_files_can_be_shown(self):
        with self.assertRaisesRegex(ValueError, "exported since"):
            model_export.show_in_folder(str(self.root))


class LinuxDownloadsTests(unittest.TestCase):
    """The desktop's own setting decides, for example ~/ダウンロード on a Japanese Ubuntu."""

    def test_folder_comes_from_user_dirs(self):
        with tempfile.TemporaryDirectory() as temp:
            home, config = Path(temp) / "home", Path(temp) / "config"
            home.mkdir()
            config.mkdir()
            with patch.dict(os.environ, {"HOME": str(home), "USERPROFILE": str(home), "XDG_CONFIG_HOME": str(config)}), \
                    patch.object(model_export, "WINDOWS", False):
                self.assertEqual(model_export.downloads_folder(), home / "Downloads")  # nothing configured
                for line, expected in (('"$HOME/ダウンロード"', home / "ダウンロード"), ('"$HOME/"', home / "Downloads"),
                                       ('"$HOME/My \\$ files"', home / "My $ files")):
                    (config / "user-dirs.dirs").write_text(f'# comment\nXDG_DESKTOP_DIR="$HOME/x"\nXDG_DOWNLOAD_DIR={line}\n', encoding="utf-8")
                    self.assertEqual(model_export.downloads_folder(), expected)
                    self.assertTrue(expected.is_dir())


if __name__ == "__main__":
    unittest.main()
