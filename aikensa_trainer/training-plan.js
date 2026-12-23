/* Projects page, project page (tasks and source images) and the Add images card.
   Task editors and training keep their own guards; this file only moves between them. */
Object.assign(text.en, {
  locationNav: "Location", projectsTitle: "Projects", projectsFolder: "Projects folder", changeFolder: "Change folder",
  homeSetupTitle: "Choose where projects are saved",
  homeSetupHelp: "Each project is a folder inside one projects folder. Choose it once; you can change it later.",
  chooseFolder: "Choose folder…", newProject: "New project", openOther: "Open a project from another folder",
  projectFolder: "Project folder", openProjectButton: "Open", projectActive: "Open now",
  noProjects: "No projects in this folder yet. Create one on the right.",
  exportDataset: "Export dataset…", importDataset: "Import dataset…",
  exportDatasetHelp: "Save this task's images and annotations as one file, to train on another machine",
  importDatasetHelp: "Add a dataset exported on another machine as a new task",
  datasetExporting: "Exporting…", datasetImporting: "Importing…",
  datasetExported: "Exported {images} images ({labeled} labeled, {size} MB) to {path}. On the other machine, open a project and choose Import dataset.",
  datasetImported: "Imported task “{name}”: {images} images, {labeled} labeled.",
  datasetImportedFrom: "Imported task “{name}” from project {project}: {images} images, {labeled} labeled.",
  progressExporting: "Exporting files: {done} / {total}", progressImporting: "Importing files: {done} / {total}",
  projectLabel: "Project", allProjects: "All projects", tasksTitle: "Tasks", newTask: "New task",
  tasksHelp: "Each task trains one model. Its images, labels and training runs stay separate.",
  noTasks: "No tasks yet. Create one to start labeling and training.",
  taskType: "Task type", taskTypeLabel: "Task type for the project's own images",
  detectHelp: "Draw boxes around parts or defects.", poseHelp: "Mark points, for example both ends of a part.",
  classifyHelp: "Sort whole images into classes such as OK and NG.",
  cropsHelp: "Crop parts with a trained detector, then classify the crops.",
  endKeypoints: "Both-end keypoints", wholeClassification: "Whole-image classification",
  partClassification: "Detection crops → classification",
  newTaskNext: "Next, add its images: copy the source images as full images, tiles or end crops, or import another folder.",
  workflowName: "Task name", createWorkflow: "Create task", cancel: "Cancel", needTaskName: "Enter a task name.",
  sourceImages: "Source images", manageShared: "Add or view source images",
  sourceHelp: "Original images shared by every task, kept full size. A task copies them when you add images to it: as full images, grid tiles or left and right ends.",
  imageTotal: "{total} images", imageLabeled: "{total} images · {labeled} labeled", imageNone: "No images yet",
  taskOpen: "Open task {name}", legacyWorkflow: "Project source images", activeWorkflow: "Current task",
  importImages: "Add images", importFrom: "Images from", importFromSource: "Project source images",
  importFromFolder: "Another folder", sourceFolder: "Source image folder", prepareAs: "Prepare as",
  prepFull: "Full images", tileModeGrid: "Grid tiles", tileModeEnds: "Left and right ends",
  prepHelpFull: "Each image is copied as it is.",
  prepHelpGrid: "Each image is cut into overlapping tiles, so small parts stay large enough for the model. Tiles from one image stay in the same training or validation split.",
  prepHelpEnds: "Each image is cut to its left and right ends; the middle is left out. Images named “left” or “right” keep only that end.",
  unifiedImportHelp: "Images are copied into this task; the originals are not changed.",
  sourceImportHelp: "Images are copied into the project's source images; the originals are not changed. Keep them full size and choose tiles when you add them to a task.",
  continueReview: "Continue to annotate", taskCreated: "Task “{name}” created. Choose how to copy the images, then add them.",
  imagesInTask: "{total} images in this task · {labeled} labeled", imagesInSource: "{total} source images",
  tileOnImport: "Split large images into tiles", tileSettings: "Tile settings",
  tileImportDetail: "Tiles from the same original stay together when splitting training and validation data.",
  importTiles: "Add tiles", importingImages: "Adding images…", invalidImportTiles: "Enter positive whole numbers for tile width and height, and an overlap from 0 to less than 100%.",
  tileLimit: "Largest image: {width} × {height} px. Tile width and height follow it and cannot be larger.",
  importShare: "Share of images (%)",
  shareAll: "All {total} images. Images already added are skipped.",
  sharePart: "{count} of {total} images, picked at random. Images already added are skipped.",
  invalidImportShare: "Enter a share of images above 0% and up to 100%.",
  progressWaiting: "Preparing…", progressCutting: "Cutting images: {done} / {total}",
  progressCopying: "Saving images: {done} / {total}", progressChecking: "Copying images: {done} / {total}",
  tileLimitChecking: "Checking image sizes…", tileLimitNone: "No readable images found in this folder.",
  endLeft: "Left images", endRight: "Right images", endFrom: "From x (px)", endTo: "To x (px)",
  endHelp: "Images with “left” in the file name keep the left range, and images with “right” keep the right range. Other images give one crop of each. A range keeps columns from x up to (not including) to x.",
  endLimit: "Largest image: {width} × {height} px. Each range must fit inside the width of the images it applies to.",
  importEnds: "Add end crops", endWorking: "Cropping images…",
  invalidImportEnds: "Enter whole numbers for each range, with From x at least 0 and less than To x.",
  needImportFolder: "Choose the folder to import."
});
Object.assign(text.ja, {
  locationNav: "現在の場所", projectsTitle: "プロジェクト", projectsFolder: "プロジェクトの保存先", changeFolder: "保存先を変更",
  homeSetupTitle: "プロジェクトの保存先を選択",
  homeSetupHelp: "プロジェクトは、1 つの保存先フォルダーの中にフォルダーとして作成します。最初に 1 回選べば、後から変更できます。",
  chooseFolder: "フォルダーを選択…", newProject: "新しいプロジェクト", openOther: "別のフォルダーにあるプロジェクトを開く",
  projectFolder: "プロジェクトフォルダー", openProjectButton: "開く", projectActive: "開いています",
  noProjects: "このフォルダーにはまだプロジェクトがありません。右側で作成してください。",
  exportDataset: "データセットを書き出す…", importDataset: "データセットを読み込む…",
  exportDatasetHelp: "このタスクの画像とラベルを 1 つのファイルに保存し、別の PC で学習できるようにします",
  importDatasetHelp: "別の PC で書き出したデータセットを新しいタスクとして追加します",
  datasetExporting: "書き出し中…", datasetImporting: "読み込み中…",
  datasetExported: "画像 {images} 枚（ラベル付き {labeled} 枚、{size} MB）を {path} に書き出しました。別の PC でプロジェクトを開き、「データセットを読み込む」を選んでください。",
  datasetImported: "タスク「{name}」を読み込みました：画像 {images} 枚、ラベル付き {labeled} 枚。",
  datasetImportedFrom: "プロジェクト「{project}」のタスク「{name}」を読み込みました：画像 {images} 枚、ラベル付き {labeled} 枚。",
  progressExporting: "ファイルを書き出し中：{done} / {total}", progressImporting: "ファイルを読み込み中：{done} / {total}",
  projectLabel: "プロジェクト", allProjects: "プロジェクト一覧", tasksTitle: "タスク", newTask: "新しいタスク",
  tasksHelp: "タスクごとに 1 つのモデルを学習します。画像・ラベル・学習履歴はタスクごとに分かれます。",
  noTasks: "タスクがまだありません。作成すると、ラベル付けと学習を始められます。",
  taskType: "タスクの種類", taskTypeLabel: "プロジェクト直下の画像のタスクの種類",
  detectHelp: "部品や不良を矩形で囲みます。", poseHelp: "部品の両端などに点を付けます。",
  classifyHelp: "画像全体を OK・NG などのクラスに分けます。",
  cropsHelp: "学習済みの検出モデルで部品を切り出し、切り出した画像を分類します。",
  endKeypoints: "両端キーポイント", wholeClassification: "画像全体の分類",
  partClassification: "検出・切り出し → 部品分類",
  newTaskNext: "次に画像を追加します。元画像をそのまま・タイル・両端の切り出しとしてコピーするか、別のフォルダーから取り込みます。",
  workflowName: "タスク名", createWorkflow: "タスクを作成", cancel: "キャンセル", needTaskName: "タスク名を入力してください。",
  sourceImages: "元画像", manageShared: "元画像を追加・表示",
  sourceHelp: "すべてのタスクで共通の元画像です。元のサイズのまま保存します。タスクに画像を追加するときに、そのまま・格子状のタイル・左右の端のいずれかでコピーします。",
  imageTotal: "{total} 枚", imageLabeled: "{total} 枚 · ラベル付き {labeled} 枚", imageNone: "画像はまだありません",
  taskOpen: "タスク {name} を開く", legacyWorkflow: "プロジェクトの元画像", activeWorkflow: "現在のタスク",
  importImages: "画像を追加", importFrom: "画像の取得元", importFromSource: "プロジェクトの元画像",
  importFromFolder: "別のフォルダー", sourceFolder: "取り込み元フォルダー", prepareAs: "画像の準備方法",
  prepFull: "そのまま", tileModeGrid: "格子状のタイル", tileModeEnds: "左右の端",
  prepHelpFull: "画像をそのままコピーします。",
  prepHelpGrid: "各画像を重なりのあるタイルに分割し、小さな部品もモデルが見やすい大きさにします。同じ画像のタイルは、学習用・検証用の同じ側に入ります。",
  prepHelpEnds: "各画像の左右の端だけを切り出します。中央部分は使いません。ファイル名に「left」「right」を含む画像は、その側だけを切り出します。",
  unifiedImportHelp: "画像をこのタスクにコピーします。元の画像は変更しません。",
  sourceImportHelp: "画像をプロジェクトの元画像にコピーします。元の画像は変更しません。元のサイズのまま保存し、タスクに追加するときにタイル分割を選んでください。",
  continueReview: "ラベル付けへ進む", taskCreated: "タスク「{name}」を作成しました。コピー方法を選んで、画像を追加してください。",
  imagesInTask: "このタスクの画像 {total} 枚 · ラベル付き {labeled} 枚", imagesInSource: "元画像 {total} 枚",
  tileOnImport: "大きな画像をタイルに分割", tileSettings: "タイルの設定",
  tileImportDetail: "同じ元画像のタイルは、学習用・検証用の分割時に同じ側に入ります。",
  importTiles: "タイルを追加", importingImages: "画像を追加中…", invalidImportTiles: "幅と高さは正の整数、重なりは 0% 以上 100% 未満で指定してください。",
  tileLimit: "最大の画像: {width} × {height} px。タイルの幅と高さはこのサイズに合わせ、これを超えることはできません。",
  importShare: "使用する画像の割合 (%)",
  shareAll: "{total} 枚すべて。追加済みの画像は除きます。",
  sharePart: "{total} 枚のうち {count} 枚をランダムに選びます。追加済みの画像は除きます。",
  invalidImportShare: "使用する画像の割合は 0% より大きく 100% 以下で指定してください。",
  progressWaiting: "準備中…", progressCutting: "画像を分割中：{done} / {total} 枚",
  progressCopying: "画像を保存中：{done} / {total} 枚", progressChecking: "画像をコピー中：{done} / {total} 枚",
  tileLimitChecking: "画像サイズを確認中…", tileLimitNone: "このフォルダーに読み込める画像がありません。",
  endLeft: "左側の画像", endRight: "右側の画像", endFrom: "開始 x (px)", endTo: "終了 x (px)",
  endHelp: "ファイル名に「left」を含む画像は左の範囲、「right」を含む画像は右の範囲を切り出します。どちらも含まない画像からは両方を 1 枚ずつ切り出します。範囲は開始 x から終了 x の手前までの列です。",
  endLimit: "最大の画像: {width} × {height} px。各範囲は、対象となる画像の幅に収まる必要があります。",
  importEnds: "両端の切り出しを追加", endWorking: "画像を切り出し中…",
  invalidImportEnds: "各範囲に整数を入力してください。開始 x は 0 以上で、終了 x より小さくしてください。",
  needImportFolder: "取り込むフォルダーを選んでください。"
});

(() => {
  const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match);
  const rootImages = () => joinPath(rootProject, "images");
  const scopeImages = () => joinPath(project, "images");
  const TASK_ICONS = {detect: "annotate", pose: "tiles", classify: "layers"};
  let newTaskOpen = false, sourceTotal = null;
  const counts = new Map();  // image folder -> {total, labeled}

  async function count(folder) {
    try {
      const result = await api("/labels/images", {folder});
      counts.set(folder.toLocaleLowerCase(), result);
      return result;
    } catch {
      const empty = {total: 0, labeled: 0};
      counts.set(folder.toLocaleLowerCase(), empty);
      return empty;
    }
  }
  const countText = result => !result ? "…" : !result.total ? t("imageNone")
    : result.labeled ? fill(t("imageLabeled"), result) : fill(t("imageTotal"), result);

  // ---- Project page ----------------------------------------------------------------------------
  function renderTasks() {
    const list = $("taskCards");
    list.replaceChildren();
    if (!workflows.length) {
      const empty = document.createElement("p");
      empty.className = "muted task-empty";
      empty.textContent = t("noTasks");
      list.append(empty);
      return;
    }
    for (const workflow of workflows) {
      const card = document.createElement("button"), icon = document.createElement("span");
      const name = document.createElement("strong"), kind = document.createElement("span"), meta = document.createElement("small");
      card.type = "button";
      card.className = "task-card" + (currentWorkflow && currentWorkflow.path === workflow.path ? " active" : "");
      card.title = fill(t("taskOpen"), {name: workflow.name});
      icon.className = "task-icon";
      icon.innerHTML = `<svg class="app-icon" aria-hidden="true" focusable="false"><use href="#app-icon-${TASK_ICONS[workflow.task] || "layers"}"/></svg>`;
      name.textContent = workflow.name;
      kind.className = "task-kind";
      kind.textContent = t(workflow.task);
      const folder = joinPath(workflow.path, "images");
      meta.textContent = workflow.task === "classify" ? "" : countText(counts.get(folder.toLocaleLowerCase()));
      card.append(icon, name, kind, meta);
      card.onclick = () => perform(() => openTask(workflow));
      list.append(card);
    }
  }
  async function refreshCounts() {
    if (!scopeReady) return;
    const requested = rootProject;
    const folders = [rootImages(), ...workflows.filter(item => item.task !== "classify").map(item => joinPath(item.path, "images"))];
    await Promise.all(folders.map(count));
    if (requested !== rootProject) return;
    const source = counts.get(rootImages().toLocaleLowerCase());
    sourceTotal = source ? source.total : null;
    $("sourceCount").textContent = source ? fill(t("imageTotal"), source) : "—";
    renderTasks();
    renderImport();
  }
  async function openTask(workflow) {
    if (!await switchScope(rootProject, workflow, workflows)) return;
    const result = counts.get(joinPath(workflow.path, "images").toLocaleLowerCase());
    // A task with images continues where the work is; an empty one stays on Images to add them.
    if (workflow.task !== "classify" && result && result.total) await navigateTo("review");
  }
  function renderProjectPage() {
    $("projectCurrentName").textContent = scopeReady ? rootProject.split(/[\\/]/).filter(Boolean).pop() || rootProject : "";
    $("projectCurrentPath").textContent = scopeReady ? rootProject : "";
    $("projectCurrentPath").title = $("projectCurrentPath").textContent;
    $("newTaskPanel").classList.toggle("hidden", !newTaskOpen);
    $("newTaskOpen").setAttribute("aria-expanded", String(newTaskOpen));
    $("newTaskOpen").classList.toggle("hidden", newTaskOpen);
    $("sharedImagesButton").disabled = !scopeReady || scopeBusy;
    $("createWorkflow").disabled = $("importDataset").disabled = !scopeReady || scopeBusy;
    $("importDataset").title = t("importDatasetHelp");
    renderTasks();
  }

  // ---- Add images card -------------------------------------------------------------------------
  const prep = () => document.querySelector('input[name="importPrep"]:checked').value;
  const fromSource = () => !!currentWorkflow && $("importFromSource").checked;
  const importFolder = () => fromSource() ? rootImages() : $("importSource").value.trim();
  // Left/right end crops: for detection and keypoint tasks, and for the project's own images.
  const endsAllowed = () => !currentWorkflow || $("trainTask").value !== "classify";
  function tileMode() { return prep() === "ends" && endsAllowed() ? "ends" : "grid"; }
  function renderImport() {
    const shared = scopeReady && !currentWorkflow;
    if (!endsAllowed() && prep() === "ends") $("importPrepFull").checked = true;
    $("importPrepEndsLabel").classList.toggle("hidden", !endsAllowed());
    // A task can copy the project's source images; the source images themselves come from a folder.
    $("importFromBlock").classList.toggle("hidden", shared);
    $("importFromSourceCount").textContent = sourceTotal === null ? "" : fill(t("imageTotal"), {total: sourceTotal});
    $("importFolderRow").classList.toggle("hidden", fromSource());
    const mode = prep(), tiled = mode !== "full", ends = mode === "ends";
    $("importTileOptions").classList.toggle("hidden", !tiled);
    $("importTileOptions").disabled = !tiled || scopeBusy;
    $("importTileGrid").classList.toggle("hidden", ends);
    $("importTileEnds").classList.toggle("hidden", !ends);
    $("importPrepHelp").textContent = t(ends ? "prepHelpEnds" : tiled ? "prepHelpGrid" : "prepHelpFull");
    $("importImages").textContent = t(ends ? "importEnds" : tiled ? "importTiles" : "importImages");
    $("importImages").disabled = scopeBusy;
    if ($("trainTask").value !== "classify") {
      $("plainImportHelp").textContent = t(shared ? "sourceImportHelp" : "unifiedImportHelp");
    }
    $("exportDataset").classList.toggle("hidden", !currentWorkflow);
    $("exportDataset").disabled = scopeBusy;
    $("exportDataset").title = t("exportDatasetHelp");
    renderTileLimit();
  }
  async function refreshImageCount() {
    if (!scopeReady) { $("imageCount").textContent = ""; return; }
    const requested = project, folder = scopeImages();
    if ($("trainTask").value === "classify" && currentWorkflow) { $("imageCount").textContent = ""; return; }
    const result = await count(folder);
    if (requested !== project) return;
    $("imageCount").textContent = fill(t(currentWorkflow ? "imagesInTask" : "imagesInSource"), result);
    $("openProjectImages").classList.toggle("hidden", !result.total);
  }

  // Until a crop range is edited or used, the ranges follow the widest image.
  let endEdited = false;
  function endRanges() {
    const read = id => $(id).valueAsNumber;
    return {left: [read("importEndLeftFrom"), read("importEndLeftTo")],
            right: [read("importEndRightFrom"), read("importEndRightTo")]};
  }
  function followWidestImage() {
    const width = tileLimit && tileLimit.count ? tileLimit.width : 0;
    if (endEdited || !width) return;
    const span = Math.min(512, width);
    $("importEndLeftFrom").valueAsNumber = 0; $("importEndLeftTo").valueAsNumber = span;
    $("importEndRightFrom").valueAsNumber = width - span; $("importEndRightTo").valueAsNumber = width;
  }
  for (const id of ["importEndLeftFrom", "importEndLeftTo", "importEndRightFrom", "importEndRightTo"]) $(id).onchange = () => { endEdited = true; };
  // Tile width and height follow the largest image in the import source: a tile larger than
  // every image would only be padding. Each field shows min(requested, largest), where requested is
  // the last value the user typed (1024 by default), so it follows the size back up for larger images.
  const tileFields = [["Width", "width"], ["Height", "height"]];
  const tileRequested = {Width: 1024, Height: 1024};
  let tileLimit = null, tileLimitRequest = 0;
  // Same count as projects.choose_images: a share of all images in the folder, at least one.
  const share = () => $("importShare").valueAsNumber;
  const shareValid = () => share() > 0 && share() <= 100;
  function renderShare() {
    const total = tileLimit && tileLimit.count;
    $("importShareHint").textContent = !shareValid() ? t("invalidImportShare")
      : tileLimit && tileLimit.checking ? t("tileLimitChecking") : tileLimit && tileLimit.error ? `${t("error")}: ${tileLimit.error}`
      : !total ? "" : share() === 100 ? fill(t("shareAll"), {total})
      : fill(t("sharePart"), {total, count: Math.max(1, Math.floor(total * share() / 100 + 0.5))});
  }
  function renderTileLimit() {
    renderShare();
    const limit = tileLimit;
    $("importTileLimit").textContent = !limit ? "" : limit.checking ? t("tileLimitChecking")
      : limit.error ? `${t("error")}: ${limit.error}` : !limit.count ? t("tileLimitNone")
      : t(tileMode() === "ends" ? "endLimit" : "tileLimit").replace("{width}", limit.width).replace("{height}", limit.height);
  }
  function applyTileLimit() {
    for (const [field, key] of tileFields) {
      const input = $("importTile" + field), wanted = tileRequested[field];
      const max = tileLimit && tileLimit.count ? tileLimit[key] : 0;
      input.max = max ? String(max) : "";
      // An empty or invalid entry is left for the import validation to report.
      if (Number.isFinite(wanted)) input.valueAsNumber = max ? Math.min(wanted, max) : wanted;
    }
    followWidestImage();
    renderTileLimit();
  }
  async function refreshTileLimit() {
    const source = importFolder(), request = ++tileLimitRequest;
    if (!source) { tileLimit = null; applyTileLimit(); return; }
    tileLimit = {checking: true}; renderTileLimit();
    let limit;
    try { limit = await api("/projects/image-size", {source}); } catch (error) { limit = {error: error.message}; }
    if (request !== tileLimitRequest) return;  // A newer source or choice replaced this check.
    tileLimit = limit; applyTileLimit();
  }
  for (const [field] of tileFields) $("importTile" + field).onchange = () => {
    tileRequested[field] = $("importTile" + field).valueAsNumber; applyTileLimit();
  };
  // Each task keeps the source and tile settings of its last import; another task starts with the defaults.
  const importKey = () => `aikensa-import:${project}`;
  let importScope = null;
  function restoreImport() {
    if (importScope === project) return;
    importScope = project;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(importKey()) || "null"); } catch { /* Unreadable: use the defaults. */ }
    const card = {folder: "", prep: "full", width: 1024, height: 1024, overlap: 20, ends: null, ...saved};
    $("importFromSource").checked = !card.folder; $("importFromFolder").checked = !!card.folder;
    $("importSource").value = card.folder || preferences.import_folder || "";
    for (const [id, value] of [["importPrepFull", "full"], ["importTileModeGrid", "grid"], ["importTileModeEnds", "ends"]]) $(id).checked = card.prep === value;
    tileRequested.Width = card.width || 1024; tileRequested.Height = card.height || 1024;
    $("importTileOverlap").valueAsNumber = card.overlap === null ? 20 : card.overlap;
    endEdited = !!card.ends;
    const {left, right} = card.ends || {left: [0, 512], right: [328, 840]};
    $("importEndLeftFrom").valueAsNumber = left[0]; $("importEndLeftTo").valueAsNumber = left[1];
    $("importEndRightFrom").valueAsNumber = right[0]; $("importEndRightTo").valueAsNumber = right[1];
    $("importShare").valueAsNumber = 100;  // A share is chosen for one import and never carried along.
    $("imageImportStatus").textContent = "";
    tileLimit = null; applyTileLimit();
  }
  /** A new project in the place of a deleted one does not inherit its import settings. */
  window.forgetImport = contains => {
    importScope = null;
    for (const key of Object.keys(localStorage)) if (key.startsWith("aikensa-import:") && contains(key.slice(15))) localStorage.removeItem(key);
  };
  $("importShare").oninput = renderShare;
  $("importSource").onchange = refreshTileLimit;
  for (const input of document.querySelectorAll('input[name="importPrep"], input[name="importFrom"]')) {
    input.onchange = () => { renderImport(); return refreshTileLimit(); };
  }

  // Shows how many images a running import has processed; returns the function that ends the display.
  // The import itself is one open request, so its progress is asked for separately.
  window.followImport = (scope, id) => {
    const box = $(id), bar = $(id + "Bar"), label = $(id + "Text");
    let running = true;
    bar.removeAttribute("value");  // Moves without a position until the first count arrives.
    label.textContent = t("progressWaiting");
    box.classList.toggle("hidden", false);
    const poll = async () => {
      if (!running) return;
      try {
        const state = await api("/projects/import-progress", {project: scope});
        const key = {cutting: "progressCutting", copying: "progressCopying", checking: "progressChecking",
          exporting: "progressExporting", importing: "progressImporting"}[state.stage];
        if (running && key && state.total) {
          bar.max = state.total; bar.value = state.done;
          label.textContent = `${fill(t(key), state)} (${Math.floor(100 * state.done / state.total)}%)`;
        }
      } catch { /* The import request itself reports failures. */ }
      if (running) setTimeout(poll, 400);
    };
    poll();
    return () => { running = false; box.classList.toggle("hidden", true); };
  };

  $("importImages").onclick = () => perform(async () => {
    requireProject();
    if (scopeBusy) return;
    const source = importFolder();
    if (!source) { $("imageImportStatus").textContent = t("needImportFolder"); throw Error(t("needImportFolder")); }
    // The project's source images are plain images that tasks copy, whatever task type the root once had.
    const shared = !currentWorkflow, classify = !shared && $("trainTask").value === "classify";
    if (!shareValid()) { $("imageImportStatus").textContent = t("invalidImportShare"); throw Error(t("invalidImportShare")); }
    const data = {project, source, percent: share()};
    const mode = prep(), ends = mode === "ends" && endsAllowed(), tiled = mode !== "full";
    if (ends) {
      const ranges = endRanges();
      const valid = [ranges.left, ranges.right].every(([from, to]) => Number.isInteger(from) && Number.isInteger(to) && from >= 0 && from < to);
      if (!valid) { $("imageImportStatus").textContent = t("invalidImportEnds"); throw Error(t("invalidImportEnds")); }
      data.tiling = {mode: "ends", ...ranges};
    } else if (tiled) {
      const width = $("importTileWidth").valueAsNumber, height = $("importTileHeight").valueAsNumber;
      const overlap = $("importTileOverlap").valueAsNumber;
      if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1 || !Number.isFinite(overlap) || overlap < 0 || overlap >= 100) {
        $("imageImportStatus").textContent = t("invalidImportTiles");
        throw Error(t("invalidImportTiles"));
      }
      data.tiling = {width, height, overlap_percent: overlap};
    }
    const card = {folder: fromSource() ? "" : source, prep: mode, width: tileRequested.Width, height: tileRequested.Height,
      overlap: $("importTileOverlap").valueAsNumber, ends: ends ? {left: data.tiling.left, right: data.tiling.right} : null};
    scopeBusy = true; renderImport();
    $("imageImportStatus").textContent = t(ends ? "endWorking" : tiled ? "tileWorking" : "importingImages");
    let result;
    const finished = window.followImport(project, "importProgress");
    try {
      result = await api(classify ? "/classification/import" : "/projects/import", data);
      localStorage.setItem(importKey(), JSON.stringify(card));
      if (ends) endEdited = true;
      $("imageImportStatus").textContent = `${result.count} ${t("importedImages")}`;
      toast($("imageImportStatus").textContent);
    } catch (error) {
      $("imageImportStatus").textContent = `${t("error")}: ${error.message}`;
      throw error;
    } finally { finished(); scopeBusy = false; renderImport(); }
    if (classify) await window.classificationReview.refresh(result.id);
    else $("labelFolder").value = "";  // The editor reads the folder again, so the added images are listed.
    // Source images feed tasks, so the project page comes next; a task goes on to annotation.
    await navigateTo(shared ? "dashboard" : "review");
  });

  // ---- Actions ---------------------------------------------------------------------------------
  $("newTaskOpen").onclick = () => {
    newTaskOpen = true; renderProjectPage();
    $("workflowName").focus();
  };
  $("newTaskCancel").onclick = () => { newTaskOpen = false; renderProjectPage(); $("newTaskOpen").focus(); };
  $("sharedImagesButton").onclick = () => perform(async () => {
    requireProject();
    if (currentWorkflow && !await switchScope(rootProject, null, workflows)) return;
    await navigateTo("images");
  });
  $("createWorkflow").onclick = () => perform(async () => {
    requireProject();
    if (scopeBusy || !window.labelEditor.canLeave()) return;
    const name = $("workflowName").value.trim();
    if (!name) { $("workflowName").focus(); throw Error(t("needTaskName")); }
    const recipe = document.querySelector('input[name="workflowTask"]:checked').value;
    const parent = rootProject;
    let created, available;
    scopeBusy = true; renderProjectPage();
    try {
      created = await api("/workflows/create", {project: parent, name, task: recipe === "crops" ? "classify" : recipe});
      available = (await api("/workflows/list", {project: parent})).workflows;
    } finally { scopeBusy = false; renderProjectPage(); }
    if (!await switchScope(parent, created, available, false)) return;
    $("workflowName").value = ""; newTaskOpen = false;
    if (recipe === "pose") $("trainKeypoints").value = "2";
    if (recipe === "crops") {
      $("cropSource").value = joinPath(parent, "images");
      await navigateTo("crops");
      return;
    }
    if (recipe === "classify") return;  // Classes come from the chosen folders on the Images page.
    // The new task starts empty: its Images page offers the source images with the preparation choice.
    const hasSource = !!sourceTotal;
    $("importFromSource").checked = hasSource; $("importFromFolder").checked = !hasSource;
    $("importPrepFull").checked = true;
    $("importShare").valueAsNumber = 100;
    renderImport();
    $("imageImportStatus").textContent = fill(t("taskCreated"), {name: created.name});
  });
  $("workflowName").onkeydown = event => { if (event.key === "Enter") $("createWorkflow").click(); };
  $("projectName").onkeydown = event => { if (event.key === "Enter") $("createProject").click(); };

  // ---- Move a dataset to another machine -------------------------------------------------------
  // Both ask for the file or folder first; only one long operation runs at a time.
  async function transfer(id, kind, working, request, scope) {
    requireProject();
    if (scopeBusy) return null;
    const status = $(id + "Status");
    const picked = await api("/browse", {kind});
    if (!picked.path || scopeBusy) return null;
    scopeBusy = true; render();
    status.textContent = t(working);
    const finished = window.followImport(scope, id + "Progress");
    try { return await request(picked.path); } catch (error) {
      status.textContent = `${t("error")}: ${error.message}`;
      throw error;
    } finally { finished(); scopeBusy = false; render(); }
  }
  $("exportDataset").onclick = () => perform(async () => {
    const task = project;
    const result = await transfer("datasetExport", "folder", "datasetExporting",
      destination => api("/datasets/export", {project: task, destination}), task);
    if (result) $("datasetExportStatus").textContent = fill(t("datasetExported"), {...result, size: Math.max(1, Math.round(result.size / 1048576))});
  });
  $("importDataset").onclick = () => perform(async () => {
    const parent = rootProject;
    const result = await transfer("datasetImport", "file", "datasetImporting",
      file => api("/datasets/import", {project: parent, file}), parent);
    if (!result) return;
    workflows = (await api("/workflows/list", {project: parent})).workflows;
    renderWorkflows();
    await refreshCounts();
    $("datasetImportStatus").textContent = fill(t(result.project ? "datasetImportedFrom" : "datasetImported"), result);
    toast($("datasetImportStatus").textContent);
  });

  // ---- Hooks -----------------------------------------------------------------------------------
  function render() {
    renderProjectPage();
    renderImport();
  }
  const originalRender = window.workflowUI.render;
  window.workflowUI.render = () => { originalRender(); render(); };
  const originalNavigate = window.workflowUI.navigate;
  window.workflowUI.navigate = async target => {
    $("datasetExportStatus").textContent = $("datasetImportStatus").textContent = "";
    try { return await originalNavigate(target); } finally {
      const page = window.workflowUI.page === target ? target : "";  // Another page may have been opened meanwhile.
      if (page === "images") restoreImport();
      render();
      if (page === "dashboard") perform(refreshCounts);
      if (page === "images") { perform(refreshCounts); perform(refreshImageCount); perform(refreshTileLimit); }
    }
  };
  translate();
  render();
})();
