Object.assign(text.en, {
  stepProject: "Project & task", stepImages: "Images", stepReview: "Annotate",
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
  advancedDatasets: "Advanced: dataset tools", advancedTiling: "Advanced: image tiling",
  advancedClassExport: "Advanced: export class folders",
  advancedDatasetHelp: "Optional exports and external class-folder preparation. Not required for normal training.",
  workflowHelp: "Select a workspace in the explorer, or create one below. All tasks follow the same steps; their images, labels and runs stay separate.",
  workflows: "Task workspaces", workflowName: "New workspace name", createWorkflow: "Create workspace",
  legacyWorkflow: "Project images (existing data)", activeWorkflow: "Task workspace",
  trainHelp: "Choose your model and split, then start. Saved labels or assigned classes are prepared automatically; no manual conversion is needed.",
  hintProject: "Open or create a project, then choose its task workspace.",
  hintImages: "Import images, or continue with images already in this workspace.",
  hintReview: "Review and save labels before training. You can return to any step.",
  hintTrain: "Train from this workspace, or select an existing prepared dataset.",
  hintResults: "Review training status, logs and weights for the selected workspace.",
  emptyImages: "No images yet. Use Images to import a folder.",
  emptyBatches: "No images or crops yet. Use Images to import a folder or generate crops.",
  emptyAssignments: "No classified images yet. Select an image on the left and assign a class.",
  labelToTrain: "Continue to training",
  batchFailed: "Crop generation failed", working: "Working…",
  selectBatch: "No image batches yet.", allImages: "All images",
  noRuns: "No training runs in this workspace yet."
});
Object.assign(text.ja, {
  stepProject: "プロジェクト・タスク", stepImages: "画像", stepReview: "ラベル付け",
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
  advancedDatasets: "詳細：データセットツール", advancedTiling: "詳細：画像の分割",
  advancedClassExport: "詳細：クラス別フォルダーへ出力",
  advancedDatasetHelp: "外部データの準備や手動出力用です。通常の学習には必要ありません。",
  workflowHelp: "左の一覧で作業領域を選ぶか、下で新規作成します。どのタスクも同じ手順で進み、画像・ラベル・学習履歴は個別に保存されます。",
  workflows: "タスクの作業領域", workflowName: "新しい作業領域名", createWorkflow: "作業領域を作成",
  legacyWorkflow: "プロジェクト直下（既存データ）", activeWorkflow: "タスクの作業領域",
  trainHelp: "モデルと分割率を選び、学習を開始します。保存したラベルや分類結果から自動でデータセットを準備します。手動変換は不要です。",
  hintProject: "プロジェクトを開くか作成し、タスクの作業領域を選びます。",
  hintImages: "画像を取り込むか、この作業領域の既存画像で確認を続けます。",
  hintReview: "ラベルを確認・保存してから学習します。どの手順にも戻れます。",
  hintTrain: "現在の作業領域、または既存のデータセットから学習します。",
  hintResults: "選択した作業領域の学習状態・ログ・重みを確認します。",
  emptyImages: "画像がありません。「画像」でフォルダーを取り込んでください。",
  emptyBatches: "画像がありません。「画像」で取り込み、または切り出しを行ってください。",
  emptyAssignments: "分類結果がありません。左の画像を選んでクラスを割り当ててください。",
  labelToTrain: "学習へ進む",
  batchFailed: "切り出しに失敗しました", working: "処理中…", selectBatch: "画像がまだありません。", allImages: "すべての画像",
  noRuns: "この作業領域には学習履歴がありません。"
});

(() => {
  let page = "dashboard", task = $("trainTask").value, navigating = false;
  const stages = {dashboard: "dashboard", images: "images", crops: "images",
    labeling: "review", classifyImages: "review", training: "training", dataset: "training", results: "results"};
  const hints = {dashboard: "hintProject", images: "hintImages", review: "hintReview",
    training: "hintTrain", results: "hintResults"};

  function render() {
    document.body.classList.toggle("annotating", page === "labeling");
    task = $("trainTask").value;
    const classify = task === "classify";
    $("trainTask").disabled = !scopeReady || !!currentWorkflow;
    $("cropInputOption").classList.toggle("hidden", !classify);
    $("classFolderOption").classList.toggle("hidden", !classify);
    $("detectionExport").classList.toggle("hidden", classify);
    $("classificationPrepare").classList.toggle("hidden", !classify);
    $("task").value = task === "pose" ? "pose" : "detect";
    $("task").disabled = !!currentWorkflow;
    $("workflowPath").title = project;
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
    $("classProjectImages").classList.toggle("hidden", !classify || !currentWorkflow);
    const hint = hints[stages[page]] || "hintProject";
    $("workflowHint").textContent = t(classify && ["images", "review"].includes(stages[page]) ? `${hint}Class` : hint);
    document.querySelectorAll("[data-page]").forEach(button => {
      button.disabled = !scopeReady && !["dashboard", "settings"].includes(button.dataset.page);
    });
    document.querySelectorAll(".workflow-steps button").forEach(button => {
      const active = button.dataset.page === stages[page];
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
  }

  async function navigate(target) {
    if (scopeBusy || navigating) return false;
    if (!["dashboard", "settings"].includes(target)) requireProject();
    if (target === "review") target = task === "classify" ? "classifyImages" : "labeling";
    // Pending auto-saves finish before leaving, so only changes auto-save skipped still ask.
    if (target !== "labeling" && window.labelEditor.flushAutoSave) await window.labelEditor.flushAutoSave();
    if (target !== "labeling" && window.labelEditor.hasUnsaved()) {
      if (target === "training") throw Error(t("saveBeforeTrain"));
      if (!window.labelEditor.canLeave()) return false;
      if (!window.labelEditor.reset(true)) return false;
    }
    navigating = true;
    try {
      page = target;
      document.querySelectorAll("main>section").forEach(section => section.classList.toggle("hidden", section.id !== page));
      render();
      if (target === "labeling" && !$("labelFolder").value) {
        if (!await window.labelEditor.openFolder(project.replace(/[\\\/]+$/, "") + "\\images")) return false;
      }
      if (page === "labeling") window.labelEditor.resize();
      if (page === "classifyImages") await window.classificationReview.refresh();
      if (page === "training" && $("trainSourceMode").value === "labeled") await scanLabels();
      if (page === "training" && task === "classify" && window.trainingForm) await window.trainingForm.loadClasses();
      if (page === "results") await refreshRuns();
      return true;
    } finally { navigating = false; }
  }

  window.workflowUI = {navigate, render, get task() { return task; }};
  updateTask();
  translate();
})();
