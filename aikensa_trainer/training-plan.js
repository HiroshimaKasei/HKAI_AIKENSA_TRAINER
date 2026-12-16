/* Project-level entry points; task editors and training retain their existing guards. */
Object.assign(text.en, {
  chooseProject: "Choose a project", chooseProjectHelp: "Start a new project or continue an existing one.",
  createChoiceHelp: "Start with a new project name.", openChoiceHelp: "Continue from a saved project folder.",
  openExistingProject: "Open existing project", projectSaveLocation: "Save location", changeLocation: "Change location",
  openProjectHelp: "Select the project folder you previously created, or choose a project in the sidebar.",
  tileOnImport: "Split large images into tiles", optional: "Optional", tileSettings: "Tile settings",
  tileImportHelp: "Import smaller tiles instead of full-size images. Original files stay unchanged.",
  tileImportDetail: "Tiles are saved in this project or task. Tiles from the same original stay together when splitting training and validation data.",
  importTiles: "Tile and import images", importingImages: "Importing images…", invalidImportTiles: "Enter positive whole numbers for tile width and height, and an overlap from 0 to less than 100%.",
  tileLimit: "Largest image: {width} × {height} px. Tile width and height follow it and cannot be larger.",
  tileLimitChecking: "Checking image sizes…", tileLimitNone: "No readable images found in this folder.",
  tileMode: "How to split", tileModeGrid: "Grid tiles", tileModeEnds: "Left / right ends (both-end keypoints)",
  endLeft: "Left images", endRight: "Right images", endFrom: "From x (px)", endTo: "To x (px)",
  endHelp: "Images with “left” in the file name keep the left range, and images with “right” keep the right range. Other images give one crop of each. A range keeps columns from x up to (not including) to x.",
  endLimit: "Largest image: {width} × {height} px. Each range must fit inside the width of the images it applies to.",
  importEnds: "Crop and import images", endWorking: "Cropping images…",
  invalidImportEnds: "Enter whole numbers for each range, with From x at least 0 and less than To x.",
  stepProject: "Training setup", trainingApproach: "TRAINING WORKFLOW",
  multiTitle: "Multi AI training", singleTitle: "Single AI training",
  multiDescription: "One source dataset. Multiple models in one project.",
  singleDescription: "Receive a prepared dataset and train one model.",
  multiPlan: "One project, connected tasks",
  multiHelp: "Import source images once into the project, then create a task below. Each task gets its own image copy, annotations and training runs.",
  sharedImages: "Source images", keypointRoute: "Both-end keypoints / detection / classification",
  cropRoute: "For part classification: train a detector → generate crops → assign classes → train a classifier. Cropping uses the detector; it is not a separate training job.",
  manageShared: "Open project source images", handoffTitle: "Prepared dataset → train → results",
  handoffHelp: "Open or create a project to save your run. Choose the task in the sidebar, then select the dataset supplied for training: a YOLO YAML for detection/keypoints, or a train/val folder for classification.",
  openHandoff: "Set up handoff training", endKeypoints: "Both-end keypoints",
  wholeClassification: "Whole-image classification", partClassification: "Detection crops → classification",
  workflows: "Add a model task", workflowName: "Task name", createWorkflow: "Create task",
  workflowHelp: "Choose a task and give it a name. Keypoint and detection tasks copy the project source images. A whole-image classification task starts empty: choose your OK and NG folders in the next step. For part classification, choose a trained detector to generate crops.",
  legacyWorkflow: "Project source images", activeWorkflow: "Current task",
  sourceHint: "Import the shared source images here. Return to Training setup to create model tasks from them.",
  hintProject: "Choose your training workflow, then open or create a project.",
  singleHint: "Choose the supplied dataset and model settings, start training, then review the results.",
  currentProject: "Current project", switchProject: "Switch or create project", keepProject: "Keep current project"
});
Object.assign(text.ja, {
  chooseProject: "プロジェクトを選択", chooseProjectHelp: "新しく作成するか、既存のプロジェクトを開きます。",
  createChoiceHelp: "新しい名前でプロジェクトを作成します。", openChoiceHelp: "保存済みのプロジェクトから作業を再開します。",
  openExistingProject: "既存のプロジェクトを開く", projectSaveLocation: "保存先", changeLocation: "保存先を変更",
  openProjectHelp: "以前作成したプロジェクトフォルダーを指定するか、左の一覧から選択してください。",
  tileOnImport: "大きな画像をタイルに分割", optional: "任意", tileSettings: "タイルの設定",
  tileImportHelp: "画像全体の代わりに、小さなタイルとして取り込みます。元のファイルは変更しません。",
  tileImportDetail: "現在のプロジェクトまたはタスクに保存します。同じ元画像のタイルは、学習用・検証用の分割時に同じグループに保持します。",
  importTiles: "分割して画像を取り込む", importingImages: "画像を取り込み中…", invalidImportTiles: "幅と高さは正の整数、重なりは 0% 以上 100% 未満で指定してください。",
  tileLimit: "最大の画像: {width} × {height} px。タイルの幅と高さはこのサイズに合わせ、これを超えることはできません。",
  tileLimitChecking: "画像サイズを確認中…", tileLimitNone: "このフォルダーに読み込める画像がありません。",
  tileMode: "分割の方法", tileModeGrid: "格子状のタイル", tileModeEnds: "左右の端 (両端キーポイント)",
  endLeft: "左側の画像", endRight: "右側の画像", endFrom: "開始 x (px)", endTo: "終了 x (px)",
  endHelp: "ファイル名に「left」を含む画像は左の範囲、「right」を含む画像は右の範囲を切り出します。どちらも含まない画像からは両方を 1 枚ずつ切り出します。範囲は開始 x から終了 x の手前までの列です。",
  endLimit: "最大の画像: {width} × {height} px。各範囲は、対象となる画像の幅に収まる必要があります。",
  importEnds: "切り出して画像を取り込む", endWorking: "画像を切り出し中…",
  invalidImportEnds: "各範囲に整数を入力してください。開始 x は 0 以上で、終了 x より小さくしてください。",
  stepProject: "学習のセットアップ", trainingApproach: "学習ワークフロー",
  multiTitle: "マルチ AI 学習", singleTitle: "シングル AI 学習",
  multiDescription: "1 つの元データから、複数のモデルを学習します。",
  singleDescription: "引き継いだデータセットで、1 つのモデルを学習します。",
  multiPlan: "1 つのプロジェクトで、複数のタスクを管理",
  multiHelp: "まずプロジェクトに元画像を取り込み、下でタスクを作成します。各タスクに画像をコピーし、ラベルと学習履歴を個別に管理します。",
  sharedImages: "共通の元画像", keypointRoute: "両端キーポイント ／ 物体検出 ／ 画像分類",
  cropRoute: "部品を分類する場合：検出モデルの学習 → 切り出し → クラスの割り当て → 分類モデルの学習。切り出しには検出モデルを使用し、別のモデル学習は不要です。",
  manageShared: "プロジェクトの元画像を開く", handoffTitle: "準備済みデータセット → 学習 → 結果",
  handoffHelp: "学習履歴を保存するプロジェクトを開くか作成します。左側でタスクを選び、引き継いだデータセットを指定してください。検出・キーポイントは YOLO YAML、分類は train / val を含むフォルダーを使用します。",
  openHandoff: "引き継ぎ学習を設定", endKeypoints: "両端キーポイント",
  wholeClassification: "画像全体の分類", partClassification: "検出・切り出し → 部品分類",
  workflows: "モデルのタスクを追加", workflowName: "タスク名", createWorkflow: "タスクを作成",
  workflowHelp: "タスクの種類と名前を指定します。キーポイント・検出には、プロジェクトの元画像をコピーします。画像全体の分類は空の状態で作成し、次の手順で OK と NG のフォルダーを選びます。部品分類は、検出モデルを選んで画像を切り出します。",
  legacyWorkflow: "プロジェクトの元画像", activeWorkflow: "現在のタスク",
  sourceHint: "ここで共通の元画像を取り込みます。「学習のセットアップ」に戻り、元画像から各モデルのタスクを作成してください。",
  hintProject: "学習ワークフローを選び、プロジェクトを開くか作成します。",
  singleHint: "引き継いだデータセットとモデル設定を指定し、学習後に結果を確認します。",
  currentProject: "現在のプロジェクト", switchProject: "プロジェクトを切り替え・作成", keepProject: "現在のプロジェクトのまま"
});

(() => {
  const modeKey = () => `aikensa-training-mode:${rootProject || "new"}`;
  // Once a project is open, the chooser collapses to one line so setup fits on one screen.
  let chooserOpen = false;
  const mode = () => (localStorage.getItem(modeKey()) || localStorage.getItem("aikensa-training-mode:new")) === "single" ? "single" : "multi";
  function render() {
    const single = mode() === "single";
    $("multiMode").setAttribute("aria-pressed", String(!single));
    $("singleMode").setAttribute("aria-pressed", String(single));
    // While switching projects, the current project's task cards are hidden.
    const showTasks = scopeReady && !chooserOpen;
    for (const id of ["multiOverview", "multiTaskSetup", "setupContinueImages"]) $(id).classList.toggle("hidden", single || !showTasks);
    $("singleOverview").classList.toggle("hidden", !single || !showTasks);
    $("createProjectLocation").textContent = preferences.project_parent || t("noParent");
    const collapsed = scopeReady && !chooserOpen;
    $("projectCurrent").classList.toggle("hidden", !collapsed);
    $("projectChooser").classList.toggle("hidden", collapsed);
    $("projectChooserClose").classList.toggle("hidden", !scopeReady);
    $("projectCurrentName").textContent = scopeReady ? rootProject.split(/[\\/]/).filter(Boolean).pop() || rootProject : "";
    $("projectCurrentPath").textContent = scopeReady ? rootProject : "";
    $("projectCurrentPath").title = $("projectCurrentPath").textContent;
    renderImport();
    $("handoffButton").disabled = $("sharedImagesButton").disabled = !scopeReady || scopeBusy;
    if (!single && scopeReady && !currentWorkflow && !$("images").classList.contains("hidden")) $("workflowHint").textContent = t("sourceHint");
    if (single && !$("training").classList.contains("hidden")) $("workflowHint").textContent = t("singleHint");
  }
  function renderImport() {
    const tiled = $("importTileEnabled").checked;
    $("importTileOptions").classList.toggle("hidden", !tiled);
    $("importTileOptions").disabled = !tiled || scopeBusy;
    $("importTileEnabled").setAttribute("aria-expanded", String(!!tiled));
    $("importTileEnabled").disabled = scopeBusy;
    const allowed = endsAllowed(), ends = tiled && tileMode() === "ends";
    if (!allowed) { $("importTileModeGrid").checked = true; $("importTileModeEnds").checked = false; }
    $("importTileModeRow").classList.toggle("hidden", !allowed);
    $("importTileGrid").classList.toggle("hidden", ends);
    $("importTileEnds").classList.toggle("hidden", !ends);
    $("importImages").textContent = t(ends ? "importEnds" : tiled ? "importTiles" : "importImages");
    renderTileLimit();
  }
  // Left/right end crops are for both-end keypoints: offered in pose workspaces and for shared project images.
  function endsAllowed() {
    return (mode() === "multi" && !currentWorkflow) || $("trainTask").value === "pose";
  }
  function tileMode() {
    return $("importTileModeEnds").checked && endsAllowed() ? "ends" : "grid";
  }
  // Crop ranges are remembered per browser; until edited, the right range follows the widest image.
  const endKey = "aikensa-end-crop";
  let endEdited = false;
  try {
    const saved = JSON.parse(localStorage.getItem(endKey) || "null");
    if (saved && Array.isArray(saved.left) && Array.isArray(saved.right)) {
      for (const [side, name] of [["left", "Left"], ["right", "Right"]]) {
        $(`importEnd${name}From`).valueAsNumber = saved[side][0];
        $(`importEnd${name}To`).valueAsNumber = saved[side][1];
      }
      endEdited = true;
    }
  } catch { /* Ignore unreadable saved ranges. */ }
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
  const endInputs = ["importEndLeftFrom", "importEndLeftTo", "importEndRightFrom", "importEndRightTo"];
  for (const id of endInputs) $(id).onchange = () => { endEdited = true; };
  for (const id of ["importTileModeGrid", "importTileModeEnds"]) $(id).onchange = renderImport;
  // Tile width and height follow the largest image in the import source: a tile larger than
  // every image would only be padding. Each field shows min(requested, largest), where requested is
  // the last value the user typed (1024 by default), so it follows the size back up for larger images.
  const tileFields = [["Width", "width"], ["Height", "height"]];
  const tileRequested = {Width: 1024, Height: 1024};
  let tileLimit = null, tileLimitRequest = 0;
  function renderTileLimit() {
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
    const source = $("importSource").value.trim(), request = ++tileLimitRequest;
    if (!$("importTileEnabled").checked || !source) { tileLimit = null; applyTileLimit(); return; }
    tileLimit = {checking: true}; renderTileLimit();
    let limit;
    try { limit = await api("/projects/image-size", {source}); } catch (error) { limit = {error: error.message}; }
    if (request !== tileLimitRequest) return;  // A newer source or toggle replaced this check.
    tileLimit = limit; applyTileLimit();
  }
  for (const [field] of tileFields) $("importTile" + field).onchange = () => {
    tileRequested[field] = $("importTile" + field).valueAsNumber; applyTileLimit();
  };
  $("importSource").onchange = refreshTileLimit;
  $("importTileEnabled").onchange = () => { renderImport(); return refreshTileLimit(); };
  for (const action of ["Create", "Open"]) $("choose" + action + "Project").onclick = () => {
    for (const choice of ["Create", "Open"]) {
      $("choose" + choice + "Project").setAttribute("aria-pressed", String(choice === action));
      $(choice.toLowerCase() + "ProjectPanel").classList.toggle("hidden", choice !== action);
    }
    $(action === "Create" ? "projectName" : "project").focus();
  };
  const originalRender = window.workflowUI.render;
  window.workflowUI.render = () => { originalRender(); render(); };
  // Navigation calls its local render; translate and scope changes use the public hook.
  const originalNavigate = window.workflowUI.navigate;
  window.workflowUI.navigate = async target => { try { return await originalNavigate(target); } finally { render(); } };
  for (const value of ["multi", "single"]) $(value + "Mode").onclick = () => {
    if (scopeBusy) return;
    localStorage.setItem(modeKey(), value);
    render();
  };
  $("projectSwitch").onclick = () => {
    chooserOpen = true; render();
    $($("openProjectPanel").classList.contains("hidden") ? "chooseCreateProject" : "chooseOpenProject").focus();
  };
  $("projectChooserClose").onclick = () => { chooserOpen = false; render(); $("projectSwitch").focus(); };
  // Opening a project returns to the plan so the chosen entry point stays visible.
  for (const id of ["openProject", "createProject"]) {
    const original = $(id).onclick;
    $(id).onclick = async () => {
      await original();
      if (scopeReady) chooserOpen = false;
      if (scopeReady) await perform(() => navigateTo("dashboard"));
    };
  }
  const originalImport = $("importImages").onclick;
  $("importImages").onclick = () => {
    const tiled = $("importTileEnabled").checked;
    const shared = mode() === "multi" && !currentWorkflow;
    if (!shared && !tiled) return originalImport();
    return perform(async () => {
      requireProject();
      if (scopeBusy) return;
      const classify = !shared && $("trainTask").value === "classify";
      const data = {project: shared ? rootProject : project, source: $("importSource").value};
      const ends = tiled && tileMode() === "ends";
      if (ends) {
        const ranges = endRanges();
        const valid = [ranges.left, ranges.right].every(([from, to]) => Number.isInteger(from) && Number.isInteger(to) && from >= 0 && from < to);
        if (!valid) {
          $("imageImportStatus").textContent = t("invalidImportEnds");
          throw Error(t("invalidImportEnds"));
        }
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
      scopeBusy = true; $("importImages").disabled = true; renderImport();
      $("imageImportStatus").textContent = t(ends ? "endWorking" : tiled ? "tileWorking" : "importingImages");
      try {
        const result = await api(classify ? "/classification/import" : "/projects/import", data);
        if (ends) { localStorage.setItem(endKey, JSON.stringify({left: data.tiling.left, right: data.tiling.right})); endEdited = true; }
        $("imageImportStatus").textContent = `${result.count} ${t("importedImages")}`;
        toast($("imageImportStatus").textContent);
        if (classify) await window.classificationReview.refresh(result.id);
      } catch (error) {
        $("imageImportStatus").textContent = `${t("error")}: ${error.message}`;
        throw error;
      } finally { scopeBusy = false; $("importImages").disabled = false; renderImport(); }
      await navigateTo(shared ? "dashboard" : "review");
    });
  };
  $("sharedImagesButton").onclick = () => perform(async () => {
    requireProject();
    if (currentWorkflow && !await switchScope(rootProject, null, workflows)) return;
    await navigateTo("images");
  });
  $("handoffButton").onclick = () => perform(async () => {
    requireProject();
    const previous = $("trainSourceMode").value;
    $("trainSourceMode").value = "prepared";
    updateSourceMode();
    try {
      if (await navigateTo("training")) { $("trainDataset").focus(); return; }
    } catch (error) {
      $("trainSourceMode").value = previous; updateSourceMode(); throw error;
    }
    $("trainSourceMode").value = previous; updateSourceMode();
  });
  $("createWorkflow").onclick = () => perform(async () => {
    requireProject();
    if (scopeBusy || !window.labelEditor.canLeave()) return;
    const recipe = $("workflowTask").value;
    const parent = rootProject;
    let created, available;
    scopeBusy = true; $("createWorkflow").disabled = true;
    try {
      created = await api("/workflows/create", {
        project: parent, name: $("workflowName").value.trim(),
        task: recipe === "crops" ? "classify" : recipe,
        source: ["crops", "classify"].includes(recipe) ? "" : parent.replace(/[\\/]+$/, "") + "\\images"
      });
      available = (await api("/workflows/list", {project: parent})).workflows;
    } finally { scopeBusy = false; $("createWorkflow").disabled = !scopeReady; }
    if (!await switchScope(parent, created, available, false)) return;
    $("workflowName").value = "";
    if (recipe === "pose") $("trainKeypoints").value = "2";
    if (recipe === "crops") {
      $("cropSource").value = parent.replace(/[\\/]+$/, "") + "\\images";
      await navigateTo("crops");
    } else await navigateTo(recipe === "classify" ? "images" : "review");  // Classes come from the chosen folders.
  });
  translate();
  render();
})();
