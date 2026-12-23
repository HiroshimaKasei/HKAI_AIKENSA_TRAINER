Object.assign(text.en, {
  stepProject: "Project", stepImages: "Images", stepReview: "Annotate",
  stepReviewClass: "Check classes", hintImagesClass: "Choose your OK and NG folders, or import images that are not sorted yet.",
  hintReviewClass: "Check that every image is in the right class. You can return to any step.",
  stepTrain: "Train", stepResults: "Results", manageProject: "Manage project",
  continueImages: "Continue to images", continueReview: "Open images / continue review",
  continueTrain: "Continue to training", addImages: "Add images", backImages: "Back to images",
  backTrain: "Back to training", optionalCrops: "Optional: classify detected parts",
  optionalCropsHelp: "Use a detection checkpoint to crop parts instead of classifying whole images. Crops enter the same review explorer.",
  unifiedImportHelp: "Copy source images into this workspace. Originals are unchanged. Classification imports are ready to assign immediately.",
  sourceReviewed: "Assigned images in this workspace",
  reviewedTrainHelp: "Assigned images from completed batches are prepared automatically. Unassigned and discarded images are excluded. Each source stays in one split.",
  advancedDatasets: "Advanced: dataset tools", advancedTiling: "Advanced: tile only for this training run",
  trainTileHelp: "Cuts the labeled images into tiles when the dataset is built, and leaves the task's images as they are. To tile the images you label, choose Grid tiles when adding images instead.",
  advancedClassExport: "Advanced: export class folders",
  advancedDatasetHelp: "Optional exports and external class-folder preparation. Not required for normal training.",
  workflowHelp: "Select a workspace in the explorer, or create one below. All tasks follow the same steps; their images, labels and runs stay separate.",
  workflows: "Task workspaces", workflowName: "New workspace name", createWorkflow: "Create workspace",
  legacyWorkflow: "Project images (existing data)", activeWorkflow: "Task workspace",
  trainHelp: "Choose your model and split, then start. Saved labels or assigned classes are prepared automatically; no manual conversion is needed.",
  hintProject: "Open or create a project, then choose its task workspace.",
  hintImages: "Add images to this task, then continue to Annotate.",
  hintReview: "Review and save labels before training. You can return to any step.",
  hintTrain: "Train from this task's saved labels, or from a prepared YOLO dataset.",
  hintResults: "This task's training runs: compare them, try a model on images, and export weights.",
  emptyImages: "No images yet. Use Images to import a folder.",
  emptyBatches: "No images or crops yet. Use Images to import a folder or generate crops.",
  emptyAssignments: "No classified images yet. Select an image on the left and assign a class.",
  labelToTrain: "Continue to training",
  batchFailed: "Crop generation failed", working: "Working…",
  selectBatch: "No image batches yet.", allImages: "All images",
  noRuns: "No training runs in this task yet."
});
Object.assign(text.ja, {
  stepProject: "プロジェクト", stepImages: "画像", stepReview: "ラベル付け",
  stepReviewClass: "クラスの確認", hintImagesClass: "OK と NG のフォルダーを選ぶか、まだ分類していない画像を取り込みます。",
  hintReviewClass: "すべての画像が正しいクラスにあるか確認します。どの手順にも戻れます。",
  stepTrain: "学習", stepResults: "結果", manageProject: "プロジェクト管理",
  continueImages: "画像へ進む", continueReview: "画像を開く・確認を続ける",
  continueTrain: "学習へ進む", addImages: "画像を追加", backImages: "画像へ戻る",
  backTrain: "学習へ戻る", optionalCrops: "任意：検出した部品を分類",
  optionalCropsHelp: "画像全体の代わりに検出モデルで部品を切り出せます。切り出した画像も同じ画面で分類します。",
  unifiedImportHelp: "元画像を変更せず、この作業領域にコピーします。分類用の画像は取り込み後すぐにクラスを割り当てられます。",
  sourceReviewed: "この作業領域の分類済み画像",
  reviewedTrainHelp: "完了した結果の分類済み画像を自動でデータセットにします。未割り当て・除外画像は含めません。同じ元画像は同じ分割に入ります。",
  advancedDatasets: "詳細：データセットツール", advancedTiling: "詳細：この学習のときだけタイルに分割",
  trainTileHelp: "データセットを作るときにラベル付き画像をタイルに分割します。タスクの画像はそのままです。ラベル付けする画像自体を分割する場合は、画像を追加するときに「格子状のタイル」を選んでください。",
  advancedClassExport: "詳細：クラス別フォルダーへ出力",
  advancedDatasetHelp: "外部データの準備や手動出力用です。通常の学習には必要ありません。",
  workflowHelp: "左の一覧で作業領域を選ぶか、下で新規作成します。どのタスクも同じ手順で進み、画像・ラベル・学習履歴は個別に保存されます。",
  workflows: "タスクの作業領域", workflowName: "新しい作業領域名", createWorkflow: "作業領域を作成",
  legacyWorkflow: "プロジェクト直下（既存データ）", activeWorkflow: "タスクの作業領域",
  trainHelp: "モデルと分割率を選び、学習を開始します。保存したラベルや分類結果から自動でデータセットを準備します。手動変換は不要です。",
  hintProject: "プロジェクトを開くか作成し、タスクの作業領域を選びます。",
  hintImages: "このタスクに画像を追加し、ラベル付けへ進みます。",
  hintReview: "ラベルを確認・保存してから学習します。どの手順にも戻れます。",
  hintTrain: "このタスクの保存済みラベル、または準備済みの YOLO データセットから学習します。",
  hintResults: "このタスクの学習結果です。比較、画像での試行、重みの書き出しができます。",
  emptyImages: "画像がありません。「画像」でフォルダーを取り込んでください。",
  emptyBatches: "画像がありません。「画像」で取り込み、または切り出しを行ってください。",
  emptyAssignments: "分類結果がありません。左の画像を選んでクラスを割り当ててください。",
  labelToTrain: "学習へ進む",
  batchFailed: "切り出しに失敗しました", working: "処理中…", selectBatch: "画像がまだありません。", allImages: "すべての画像",
  noRuns: "このタスクには学習履歴がありません。"
});

(() => {
  let page = "home", task = $("trainTask").value, clicked = 0, opened = 0;
  let places = {}, placesOf = null;  // Scroll position of each page of the open task.
  // Pages inside a task (or the project's source images) highlight one step; the others have no step bar.
  const stages = {images: "images", crops: "images", labeling: "review", classifyImages: "review",
    training: "training", dataset: "training", results: "results"};
  const hints = {images: "hintImages", review: "hintReview", training: "hintTrain", results: "hintResults"};
  const free = ["home", "settings"];

  function renderContext() {
    const name = scopeReady ? rootProject.replace(/[\\\/]+$/, "").split(/[\\\/]/).pop() : "";
    $("ctxProject").textContent = name;
    $("ctxProject").title = scopeReady ? rootProject : "";
    $("ctxProject").classList.toggle("active", page === "dashboard");
    $("ctxProjects").classList.toggle("active", page === "home");
    for (const id of ["ctxSepProject", "ctxProject", "ctxSepTask", "workflowSelect"]) $(id).classList.toggle("hidden", !scopeReady);
    // The task type is a property of a task; it is chosen here only for the project's own images.
    $("trainTask").classList.toggle("hidden", !scopeReady || !!currentWorkflow);
    $("trainTask").title = t("taskTypeLabel");
  }

  function render() {
    document.body.classList.toggle("annotating", page === "labeling");
    for (const name of [...document.body.classList]) if (name.startsWith("page-")) document.body.classList.remove(name);
    document.body.classList.add(`page-${page}`);
    task = $("trainTask").value;
    const classify = task === "classify";
    $("trainTask").disabled = !scopeReady || !!currentWorkflow;
    $("cropInputOption").classList.toggle("hidden", !classify);
    $("classFolderOption").classList.toggle("hidden", !classify);
    $("detectionExport").classList.toggle("hidden", classify);
    $("classificationPrepare").classList.toggle("hidden", !classify);
    $("task").value = task === "pose" ? "pose" : "detect";
    $("task").disabled = !!currentWorkflow;
    for (const tool of ["rectangle", "point", "line", "linestrip"]) {
      const button = document.querySelector(`#labelTools [data-tool="${tool}"]`);
      const hidden = tool === "rectangle" ? task === "pose" : task !== "pose";
      if (hidden && button.classList.contains("active")) document.querySelector('#labelTools [data-tool="select"]').click();
      button.classList.toggle("hidden", hidden);
    }
    // Classification has its own wording: folders and classes instead of boxes and labels.
    const copy = {reviewStepLabel: ["stepReview", "stepReviewClass"], plainImportTitle: ["importImages", "classPlainTitle"],
      plainImportHelp: ["unifiedImportHelp", "classPlainHelp"]};
    for (const [id, keys] of Object.entries(copy)) {
      $(id).dataset.i = keys[classify ? 1 : 0];
      $(id).textContent = t($(id).dataset.i);
    }
    const stage = stages[page];
    $("workflowHint").textContent = stage ? t(classify && ["images", "review"].includes(stage) ? `${hints[stage]}Class` : hints[stage]) : "";
    document.querySelector(".workflow-steps").classList.toggle("hidden", !stage || !scopeReady);
    $("workflowHint").classList.toggle("hidden", !stage || !scopeReady);
    document.querySelectorAll("[data-page]").forEach(button => {
      button.disabled = !scopeReady && !free.includes(button.dataset.page);
    });
    document.querySelectorAll(".workflow-steps button").forEach(button => {
      const active = button.dataset.page === stage;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    renderContext();
  }

  async function navigate(target) {
    if (scopeBusy) return false;
    if (!free.includes(target)) requireProject();
    const click = ++clicked;
    if (target === "review") target = task === "classify" ? "classifyImages" : "labeling";
    // Pending auto-saves finish before leaving, so only changes auto-save skipped still ask.
    if (target !== "labeling" && window.labelEditor.flushAutoSave) await window.labelEditor.flushAutoSave();
    if (click !== clicked) return false;  // Another step was chosen meanwhile.
    if (target !== "labeling" && window.labelEditor.hasUnsaved()) {
      if (target === "training") throw Error(t("saveBeforeTrain"));
      if (!await window.labelEditor.mayLeave()) return false;
      if (!window.labelEditor.reset(true)) return false;
    }
    // Each page of a task opens again where it was left; another task starts at the top.
    if (placesOf !== project) { places = {}; placesOf = project; } else places[page] = window.scrollY || 0;
    page = target;
    const request = ++opened, left = () => request !== opened;
    document.querySelectorAll("main>section").forEach(section => section.classList.toggle("hidden", section.id !== page));
    render();
    window.scrollTo(0, places[page] || 0);
    // The page is open now. Its data follows, and another step can be chosen without waiting for it.
    try {
      if (target === "labeling" && !$("labelFolder").value) {
        if (!await window.labelEditor.openFolder(joinPath(project, "images"))) return false;
      }
      if (page === "labeling") window.labelEditor.resize();
      if (target === "classifyImages") await window.classificationReview.refresh();
      if (target === "training") {
        if (window.retrainForm) window.retrainForm.opened();
        if ($("trainSourceMode").value === "labeled") await scanLabels();
        if (!left() && task === "classify" && window.trainingForm) await window.trainingForm.loadClasses();
      }
      if (target === "results") await refreshRuns();
      return !left();
    } catch (error) {
      if (left()) return false;  // A problem with the data of a page that is no longer open.
      throw error;
    }
  }

  window.workflowUI = {navigate, render, get task() { return task; }, get page() { return page; },
    // The step a page belongs to, so another task can be opened at the same one.
    get step() { return stages[page] || "images"; }};
  updateTask();
  translate();
})();
