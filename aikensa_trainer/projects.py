"""Local project management and image import."""

import hashlib
import json
import os
import random
import re
import shutil
import tempfile
import threading
from contextlib import contextmanager
from pathlib import Path

from PIL import Image, ImageOps

from aikensa_trainer import import_progress, processes
from aikensa_trainer.dataset import IMAGE_SUFFIXES, orientation, original_image, tile_starts
from aikensa_trainer.training import project_root

IMPORT_LOCK = threading.Lock()
RESERVED_NAMES = {"CON", "PRN", "AUX", "NUL", *(f"COM{i}" for i in range(1, 10)),
                  *(f"LPT{i}" for i in range(1, 10))}


def list_projects(parent):
    if not isinstance(parent, str) or not parent.strip():
        raise ValueError("Choose an existing parent folder")
    root = Path(parent).expanduser().resolve()
    if not root.is_dir():
        raise ValueError("Choose an existing parent folder")
    return [project_entry(folder)
            for folder in sorted(root.iterdir(), key=lambda p: p.name.casefold())
            # os.path.isdir: a folder the user may not open (lost+found on a data disk) is no error, just no project.
            if folder.is_dir() and os.path.isdir(folder / ".aikensa")]


def _deletable_project(path):
    if not path.is_absolute() or path == path.parent or not path.is_dir() or path.resolve() != path:
        raise ValueError("Select the full path of an AIKENSA project folder")
    metadata = path / ".aikensa"
    marker = metadata / "project.json"
    workflow = metadata / "workflow.json"
    if (not marker.is_file() or marker.resolve() != marker or
            workflow.exists() or workflow.is_symlink()):
        raise ValueError("Only a project created by AIKENSA Trainer can be deleted here")
    record = json.loads(marker.read_text(encoding="utf-8"))
    if not isinstance(record, dict) or record.get("version") != 1 or not isinstance(record.get("name"), str):
        raise ValueError("Invalid AIKENSA project metadata")


def project_entry(value):
    path = Path(value).expanduser().absolute()
    root = project_root(path)
    try:
        _deletable_project(path)
        deletable = True
    except (OSError, ValueError):
        deletable = False
    return {"name": path.name or str(path), "path": str(root), "deletable": deletable}


def remove_contents(directory, keep):
    for child in directory.iterdir():
        if child == keep:
            continue
        if child.is_symlink() or not child.is_dir():
            child.unlink()
        elif child.resolve() == child:
            shutil.rmtree(child)
        else:
            # Windows directory junctions can point outside the project.
            child.rmdir()


def delete_project(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Select an AIKENSA project to delete")
    path = Path(value)
    with IMPORT_LOCK:
        _deletable_project(path)
        if processes.has_active_job(path):
            raise ValueError("A job is still running in this project. Wait for it to finish before deleting.")
        metadata = path / ".aikensa"
        marker = metadata / "project.json"
        try:
            # Keep the project recognizable if a locked file interrupts deletion.
            remove_contents(path, metadata)
            remove_contents(metadata, marker)
            marker.unlink()
            metadata.rmdir()
            path.rmdir()
        except OSError as exc:
            raise OSError(f"Could not finish deleting {path}: {exc}") from exc
    return {"deleted": str(path)}


def create_project(parent, name, kind="project"):
    if not isinstance(parent, str) or not parent.strip():
        raise ValueError("Choose an existing parent folder")
    parent = Path(parent).expanduser().resolve()
    if not parent.is_dir():
        raise ValueError("Choose an existing parent folder")
    if (not isinstance(name, str) or not name or name in {".", ".."} or
            name != name.strip() or name.endswith(".") or
            any(c in '<>:"/\\|?*' or ord(c) < 32 for c in name) or
            name.split(".")[0].upper() in RESERVED_NAMES):
        raise ValueError(f"Enter a valid folder name for the {kind} (Windows naming rules apply on every system)")
    root = parent / name
    # Linux would allow names that differ only in case, but neither the page nor Windows can tell them apart.
    if any(item.name.casefold() == name.casefold() for item in parent.iterdir()):
        raise ValueError(f"A {kind} with this name already exists")
    try:
        root.mkdir()
    except FileExistsError as exc:
        raise ValueError(f"A {kind} with this name already exists") from exc
    (root / "images").mkdir()
    (root / ".aikensa").mkdir()
    with (root / ".aikensa" / "project.json").open("x", encoding="utf-8") as stream:
        json.dump({"name": name, "version": 1}, stream, ensure_ascii=False, indent=2)
    return {"project": str(root), "images": str(root / "images")}


def list_workflows(project):
    root = project_root(project)
    if (root / ".aikensa" / "workflow.json").exists():
        raise ValueError("Select the parent project, not a task folder")
    directory = root / "workflows"
    if directory.is_symlink():
        raise ValueError("The workflows folder cannot be a symbolic link")
    if not directory.exists():
        return []
    if not directory.is_dir():
        raise ValueError("The workflows path is not a folder")
    result = []
    for folder in sorted(directory.iterdir(), key=lambda p: p.name.casefold()):
        marker = folder / ".aikensa" / "workflow.json"
        if folder.is_symlink() or not folder.is_dir() or not marker.is_file():
            continue
        data = json.loads(marker.read_text(encoding="utf-8"))
        # The folder name counts: people rename and copy task folders in the file manager.
        if not isinstance(data, dict) or data.get("task") not in {"detect", "pose", "classify"}:
            raise ValueError(f"Invalid task metadata: {marker}")
        result.append({"name": folder.name, "task": data["task"], "path": str(folder.resolve())})
    return result


def create_workflow(project, name, task, source=None):
    root = project_root(project)
    if task not in {"detect", "pose", "classify"}:
        raise ValueError("Select detection, pose, or classification")
    list_workflows(str(root))
    directory = root / "workflows"
    directory.mkdir(exist_ok=True)
    if source is not None and source != "":
        # Stage image reuse before publishing the workspace. Failed imports must
        # not leave a selectable, partially populated training task behind.
        with tempfile.TemporaryDirectory(prefix=".aikensa-import-", dir=directory) as staging:
            created = _create_workflow(Path(staging), name, task)
            destination = directory / created["name"]
            if destination.exists() or destination.is_symlink():
                raise ValueError("A task with this name already exists")
            if task == "classify":
                from aikensa_trainer import classification
                imported = classification.import_images(created["path"], source)
            else:
                imported = import_images(created["path"], source)
            with IMPORT_LOCK:
                if destination.exists() or destination.is_symlink():
                    raise ValueError("A task with this name already exists")
                Path(created["path"]).rename(destination)
        return {"name": name, "task": task, "path": str(destination),
                "images": str(destination / "images"), "image_count": imported["count"]}
    with IMPORT_LOCK:
        return _create_workflow(directory, name, task)


def _create_workflow(directory, name, task):
    created = create_project(str(directory), name, "task")
    workflow = Path(created["project"])
    with (workflow / ".aikensa" / "workflow.json").open("x", encoding="utf-8") as stream:
        json.dump({"name": name, "task": task, "version": 1}, stream, ensure_ascii=False, indent=2)
    return {"name": name, "task": task, "path": str(workflow), "images": created["images"]}


def _tile_inputs(source):
    """Return the folder that names are relative to and the images a tiling run reads."""
    if not isinstance(source, str) or not source.strip():
        raise ValueError("Choose a supported image file or an existing image folder")
    source = Path(source).expanduser().resolve()

    def raise_walk_error(error):
        raise error

    if source.is_file() and source.suffix.lower() in IMAGE_SUFFIXES:
        source_folder, inputs = source.parent, [source]
    elif source.is_dir():
        source_folder, inputs = source, []
        for folder, subfolders, files in os.walk(source, onerror=raise_walk_error):
            subfolders[:] = sorted((name for name in subfolders
                                    if name != ".aikensa" and not name.startswith(".aikensa-tiles-")),
                                   key=str.casefold)
            inputs.extend(Path(folder) / file for file in sorted(files, key=str.casefold)
                          if Path(file).suffix.lower() in IMAGE_SUFFIXES)
    else:
        raise ValueError("Choose a supported image file or an existing image folder")
    return source, source_folder, inputs


def _largest_image_size(inputs):
    """Largest upright width and height among readable images; headers only, no pixel decoding."""
    width = height = count = 0
    for path in inputs:
        try:
            with Image.open(path) as image:
                size = image.size
                # EXIF orientations 5-8 rotate by 90 degrees, as exif_transpose does when tiling.
                if orientation(image) in {5, 6, 7, 8}:
                    size = size[::-1]
        except (OSError, ValueError, Image.DecompressionBombError):
            continue  # Tiling reports unreadable images itself.
        width, height, count = max(width, size[0]), max(height, size[1]), count + 1
    return {"count": count, "width": width, "height": height}


def source_image_size(source):
    """Largest image in a tiling source; the UI caps tile width and height at it."""
    _, _, inputs = _tile_inputs(source)
    return _largest_image_size(inputs)


def create_tiled_workflow(project, source, name, task, width, height, overlap_percent, choose=None):
    if type(width) is not int or type(height) is not int or min(width, height) < 1:
        raise ValueError("Tile width and height must be positive whole numbers")
    if (type(overlap_percent) not in {int, float} or not 0 <= overlap_percent < 100):
        raise ValueError("Overlap must be at least 0% and less than 100%")
    overlap = overlap_percent / 100

    def fit(inputs):
        nonlocal width, height
        largest = _largest_image_size(inputs)
        if largest["count"]:
            # Tile size follows the largest source image; anything bigger would only be padding.
            width, height = min(width, largest["width"]), min(height, largest["height"])

    def crops(path, image, index):
        for y in tile_starts(image.height, height, overlap):
            for x in tile_starts(image.width, width, overlap):
                yield f"{path.stem[:60]}_{index:06d}_y{y:06d}_x{x:06d}.png", (x, y, x + width, y + height)

    result = _create_cropped_workflow(project, source, name, task, crops, fit,
                                      lambda: {"width": width, "height": height, "overlap_percent": overlap_percent},
                                      choose)
    result.update(width=width, height=height)
    return result


END_SIDES = ("left", "right")


def _end_range(value, side):
    if (not isinstance(value, (list, tuple)) or len(value) != 2 or
            any(type(item) is not int for item in value) or not 0 <= value[0] < value[1]):
        raise ValueError(f"The {side} crop needs whole-number pixels with 0 <= from < to")
    return int(value[0]), int(value[1])


def image_side(path):
    """'left' or 'right' when the file name names exactly one side, None when it names neither."""
    name = Path(path).stem.casefold()
    sides = [side for side in END_SIDES if side in name]
    if len(sides) > 1:
        raise ValueError(f"The file name contains both left and right: {Path(path).name}")
    return sides[0] if sides else None


def create_end_cropped_workflow(project, source, name, task, left, right, choose=None):
    """Crop each image to a horizontal x range: [from, to) like image[:, from:to].

    Images named with "left" keep the left range and "right" images the right range;
    images naming neither side give one crop of each, recorded with the same original.
    """
    ranges = {"left": _end_range(left, "left"), "right": _end_range(right, "right")}

    def crops(path, image, index):
        side = image_side(path)
        for current in [side] if side else END_SIDES:
            start, end = ranges[current]
            if end > image.width:
                raise ValueError(f"The {current} crop {start}-{end} px is outside the image width "
                                 f"{image.width} px: {path.name}")
            yield (f"{path.stem[:60]}_{index:06d}_{current}_x{start:06d}.png",
                   (start, 0, end, image.height))

    return _create_cropped_workflow(project, source, name, task, crops, None,
                                    lambda: {"mode": "ends", "left": list(ranges["left"]),
                                             "right": list(ranges["right"])}, choose)


def _create_cropped_workflow(project, source, name, task, crops, fit, settings, choose=None):
    """Write the crops of every source image into a new workspace and record their originals."""
    root = project_root(project)
    if task not in {"detect", "pose"}:
        raise ValueError("Choose detection or pose for the task with tiles")
    source, source_folder, inputs = _tile_inputs(source)
    if not inputs:
        raise ValueError("No supported images found in the selected folder")
    if fit:
        fit(inputs)
    chosen = choose(inputs) if choose else inputs
    # Numbers follow the whole folder, so an image keeps its tile names whichever share is imported.
    numbers = {path: index for index, path in enumerate(inputs, start=1)}
    list_workflows(str(root))
    directory = root / "workflows"
    directory.mkdir(exist_ok=True)

    with tempfile.TemporaryDirectory(prefix=".aikensa-tiles-", dir=directory) as staging:
        staged = _create_workflow(Path(staging), name, task)
        destination = directory / staged["name"]
        if destination.exists() or destination.is_symlink():
            raise ValueError("A task with this name already exists")
        tiles, manifests = {}, {}
        for done, path in enumerate(chosen):
            import_progress.report("cutting", done, len(chosen))
            index = numbers[path]
            source_name = path.relative_to(source_folder).as_posix()
            original = str(original_image(path, manifests))
            try:
                with Image.open(path) as image:
                    image = ImageOps.exif_transpose(image).convert("RGB")
                    for tile_name, bounds in crops(path, image, index):
                        image.crop(bounds).save(Path(staged["images"]) / tile_name)
                        tiles[tile_name] = {"source": source_name, "original": original, "bounds": bounds}
            except Image.DecompressionBombError as exc:
                raise ValueError(f"Source image or tile exceeds the pixel limit: {source_name}") from exc
        metadata = {"source": str(source), **settings(), "tiles": tiles}
        manifest = Path(staged["path"]) / ".aikensa" / "image-tiles.json"
        manifest.write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
        with IMPORT_LOCK:
            if destination.exists() or destination.is_symlink():
                raise ValueError("A task with this name already exists")
            Path(staged["path"]).rename(destination)
    return {"name": name, "task": task, "path": str(destination), "images": str(destination / "images"),
            "source_count": len(chosen), "tile_count": len(tiles), "width": None, "height": None}


def choose_images(inputs, percent, added):
    """The share of a folder to import: percent of all its images, picked at random among those not added yet.

    Random rather than every n-th image, because names often alternate (left, right, left, ...). The fixed
    seed makes the choice repeatable; a later import continues with the images that are left.
    """
    if type(percent) not in {int, float} or not 0 < percent <= 100:
        raise ValueError("The share of images must be more than 0% and at most 100%")
    left = [item for item in inputs if not added(item)]
    if not left:
        raise ValueError("Every image in this folder has already been added")
    count = min(len(left), max(1, int(len(inputs) * percent / 100 + 0.5)))
    picked = random.Random(0).sample(range(len(left)), count)
    return [left[index] for index in sorted(picked)]


TILE_KINDS = {"grid": re.compile(r"_y\d{6}_x\d{6}$"), "ends": re.compile(r"_(left|right)_x\d{6}$")}


def tiling_kind(tiling):
    return "full" if tiling is None else "ends" if isinstance(tiling, dict) and tiling.get("mode") == "ends" else "grid"


def _cut_originals(root, kind):
    """Originals whose tiles (or end crops) are already in this project's images."""
    manifest = root / ".aikensa" / "image-tiles.json"
    data = json.loads(manifest.read_text(encoding="utf-8")) if manifest.exists() else {}
    tiles = data.get("tiles") if isinstance(data, dict) else None
    return {item["original"] for name, item in (tiles.items() if isinstance(tiles, dict) else ())
            if isinstance(item, dict) and "original" in item and TILE_KINDS[kind].search(Path(name).stem)
            and (root / "images" / name).is_file()}


def is_added_original(originals):
    """Test for images that were added themselves; a tile shares its original with others, so it never counts."""
    manifests = {}
    return lambda path: str(path.resolve()) in originals and original_image(path, manifests) == path.resolve()


def file_digest(path):
    result = hashlib.sha256()
    with path.open("rb") as stream:
        while block := stream.read(1 << 20):
            result.update(block)
    return result.hexdigest()


def same_picture(files):
    """Test whether a picture is one of these files, whatever its name; only files of equal size are read."""
    sizes, digests = {}, {}
    for file in files:
        sizes.setdefault(file.stat().st_size, []).append(file)

    def known(path):
        size = path.stat().st_size
        if size in sizes and size not in digests:
            digests[size] = {file_digest(file) for file in sizes[size]}
        return size in sizes and file_digest(path) in digests[size]
    return known


@contextmanager
def tiled_import_source(source, tiling, choose=None):
    """Prepare tiles or end crops off-workspace; callers publish only a completed import."""
    grid = isinstance(tiling, dict) and set(tiling) == {"width", "height", "overlap_percent"}
    ends = isinstance(tiling, dict) and set(tiling) == {"mode", "left", "right"} and tiling["mode"] == "ends"
    if not grid and not ends:
        raise ValueError("Specify tile width, height and overlap percentage, or left and right crop ranges")
    if not isinstance(source, str) or not source.strip() or not Path(source).expanduser().is_dir():
        raise ValueError("Choose an existing source image folder")
    with tempfile.TemporaryDirectory(prefix="aikensa-import-tiles-") as temporary:
        staging = create_project(temporary, "staging")["project"]
        if ends:
            yield create_end_cropped_workflow(staging, source, "tiles", "pose", tiling["left"], tiling["right"], choose)
        else:
            yield create_tiled_workflow(staging, source, "tiles", "detect", **tiling, choose=choose)


def import_images(project, source, tiling=None, percent=100, *, _tiles=False):
    """Copy a folder's images, or a share of them, into the project; images it already has are left out."""
    if tiling is not None:
        root = project_root(project)
        if isinstance(source, str) and source.strip():
            source_path = Path(source).expanduser().resolve()
            destination = (root / "images").resolve()
            if source_path == destination or source_path in destination.parents or destination in source_path.parents:
                raise ValueError("Source and project images folder must not overlap")
        added = is_added_original(_cut_originals(root, tiling_kind(tiling)))
        with tiled_import_source(source, tiling, lambda inputs: choose_images(inputs, percent, added)) as tiled:
            result = import_images(project, tiled["images"], _tiles=True)
            result.update(source_count=tiled["source_count"], tile_count=tiled["tile_count"],
                          tile_width=tiled["width"], tile_height=tiled["height"])
            return result
    root = project_root(project)
    if not isinstance(source, str) or not source.strip():
        raise ValueError("Choose an existing source image folder")
    source = Path(source).expanduser().resolve()
    if not source.is_dir():
        raise ValueError("Choose an existing source image folder")
    image_folder = root / "images"
    if image_folder.is_symlink():
        raise ValueError("The project images folder cannot be a symbolic link")
    destination = image_folder.resolve()
    if source == destination or source in destination.parents or destination in source.parents:
        raise ValueError("Source and project images folder must not overlap")

    def raise_walk_error(error):
        raise error

    with IMPORT_LOCK:
        inputs = []
        targets = set()
        stems = set()
        for folder, subfolders, files in os.walk(source, onerror=raise_walk_error):
            # Run plots, dataset copies and crops of a project are not its images.
            subfolders[:] = [name for name in subfolders if not name.startswith(".aikensa")]
            for name in sorted(files, key=str.casefold):
                path = Path(folder) / name
                if path.suffix.lower() not in IMAGE_SUFFIXES:
                    continue
                relative = path.relative_to(source)
                target = destination / relative
                if destination not in target.resolve().parents:
                    raise ValueError(f"Import target escapes the project images folder: {relative}")
                name_key = str(relative).casefold()
                stem_key = (str(relative.parent).casefold(), relative.stem.casefold())
                if name_key in targets or stem_key in stems:
                    raise ValueError(f"Imported images have conflicting names: {relative}")
                targets.add(name_key)
                stems.add(stem_key)
                inputs.append((path, target))
        if not inputs:
            raise ValueError("No supported images found in the selected folder")
        # Only the very same picture counts as added, also from another folder; another picture with its name is
        # refused below. New tiles all stay: their originals were compared, and empty background looks the same.
        added = same_picture([] if _tiles else [Path(folder) / name for folder, _, files in os.walk(destination)
                                                for name in files if Path(name).suffix.lower() in IMAGE_SUFFIXES])
        inputs = choose_images(inputs, percent, lambda item: added(item[0]))
        present = {}
        for path, target in inputs:
            folder = target.parent
            if folder not in present:
                present[folder] = {item.stem.casefold() for item in folder.iterdir() if item.is_file() and
                                   (item.suffix.lower() in IMAGE_SUFFIXES or item.suffix.lower() == ".json")
                                   } if folder.exists() else set()
            if target.stem.casefold() in present[folder]:
                raise ValueError("An image or annotation with this name already exists: "
                                 f"{target.relative_to(destination)}")
        # Preserve tile ancestry when shared images are copied into another task.
        # Otherwise sibling tiles could be assigned to different training splits.
        manifests, additions = {}, {}
        for path, target in inputs:
            original = original_image(path, manifests)
            if original != path.resolve():
                additions[target.relative_to(destination).as_posix()] = {"original": str(original)}
        manifest = root / ".aikensa" / "image-tiles.json"
        metadata = json.loads(manifest.read_text(encoding="utf-8")) if additions and manifest.exists() else {"tiles": {}}
        if additions and (not isinstance(metadata, dict) or not isinstance(metadata.get("tiles"), dict)):
            raise ValueError("Invalid image tile manifest")
        copied, staged_manifest = [], None
        try:
            for index, (path, target) in enumerate(inputs):
                import_progress.report("copying", index, len(inputs))
                target.parent.mkdir(parents=True, exist_ok=True)
                with path.open("rb") as src, target.open("xb") as dst:
                    copied.append(target)
                    shutil.copyfileobj(src, dst)
            if additions:
                metadata["tiles"].update(additions)
                manifest.parent.mkdir(exist_ok=True)
                with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=manifest.parent, delete=False) as stream:
                    staged_manifest = Path(stream.name)
                    json.dump(metadata, stream, ensure_ascii=False, indent=2)
                os.replace(staged_manifest, manifest)
        except Exception:
            for target in reversed(copied):
                target.unlink()
            raise
        finally:
            if staged_manifest is not None:
                staged_manifest.unlink(missing_ok=True)
    return {"images": str(destination), "count": len(inputs)}
