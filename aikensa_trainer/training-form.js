/* Guided training form. The original form handlers stay authoritative; this layer adds
   choice cards, readiness, split/preset helpers and a run summary around them. */
var trainingFormText = {
  en: {
    trainReadiness: "Training readiness", readyTaskLabel: "Task", readyDataLabel: "Training data",
    readyHardwareLabel: "Hardware", readyGoLabel: "Open labeling", readyGoClassify: "Review classes",
    refreshGpu: "Refresh GPU status",
    trainStepData: "Training data", trainStepDataHelp: "Choose where the labeled examples come from.",
    trainStepModel: "Model", trainStepModelHelp: "Smaller models train faster and use less VRAM. Larger models can be more accurate.",
    trainStepRun: "Training settings", modelStartWeights: "Starting weights",
    splitTitle: "Train / validation split", splitPresets: "Split presets",
    splitTotalOk: "Total {total}%",
    splitTotalBad: "Total {total}%. Splits must add up to 100%, with Train and Validation above 0%.",
    trainPreset: "Training length", presetQuick: "Quick check", presetStandard: "Standard", presetThorough: "Thorough",
    presetHelp: "Quick check: confirm the data and settings work. Standard: a typical first model. Thorough: longer training once the data is stable.",
    trainSummaryLabel: "Ready to start", trainSummaryBlocked: "Before you start",
    sourceLabeledHelp: "Use annotations saved in the Annotate step. The dataset is built automatically.",
    sourceReviewedHelp: "Use the images and classes from the Check classes step.",
    sourceFoldersHelp: "Each class comes from its own image folder.",
    sourcePreparedHelpDetect: "Use a YOLO dataset.yaml that already exists.",
    sourcePreparedHelpClassify: "Use a folder that already contains train and val subfolders.",
    sourcePreparedClassify: "Existing dataset folder",
    sizeN: "Nano", sizeS: "Small", sizeM: "Medium", sizeL: "Large", sizeX: "Extra large",
    sizeNHelp: "Fastest · least VRAM", sizeSHelp: "Fast · good first choice", sizeMHelp: "Balanced",
    sizeLHelp: "More accurate · more VRAM", sizeXHelp: "Most accurate · most VRAM",
    dataNotChecked: "Not checked yet", dataNotCheckedHint: "Use Find classes to count saved labels.",
    dataLabeled: "{images} labeled images", dataClasses: "Classes: {classes}",
    dataUnchecked: "{count} of them have model labels nobody has checked (◐ in the editor).",
    dataOverlap: "Images with two boxes on one object: {count} (⚠ in the editor). One is always counted as missed, and two different labels teach the model that the object is both. Fix them before training.",
    dataTwins: "Same class? {names}. Different spellings are trained as different classes.",
    dataPointsMixed: "The number of keypoints is not the same on every object ({counts}). Correct the labels before training.",
    dataPointCount: "{points}-point objects: {objects}",
    dataPointsOther: "The labels have {points} keypoints per object, but the training is set to {set}.",
    dataNoLabels: "No saved labels found", dataNoLabelsHint: "Label and save images first.",
    dataReviewedHint: "Collected automatically when training starts.",
    blockClasses: "The images are not ready for this training. See Training data under Training readiness.",
    dataFolders: "{count} class folders", dataFoldersMissing: "Choose a folder for every class.",
    dataPreparedMissing: "Choose a dataset",
    hwCpu: "CPU", hwCpuHint: "CPU training works but is much slower.", hwChecking: "Checking GPU…",
    hwGpuFree: "{free} MiB free of {total} MiB", hwGpuMissingHint: "Check the GPU, or select CPU explicitly.",
    blockCounting: "Counting the labels…",
    blockSplit: "Fix the split: it must total 100%.",
    blockNoLabels: "No saved labels in the selected folder. Label and save images first.",
    blockNeedDataset: "Choose a dataset to train from.",
    blockGpu: "GPU 0 is not available. Select CPU explicitly, or check the GPU.",
    summaryKeypoints: "keypoints {count}", summaryTile: "tiles {size} px",
    goTrain: "Go to training", use: "Use weights",
    useWeightsDone: "These weights are now the starting point for training, crop generation and label suggestions.",
    runStatus_starting: "Starting", runStatus_preparing: "Preparing data", runStatus_running: "Training",
    runStatus_completed: "Completed", runStatus_failed: "Failed", runStatus_imported: "Imported",
    runStatus_unreadable: "Unreadable", runStatus_stopped: "Stopped",
    metricPrecision: "Precision", metricRecall: "Recall", metricTop1: "Top-1 accuracy", metricTop5: "Top-5 accuracy",
    metricPose: "Pose", metricMask: "Mask"
  },
  ja: {
    trainReadiness: "学習の準備状況", readyTaskLabel: "タスク", readyDataLabel: "学習データ",
    readyHardwareLabel: "ハードウェア", readyGoLabel: "ラベル付けを開く", readyGoClassify: "分類を確認",
    refreshGpu: "GPU 状態を更新",
    trainStepData: "学習データ", trainStepDataHelp: "ラベル付きデータの取得元を選びます。",
    trainStepModel: "モデル", trainStepModelHelp: "小さいモデルほど高速で VRAM 使用量が少なく、大きいモデルほど高精度になる場合があります。",
    trainStepRun: "学習の設定", modelStartWeights: "開始時の重み",
    splitTitle: "学習・検証の分割", splitPresets: "分割のプリセット",
    splitTotalOk: "合計 {total}%",
    splitTotalBad: "合計 {total}%。合計を 100% にし、学習と検証は 0% より大きくしてください。",
    trainPreset: "学習の長さ", presetQuick: "動作確認", presetStandard: "標準", presetThorough: "じっくり",
    presetHelp: "動作確認：データと設定が動くかを確認します。標準：最初のモデルに適した長さです。じっくり：データが固まった後の長めの学習です。",
    trainSummaryLabel: "開始の準備ができました", trainSummaryBlocked: "開始する前に",
    sourceLabeledHelp: "「ラベル付け」で保存したラベルを使用します。データセットは自動で作成されます。",
    sourceReviewedHelp: "「クラスの確認」の画像とクラスを使用します。",
    sourceFoldersHelp: "クラスごとに画像フォルダーを指定します。",
    sourcePreparedHelpDetect: "既存の YOLO dataset.yaml を使用します。",
    sourcePreparedHelpClassify: "train と val のサブフォルダーを含む既存のフォルダーを使用します。",
    sourcePreparedClassify: "既存のデータセットフォルダー",
    sizeN: "Nano", sizeS: "Small", sizeM: "Medium", sizeL: "Large", sizeX: "Extra large",
    sizeNHelp: "最速・VRAM 最小", sizeSHelp: "高速・最初の選択に最適", sizeMHelp: "バランス型",
    sizeLHelp: "高精度・VRAM 多め", sizeXHelp: "最高精度・VRAM 最大",
    dataNotChecked: "未確認", dataNotCheckedHint: "「クラスを検出」で保存済みラベルを数えます。",
    dataLabeled: "ラベル付き画像 {images} 枚", dataClasses: "クラス：{classes}",
    dataUnchecked: "うち {count} 枚は、モデルが付けたラベルを誰も確認していません（エディターの ◐）。",
    dataOverlap: "1 つの対象に 2 つの矩形がある画像：{count} 枚（エディターの ⚠）。片方は常に見逃しとして数えられ、異なるラベルの場合は両方のクラスだと学習してしまいます。学習の前に修正してください。",
    dataTwins: "同じクラスですか？ {names}。表記が違うと、別々のクラスとして学習されます。",
    dataPointsMixed: "キーポイントの点数が対象ごとに違います（{counts}）。学習の前にラベルを修正してください。",
    dataPointCount: "{points} 点の対象：{objects} 個",
    dataPointsOther: "ラベルは 1 つの対象に {points} 点ですが、学習の設定は {set} 点です。",
    dataNoLabels: "保存済みラベルがありません", dataNoLabelsHint: "先に画像にラベルを付けて保存してください。",
    dataReviewedHint: "学習開始時に自動で集めます。",
    blockClasses: "画像の準備ができていません。「学習の準備状況」の学習データを確認してください。",
    dataFolders: "クラスフォルダー {count} 件", dataFoldersMissing: "すべてのクラスにフォルダーを指定してください。",
    dataPreparedMissing: "データセットを選択してください",
    hwCpu: "CPU", hwCpuHint: "CPU でも学習できますが、大幅に時間がかかります。", hwChecking: "GPU を確認中…",
    hwGpuFree: "空き {free} MiB / {total} MiB", hwGpuMissingHint: "GPU を確認するか、CPU を明示的に選択してください。",
    blockCounting: "ラベルを数えています…",
    blockSplit: "分割の合計を 100% にしてください。",
    blockNoLabels: "選択したフォルダーに保存済みラベルがありません。先にラベルを付けて保存してください。",
    blockNeedDataset: "学習するデータセットを選択してください。",
    blockGpu: "GPU 0 を使用できません。CPU を明示的に選択するか、GPU を確認してください。",
    summaryKeypoints: "点数 {count}", summaryTile: "タイル {size} px",
    goTrain: "学習へ進む", use: "重みを使用",
    useWeightsDone: "この重みを学習・切り出し・ラベル提案の開始点に設定しました。",
    runStatus_starting: "開始中", runStatus_preparing: "データ準備中", runStatus_running: "学習中",
    runStatus_completed: "完了", runStatus_failed: "失敗", runStatus_imported: "取り込み済み",
    runStatus_unreadable: "読み取り不可", runStatus_stopped: "停止済み",
    metricPrecision: "適合率", metricRecall: "再現率", metricTop1: "Top-1 正解率", metricTop5: "Top-5 正解率",
    metricPose: "姿勢", metricMask: "マスク"
  }
};

var trainingFormLogic = (() => {
  const fill = (template, values) => template.replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match);
  const round = value => Math.round(value * 100) / 100;

  function split(train, val, test) {
    const values = [train, val, test].map(Number);
    const total = round(values.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0));
    const valid = values.every(Number.isFinite) && values[0] > 0 && values[1] > 0 && values[2] >= 0 &&
      Math.abs(values[0] + values[1] + values[2] - 100) <= .001;
    return {train: values[0], val: values[1], test: values[2], total, valid};
  }

  const presets = [{key: "presetQuick", epochs: 10}, {key: "presetStandard", epochs: 50}, {key: "presetThorough", epochs: 150}];
  const preset = epochs => (presets.find(item => item.epochs === Number(epochs)) || {}).key || null;

  // Only active runs get a bar; Ultralytics writes a 1-based epoch to results.csv.
  function runProgress(run) {
    if (!run || !["starting", "preparing", "running"].includes(run.status)) return null;
    const total = Number(run.epochs), done = Number(run.metrics && run.metrics.epoch);
    if (!Number.isInteger(total) || total < 1) return null;
    return {done: Number.isFinite(done) && done > 0 ? Math.min(done, total) : 0, total};
  }

  function metricEntries(metrics, t) {
    if (!metrics) return [];
    const result = [];
    for (const [key, raw] of Object.entries(metrics)) {
      if (!key.startsWith("metrics/")) continue;
      let name = key.slice(8), head = "";
      const kind = name.match(/\((\w)\)$/);
      if (kind) {
        name = name.slice(0, -3);
        if (kind[1] === "P") head = t("metricPose") + " ";
        if (kind[1] === "M") head = t("metricMask") + " ";
      }
      const names = {precision: "metricPrecision", recall: "metricRecall", accuracy_top1: "metricTop1", accuracy_top5: "metricTop5"};
      const value = Number(raw);
      result.push([head + (names[name] ? t(names[name]) : name), Number.isFinite(value) ? value.toFixed(3) : String(raw)]);
    }
    return result;
  }

  function blockers(state) {
    const list = [];
    if (!state.scopeReady) return ["needProject"];
    if (state.mode !== "prepared" && !state.split.valid) list.push("blockSplit");
    if (state.mode === "labeled" && state.labels && state.labels.images === 0) list.push("blockNoLabels");
    if (state.mode === "reviewed" && state.classProblems) list.push("blockClasses");
    if (state.mode === "prepared" && !String(state.dataset || "").trim()) list.push("blockNeedDataset");
    if (state.device === "0" && state.gpu && !state.gpu.available) list.push("blockGpu");
    return list;
  }

  // What the training fields hold in a task without any training yet.
  const DEFAULTS = {modelVersion: "yolo26", modelSize: "n", epochs: "50", imgsz: "640", batch: "2", device: "0",
    trainPercent: "80", valPercent: "20", testPercent: "0", trainTile: "", trainOverlap: ".2", trainKeypoints: "1"};

  /** The newest training started here for this kind of task; imported runs are listed first but have no start time. */
  const newestRun = (runs, task) => (runs || []).find(run => run.created && !run.external_output && run.task === task) || null;

  /** Field values as they were for a run. Classification runs do not store their split. */
  function runSettings(run, task) {
    const result = {...DEFAULTS, trainKeypoints: task === "pose" ? "2" : "1"};
    if (!run) return result;
    for (const key of ["epochs", "imgsz", "batch", "device"]) if (run[key]) result[key] = String(run[key]);
    const named = /^(yolov8|yolo11|yolo26)([nsmlx])(-pose|-cls)?\.pt$/.exec(String(run.model || "").split(/[\\/]/).pop());
    if (named) { result.modelVersion = named[1]; result.modelSize = named[2]; }
    const labeled = run.labeled || {}, val = round(labeled.validation_fraction * 100), test = round(labeled.test_fraction * 100);
    if (split(100 - val - test, val, test).valid) {
      Object.assign(result, {valPercent: String(val), testPercent: String(test), trainPercent: String(round(100 - val - test))});
    }
    for (const [id, key] of [["trainTile", "tile_size"], ["trainOverlap", "overlap"], ["trainKeypoints", "keypoints"]]) {
      if (Number.isFinite(labeled[key])) result[id] = String(labeled[key]);
    }
    return result;
  }

  /** The class list after counting labels. An order that was typed stays, because it decides the class ids.
      before: the names of the previous count, or null to start again in alphabetical order. */
  function classList(typed, before, found) {
    const names = [...new Set(String(typed).split(",").map(name => name.trim()).filter(Boolean))];
    if (!before || !names.length || names.join() === before.join()) return found;
    return [...names.filter(name => found.includes(name) || !before.includes(name)), ...found.filter(name => !names.includes(name))];
  }

  /** [[points per object, objects], ...] of the counted labels; empty when the server does not count them. */
  const pointCounts = labels => Object.entries(labels && labels.keypoints || {}).map(([points, objects]) => [Number(points), objects])
    .sort((a, b) => b[1] - a[1]);

  /** "Parts / Clips" for the folder of a task, "Parts" for a project's own images. */
  function taskName(folder) {
    const parts = String(folder || "").split(/[\\/]/).filter(Boolean), last = parts.length - 1;
    return parts[last - 1] === "workflows" && last > 1 ? `${parts[last - 2]} / ${parts[last]}` : parts[last] || "";
  }

  /** The run and task that weights inside a project belong to: every run calls its files best.pt and last.pt. */
  function weightsOrigin(path) {
    const match = /^(.*)[\\/]\.aikensa[\\/]runs[\\/]([^\\/]+)[\\/]/.exec(String(path || ""));
    return match ? {run: match[2], place: taskName(match[1])} : null;
  }

  return {fill, split, presets, preset, runProgress, metricEntries, blockers, DEFAULTS, newestRun, runSettings, classList, pointCounts,
    taskName, weightsOrigin};
})();

if (typeof document !== "undefined" && typeof text !== "undefined") (() => {
  Object.assign(text.en, trainingFormText.en);
  Object.assign(text.ja, trainingFormText.ja);
  const logic = trainingFormLogic, fill = logic.fill;
  const sourceHelp = {labeled: "sourceLabeledHelp", reviewed: "sourceReviewedHelp", folders: "sourceFoldersHelp"};
  let scannedFolder = null, rendering = false, counting = 0, classSummary = null;
  let classScan = null;  // {folder, classes}: the names the last count wrote or merged into the class list.
  const settings = new Map();  // Training fields of the tasks visited in this session, by folder.
  const keys = {};

  const basename = value => String(value || "").split(/[\\/]/).filter(Boolean).pop() || "";
  const task = () => $("trainTask").value;
  const mode = () => $("trainSourceMode").value;
  const retrain = () => window.retrainForm && window.retrainForm.active() ? window.retrainForm : null;
  // Labels of the chosen folder, once they have been counted.
  const scanned = () => mode() === "labeled" && labelScanResult && scannedFolder === $("trainSource").value ? labelScanResult : null;

  // Radio cards mirror a hidden select, so existing code that sets select.value keeps working.
  function choices(container, select, describe, pick) {
    const options = Array.from(select.options).filter(option => !option.disabled);
    const key = lang + task() + options.map(option => option.value).join();
    if (keys[container.id] !== key) {
      keys[container.id] = key;
      container.replaceChildren();
      for (const option of options) {
        const card = document.createElement("label"), input = document.createElement("input");
        const title = document.createElement("span"), detail = document.createElement("span");
        const copy = describe(option);
        card.className = "choice-card";
        input.type = "radio"; input.name = container.id; input.value = option.value;
        input.onchange = () => { if (input.checked) pick(option.value); };
        title.className = "choice-title"; title.textContent = copy[0];
        detail.className = "choice-detail"; detail.textContent = copy[1];
        card.append(input, title, detail);
        container.append(card);
      }
    }
    container.querySelectorAll("input").forEach(input => {
      input.checked = input.value === select.value;
      input.closest(".choice-card").classList.toggle("selected", input.checked);
      input.disabled = scopeBusy;
    });
  }

  function describeSource(option) {
    const classify = task() === "classify";
    if (option.value === "prepared") {
      return [classify ? t("sourcePreparedClassify") : t("sourcePrepared"),
        t(classify ? "sourcePreparedHelpClassify" : "sourcePreparedHelpDetect")];
    }
    return [option.textContent, t(sourceHelp[option.value] || "")];
  }

  function describeSize(option) {
    const size = option.value.toUpperCase();
    return [`${option.value} · ${t("size" + size)}`, t(`size${size}Help`)];
  }

  function setState(id, state) {
    const item = $(id);
    item.classList.remove("ok", "warn", "bad", "idle");
    item.classList.add(state);
  }

  // The number of keypoints is read from the labels, so only labels or a model that do not fit need a note.
  const pointCounts = () => task() === "pose" ? logic.pointCounts(labelScanResult) : [];
  function mixedPoints() {
    const counts = pointCounts();
    return counts.length < 2 ? ""
      : fill(t("dataPointsMixed"), {counts: counts.map(([points, objects]) => fill(t("dataPointCount"), {points, objects})).join(" / ")});
  }
  function pointsNote() {
    const counts = pointCounts();
    if (counts.length > 1) return mixedPoints();
    return counts.length && counts[0][0] !== Number($("trainKeypoints").value)
      ? fill(t("dataPointsOther"), {points: counts[0][0], set: $("trainKeypoints").value}) : "";
  }

  // Retraining has its own question about every label the old model does not know.
  function twinsNote() {
    if (retrain() || typeof retrainLogic === "undefined") return "";
    const examples = labelScanResult.examples || {};
    const named = (name, first) => `${name} (${labelScanResult.labels[name]}${!first && examples[name] ? `: ${examples[name].join(", ")}` : ""})`;
    const groups = retrainLogic.twins(labelScanResult.labels || {}).map(names => names.map((name, at) => named(name, !at)).join(" / "));
    return groups.length ? fill(t("dataTwins"), {names: groups.join(" · ")}) : "";
  }

  function dataState() {
    const current = mode(), classify = task() === "classify";
    if (current === "labeled") {
      if (labelScanResult && scannedFolder !== null && scannedFolder === $("trainSource").value) {
        if (!labelScanResult.images) return {state: "bad", value: t("dataNoLabels"), hint: t("dataNoLabelsHint"), action: true, labels: labelScanResult};
        const points = pointsNote(), twins = twinsNote();
        return {state: labelScanResult.overlapping || points || twins ? "warn" : "ok", value: fill(t("dataLabeled"), {images: labelScanResult.images}),
          hint: [labelScanResult.overlapping ? fill(t("dataOverlap"), {count: labelScanResult.overlapping}) : "", points, twins,
            fill(t("dataClasses"), {classes: labelScanResult.classes.join(", ") || "—"}),
            labelScanResult.unchecked ? fill(t("dataUnchecked"), {count: labelScanResult.unchecked}) : ""].filter(Boolean).join(" · "),
          short: fill(t("dataLabeled"), {images: labelScanResult.images}), labels: labelScanResult};
      }
      return {state: "idle", value: t("dataNotChecked"), hint: t("dataNotCheckedHint")};
    }
    if (current === "reviewed") {
      if (!classSummary || classSummary.project !== project) return {state: "idle", value: t("sourceReviewed"), hint: t("dataReviewedHint"), action: true};
      const splits = Number($("testPercent").value) > 0 ? 3 : 2, ready = classReviewLogic.readiness(classSummary, splits);
      const say = entry => fill(t(entry.key), entry.values);
      const counts = classSummary.classes.map(entry => `${entry.label} ${entry.images}`).join(" · ") || "0";
      const left = classSummary.unassigned ? [fill(t("classLeftOut"), {count: classSummary.unassigned})] : [];
      return {state: ready.problems.length ? "bad" : ready.warnings.length ? "warn" : "ok", value: counts, short: counts, action: true,
        hint: [...ready.problems.map(say), ...ready.warnings.map(say), ...left].join(" "), classProblems: ready.problems.length > 0,
        problemText: ready.problems.map(say).join(" ")};
    }
    if (current === "folders") {
      const rows = Array.from($("classFolderRows").children);
      const ready = rows.length && rows.every(row => row.querySelector(".class-folder-name").value.trim() && row.querySelector(".class-folder-path").value.trim());
      return ready ? {state: "ok", value: fill(t("dataFolders"), {count: rows.length})}
        : {state: "warn", value: fill(t("dataFolders"), {count: rows.length}), hint: t("dataFoldersMissing")};
    }
    const path = $("trainDataset").value.trim();
    return path ? {state: "ok", value: basename(path), hint: path} : {state: "warn", value: t("dataPreparedMissing"), hint: t(classify ? "sourcePreparedHelpClassify" : "sourcePreparedHelpDetect")};
  }

  function hardwareState() {
    if ($("device").value === "cpu") return {state: "warn", value: t("hwCpu"), hint: t("hwCpuHint"), short: "CPU"};
    if (!gpu) return {state: "idle", value: t("hwChecking"), hint: "", short: "GPU 0"};
    if (!gpu.available) return {state: "bad", value: t("gpuUnavailable"), hint: `${gpu.message || ""} ${t("hwGpuMissingHint")}`.trim(), short: "GPU 0"};
    return {state: "ok", value: gpu.name, hint: fill(t("hwGpuFree"), {free: gpu.free_mib, total: gpu.total_mib}), short: "GPU 0"};
  }

  function modelName() {
    const path = retrain() ? retrain().model() : $("trainModel").value, from = logic.weightsOrigin(path);
    const notes = [from && (window.runGroups && window.runGroups.label(from.run) || from.place), retrain() && t("retrainShort")].filter(Boolean);
    return basename(path) + (notes.length ? ` (${notes.join(", ")})` : "");
  }

  function summary() {
    const data = dataState(), hardware = hardwareState(), labeled = mode() === "labeled", pose = labeled && task() === "pose";
    return [t(task()), data.short || data.value, modelName(),
      `${$("epochs").value} ${t("epochs")}`, `${t("imageSize")} ${$("imgsz").value}`, `${t("batch")} ${$("batch").value}`,
      pose ? fill(t("summaryKeypoints"), {count: $("trainKeypoints").value}) : "",
      pose ? fill(t("boxMarginShort"), {value: $("trainBoxPadding").value}) : "",
      labeled && $("trainTile").value ? fill(t("summaryTile"), {size: $("trainTile").value}) : "",
      hardware.short,
      window.runGroups && window.runGroups.trainTarget ? fill(t("summaryExperiment"), {name: window.runGroups.trainTarget()}) : ""].filter(Boolean).join(" · ");
  }

  function render() {
    if (rendering) return;
    rendering = true;
    try {
      const classify = task() === "classify", current = mode();
      choices($("trainSourceChoices"), $("trainSourceMode"), describeSource, value => {
        $("trainSourceMode").value = value;
        updateSourceMode();
        if (value === "labeled" && $("trainSource").value) perform(scanLabels);
      });
      choices($("modelSizeChoices"), $("modelSize"), describeSize, value => { $("modelSize").value = value; updateModel(); });
      $("preparedHelp").textContent = t(classify ? "sourcePreparedHelpClassify" : "sourcePreparedHelpDetect");

      // Readiness.
      setState("readyTask", scopeReady ? "ok" : "warn");
      $("readyTaskValue").textContent = scopeReady ? `${t(task())} · ${currentWorkflow ? currentWorkflow.name : t("legacyWorkflow")}` : t("needProject");
      const data = dataState();
      setState("readyData", data.state);
      $("readyDataValue").textContent = data.value;
      $("readyDataHint").textContent = data.hint || "";
      $("readyDataHint").title = data.hint || "";
      $("readyDataAction").textContent = t(classify ? "readyGoClassify" : "readyGoLabel");
      $("readyDataAction").classList.toggle("hidden", !data.action);
      const hardware = hardwareState();
      setState("readyHardware", hardware.state);
      $("readyHardwareValue").textContent = hardware.value;
      $("readyHardwareHint").textContent = hardware.hint;
      $("trainGpuStatus").textContent = hardware.hint ? `${hardware.value} · ${hardware.hint}` : hardware.value;
      $("trainGpuStatus").className = `small device-status ${hardware.state}`;
      $("trainGpuRefresh").title = t("refreshGpu");

      // Split.
      const split = logic.split($("trainPercent").value, $("valPercent").value, $("testPercent").value);
      const width = value => `${Math.max(0, Number.isFinite(value) ? value : 0) / Math.max(split.total, 100) * 100}%`;
      $("splitBarTrain").style.width = width(split.train);
      $("splitBarVal").style.width = width(split.val);
      $("splitBarTest").style.width = width(split.test);
      $("splitTotal").textContent = fill(t(split.valid ? "splitTotalOk" : "splitTotalBad"), {total: split.total});
      $("splitTotal").classList.toggle("warning", !split.valid);
      $("splitTotal").classList.toggle("success", split.valid);
      document.querySelectorAll("#training [data-split]").forEach(chip => {
        const [a, b, c] = chip.dataset.split.split(",").map(Number);
        chip.setAttribute("aria-pressed", String(a === split.train && b === split.val && c === split.test));
      });
      const activePreset = logic.preset($("epochs").value);
      document.querySelectorAll("#training [data-epochs]").forEach(chip => chip.setAttribute("aria-pressed", String(chip.dataset.i === activePreset)));

      // Summary and blockers.
      if (window.retrainForm) window.retrainForm.render();
      const blocked = [...logic.blockers({scopeReady, mode: current, split, labels: data.labels, classProblems: data.classProblems, dataset: $("trainDataset").value,
        device: $("device").value, gpu}), ...(scopeReady && retrain() ? retrain().blockers() : []),
        ...(counting && current === "labeled" ? ["blockCounting"] : [])]
        .map(key => key === "blockClasses" && data.problemText || t(key));
      $("trainSummary").textContent = summary();
      $("trainBlocker").textContent = blocked.join(" ");
      $("trainBlocker").classList.toggle("hidden", !blocked.length);
      document.querySelector(".train-actionbar small").textContent = t(blocked.length ? "trainSummaryBlocked" : "trainSummaryLabel");
      $("startTraining").disabled = scopeBusy || blocked.length > 0;
    } finally { rendering = false; }
  }

  // Wrap shared helpers so every path that changes training state also refreshes this view.
  const originalRisk = updateRisk, originalSource = updateSourceMode, originalScan = scanLabels, originalPerform = perform;
  window.updateRisk = () => { originalRisk(); render(); };
  window.updateSourceMode = () => { originalSource(); render(); };
  window.scanLabels = async () => {
    const folder = $("trainSource").value;
    counting++; render();  // Until the count is there, the list may lack a class that was labeled since.
    try { await originalScan(); } finally { counting--; render(); }
    if ($("trainSource").value === folder) scannedFolder = folder;
    const counts = pointCounts();
    if (counts.length === 1 && !$("trainKeypoints").disabled) $("trainKeypoints").value = counts[0][0];  // Retraining takes it from the model.
    render();
  };
  // The button starts again in alphabetical order; opening the page keeps an order that was typed.
  $("scanLabels").onclick = () => { classScan = null; return perform(scanLabels); };
  window.perform = async action => { try { return await originalPerform(action); } finally { render(); } };

  // Radios fire input before change; re-rendering then would undo the click before it is applied.
  const refresh = event => { if (!event.target.closest(".choice-cards")) render(); };
  $("trainForm").addEventListener("input", refresh);
  $("trainForm").addEventListener("change", refresh);
  $("trainSource").addEventListener("input", () => { scannedFolder = null; });
  document.querySelectorAll("#training [data-split]").forEach(chip => chip.onclick = () => {
    const [train, val, test] = chip.dataset.split.split(",");
    $("trainPercent").value = train; $("valPercent").value = val; $("testPercent").value = test;
    render();
  });
  document.querySelectorAll("#training [data-epochs]").forEach(chip => chip.onclick = () => {
    $("epochs").value = chip.dataset.epochs;
    render();
  });
  $("trainGpuRefresh").onclick = () => perform(refreshGpu);

  window.trainingForm = {
    render, summary, scanned, mixedPoints,
    /** The class list to show after the labels of a folder have been counted. */
    scannedClasses(folder, found) {
      const list = logic.classList($("trainClasses").value, classScan && classScan.folder === folder ? classScan.classes : null, found);
      classScan = {folder, classes: found};
      return list.join(", ");
    },
    // Each task has its own training settings. leaveTask runs before the task changes, openTask after it.
    leaveTask() {
      if (!scopeReady) return;
      const values = Object.fromEntries(Object.keys(logic.DEFAULTS).map(id => [id, $(id).value]));
      settings.set(project, {values, classes: $("trainClasses").value, classScan, retrain: retrain() && retrain().state()});
    },
    /** What was typed in this session, else the settings of the task's newest training, else the defaults. */
    openTask(runs) {
      const last = logic.newestRun(runs, task()), mine = settings.get(project), folder = $("trainSource").value;
      for (const [id, value] of Object.entries(mine ? mine.values : logic.runSettings(last, task()))) $(id).value = value;
      // The labels are counted again when Train opens; the order of the last training is kept then.
      const labeled = last && !last.retrain && last.labeled || {};
      const order = String(labeled.source).toLocaleLowerCase() === folder.toLocaleLowerCase() ? labeled.classes : null;
      $("trainClasses").value = mine ? mine.classes : (order || []).join(", ");
      classScan = mine ? mine.classScan : order && {folder, classes: [...order].sort()};
      if (!window.retrainForm) return;
      window.retrainForm.clear();
      const again = mine ? mine.retrain : last && last.retrain && last;
      if (again) window.retrainForm.again(again);
    },
    forgetProject(contains) { for (const path of [...settings.keys()]) if (contains(path)) settings.delete(path); },
    // Image counts per class for the Assigned images source; refreshed whenever the Train page opens.
    async loadClasses() {
      const requested = project;
      if (window.classificationReview.saved) await window.classificationReview.saved();
      const result = await api("/classification/summary", {project: requested});
      if (project === requested) { classSummary = {...result, project: requested}; render(); }
    },
    statusLabel: status => status ? (text[lang]["runStatus_" + status] || status) : "—",
    runProgress: logic.runProgress,
    metricEntries: metrics => logic.metricEntries(metrics, t)
  };
  translate();
  render();
})();

if (typeof module === "object" && module.exports) module.exports = trainingFormLogic;
