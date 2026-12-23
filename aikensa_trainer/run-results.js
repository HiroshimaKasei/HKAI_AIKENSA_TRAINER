/* Results page: per-run metrics, training curves and plots, and trying a trained model on images.
   Inference runs in a worker; predictions are kept down to a low confidence floor so the
   threshold slider and ground-truth comparison update in the browser without rerunning the model. */
var runResultsText = {
  en: {
    runDetails: "View results", runDetailTitle: "Run {id}", backToRuns: "All runs",
    runDetailMeta: "{task} · {model} · {epochs} epochs · {device}",
    metricPrecision: "Precision", metricRecall: "Recall", metricMap50: "Box mAP50", metricMap5095: "Box mAP50-95",
    metricPoseMap50: "Pose mAP50", metricPoseMap5095: "Pose mAP50-95",
    metricTop1: "Top-1 accuracy", metricTop5: "Top-5 accuracy",
    metricFinal: "Final epoch", metricBest: "Best {value} at epoch {epoch}",
    metricsMissing: "No validation metrics recorded for this run yet.",
    metricsHelp: "Values of the last epoch: this is the model you export (last.pt). best.pt is the epoch with the best overall score.",
    datasetCounts: "Dataset images: {counts}",
    chartTitle: "Training curves", chartEmpty: "No per-epoch results yet.", chartEpoch: "Epoch",
    plotsTitle: "Training plots (best.pt)", plotEnlarge: "Enlarge", plotsEmpty: "No plots were saved for this run.", plotLoading: "Loading plot…",
    tryTitle: "Try the model",
    tryHelp: "Runs the model you export (last.pt; best.pt while training) on dataset images or on new images. Predictions down to 5% confidence are kept, so the slider updates instantly without running the model again. Images and labels are not changed.",
    trySource: "Images", trySource_val: "Validation ({count})", trySource_test: "Test ({count})",
    trySource_train: "Training ({count})", trySource_folder: "Other images…",
    tryPath: "Image or folder", tryBrowseImage: "Browse image…", tryBrowseFolder: "Browse folder…",
    tryDevice: "Device", tryLimit: "Max images", tryRun: "Run inference", tryPrevious: "Previous results",
    tryPreviousNone: "None yet", tryStarting: "Loading the model…", tryRunning: "Running the model… {processed} / {total}",
    tryDone: "Finished {total} images.", tryFailed: "Inference failed: {error}", tryNoWeights: "This run has no trained weights yet.",
    tryNeedPath: "Choose an image or folder first.", tryLimitNote: "Showing the first {total} of {available} images.",
    tryConfidence: "Confidence ≥ {value}", tryShowTruth: "Show ground truth",
    tryFilter: "Show", tryFilterAll: "All images", tryFilterHits: "With predictions", tryFilterEmpty: "No predictions",
    tryFilterMismatch: "Differs from ground truth", tryFilterErrors: "Unreadable",
    trySummaryDetect: "{images} images · {hits} with detections · {count} detections",
    trySummaryTruth: "Against ground truth (IoU ≥ 0.5): precision {precision} · recall {recall} · {tp} correct, {fp} extra, {fn} missed",
    trySummaryClassify: "{images} images · accuracy {accuracy} ({correct} / {total})",
    trySummaryClassifyNoTruth: "{images} images", tryUncertain: "{count} below the confidence threshold",
    tryImageDetect: "{count} detections · {ms} ms", tryImageClassify: "{label} {conf} · {ms} ms",
    tryTruthLabel: "Ground truth: {label}", tryCorrect: "Correct", tryWrong: "Wrong",
    tryImageError: "Could not read this image: {error}", tryPrev: "Previous", tryNext: "Next",
    tryPerClass: "Found per class:", tryClassShare: "{label} {right} of {total}", tryFound: "Found", tryPointError: "keypoints up to {px} px off",
    tryPointsSwapped: "the two keypoints are swapped ({px} px)",
    tryLargeImages: "These images are much larger than the ones this model was trained on ({width} × {height} px). If it was trained on tiles or end crops, test images that were cut the same way.",
    tryKeys: "Use ← and → (or ↑ and ↓ in the list) to move between images.", tryEmptyList: "No images match this filter.",
    tryZoomIn: "Zoom in", tryZoomOut: "Zoom out", tryZoomFit: "Fit",
    tryZoomHelp: "Scroll or use + / − to zoom, drag to move, double-click to zoom in or back to fit, 0 to fit.",
    tryLegendPred: "Prediction", tryLegendTruth: "Ground truth", tryExtraMissed: "{fp} extra · {fn} missed",
    runFinishedToast: "Training finished: {run}{metric}", runFailedToast: "Training failed: {run}\n{error}",
    deviceGpu: "GPU 0", deviceCpu: "CPU",
    exportModel: "Export model", exportModelHelp: "Save last.pt in your download folder, named after the project, task and sub-project",
    exportDone: "Saved {name}\nin {folder}", exportExisted: "{name} is already in\n{folder}",
    exportBest: "This run has no usable last.pt, so its best.pt was saved.", exportShow: "Show in folder",
    exportFiles: "All files…", exportFilesHelp: "Save last.pt, best.pt, curves, plots and settings of this run in a folder you choose",
    exportFilesDone: "Saved {count} files\nin {path}",
    liveStatus: "Live · {status}{progress} · updates every {seconds} s · last update {time}",
    liveProgress: " · epoch {epoch} of {epochs}", liveRefreshNow: "Refresh now",
    liveFinished: "Training finished · final results shown"
  },
  ja: {
    runDetails: "結果を見る", runDetailTitle: "学習 {id}", backToRuns: "学習の一覧",
    runDetailMeta: "{task} · {model} · {epochs} エポック · {device}",
    metricPrecision: "適合率", metricRecall: "再現率", metricMap50: "Box mAP50", metricMap5095: "Box mAP50-95",
    metricPoseMap50: "Pose mAP50", metricPoseMap5095: "Pose mAP50-95",
    metricTop1: "Top-1 正解率", metricTop5: "Top-5 正解率",
    metricFinal: "最終エポック", metricBest: "最高 {value}（エポック {epoch}）",
    metricsMissing: "この実行の検証指標はまだ記録されていません。",
    metricsHelp: "最終エポックの値です。書き出すモデル (last.pt) がこれにあたります。best.pt は総合スコアが最も高いエポックです。",
    datasetCounts: "データセットの画像: {counts}",
    chartTitle: "学習曲線", chartEmpty: "エポックごとの結果はまだありません。", chartEpoch: "エポック",
    plotsTitle: "学習結果の図 (best.pt)", plotEnlarge: "拡大表示", plotsEmpty: "この実行で保存された図はありません。", plotLoading: "図を読み込み中…",
    tryTitle: "モデルを試す",
    tryHelp: "書き出すモデル (last.pt、学習中は best.pt) で、データセットの画像や新しい画像を推論します。信頼度 5% までの予測を保持するため、スライダーを動かしても再推論せずにすぐ反映されます。画像とラベルは変更しません。",
    trySource: "画像", trySource_val: "検証用 ({count})", trySource_test: "テスト用 ({count})",
    trySource_train: "学習用 ({count})", trySource_folder: "他の画像…",
    tryPath: "画像またはフォルダー", tryBrowseImage: "画像を参照…", tryBrowseFolder: "フォルダーを参照…",
    tryDevice: "デバイス", tryLimit: "最大枚数", tryRun: "推論を実行", tryPrevious: "以前の結果",
    tryPreviousNone: "まだありません", tryStarting: "モデルを読み込み中…", tryRunning: "推論中… {processed} / {total}",
    tryDone: "{total} 枚の推論が完了しました。", tryFailed: "推論に失敗しました: {error}", tryNoWeights: "この実行にはまだ学習済みの重みがありません。",
    tryNeedPath: "先に画像またはフォルダーを選択してください。", tryLimitNote: "{available} 枚のうち先頭 {total} 枚を表示しています。",
    tryConfidence: "信頼度 ≥ {value}", tryShowTruth: "正解を表示",
    tryFilter: "表示", tryFilterAll: "すべての画像", tryFilterHits: "予測あり", tryFilterEmpty: "予測なし",
    tryFilterMismatch: "正解と異なる", tryFilterErrors: "読み込めない画像",
    trySummaryDetect: "{images} 枚 · 検出あり {hits} 枚 · 検出 {count} 件",
    trySummaryTruth: "正解との比較 (IoU ≥ 0.5): 適合率 {precision} · 再現率 {recall} · 正解 {tp} 件、過検出 {fp} 件、見逃し {fn} 件",
    trySummaryClassify: "{images} 枚 · 正解率 {accuracy} ({correct} / {total})",
    trySummaryClassifyNoTruth: "{images} 枚", tryUncertain: "信頼度がしきい値未満: {count} 枚",
    tryImageDetect: "検出 {count} 件 · {ms} ms", tryImageClassify: "{label} {conf} · {ms} ms",
    tryTruthLabel: "正解: {label}", tryCorrect: "正解", tryWrong: "不正解",
    tryImageError: "この画像を読み込めません: {error}", tryPrev: "前へ", tryNext: "次へ",
    tryPerClass: "クラスごとの検出数：", tryClassShare: "{label} {total} 件中 {right} 件", tryFound: "検出", tryPointError: "キーポイントのずれ 最大 {px} px",
    tryPointsSwapped: "2 つのキーポイントが入れ替わっています ({px} px)",
    tryLargeImages: "学習に使った画像 ({width} × {height} px) よりかなり大きい画像です。タイルや端の切り出しで学習したモデルは、同じ方法で切り出した画像で試してください。",
    tryKeys: "← → キー（一覧では ↑ ↓ キー）で画像を移動できます。", tryEmptyList: "条件に合う画像はありません。",
    tryZoomIn: "拡大", tryZoomOut: "縮小", tryZoomFit: "全体表示",
    tryZoomHelp: "ホイールまたは + / − で拡大・縮小、ドラッグで移動、ダブルクリックで拡大／全体表示、0 で全体表示。",
    tryLegendPred: "予測", tryLegendTruth: "正解", tryExtraMissed: "過検出 {fp} 件 · 見逃し {fn} 件",
    runFinishedToast: "学習が完了しました: {run}{metric}", runFailedToast: "学習に失敗しました: {run}\n{error}",
    deviceGpu: "GPU 0", deviceCpu: "CPU",
    exportModel: "モデルを書き出す", exportModelHelp: "last.pt を、プロジェクト・タスク・サブプロジェクトの名前を付けてダウンロードフォルダーに保存します",
    exportDone: "{name} を保存しました\n{folder}", exportExisted: "{name} はすでに保存されています\n{folder}",
    exportBest: "この学習には使用できる last.pt がないため、best.pt を保存しました。", exportShow: "フォルダーで表示",
    exportFiles: "すべてのファイル…", exportFilesHelp: "last.pt、best.pt、学習曲線、図、設定を、選んだフォルダーに保存します",
    exportFilesDone: "{count} 個のファイルを保存しました\n{path}",
    liveStatus: "ライブ · {status}{progress} · {seconds} 秒ごとに更新 · 最終更新 {time}",
    liveProgress: " · エポック {epoch} / {epochs}", liveRefreshNow: "今すぐ更新",
    liveFinished: "学習が完了しました · 最終結果を表示しています"
  }
};

var runResultsLogic = (() => {
  const METRICS = {
    detect: [["metrics/precision(B)", "metricPrecision"], ["metrics/recall(B)", "metricRecall"],
      ["metrics/mAP50(B)", "metricMap50"], ["metrics/mAP50-95(B)", "metricMap5095"]],
    pose: [["metrics/mAP50(P)", "metricPoseMap50"], ["metrics/mAP50-95(P)", "metricPoseMap5095"],
      ["metrics/mAP50(B)", "metricMap50"], ["metrics/mAP50-95(B)", "metricMap5095"]],
    classify: [["metrics/accuracy_top1", "metricTop1"], ["metrics/accuracy_top5", "metricTop5"]]
  };
  const HEADLINE = {detect: "metrics/mAP50-95(B)", pose: "metrics/mAP50-95(P)", classify: "metrics/accuracy_top1"};
  const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match);
  const finite = value => typeof value === "number" && Number.isFinite(value);

  function column(history, name) {
    const index = history && history.columns ? history.columns.indexOf(name) : -1;
    return index < 0 ? null : history.rows.map(row => row[index]);
  }

  // Final and best value for each task metric; falls back to the run's last-row metrics.
  function headline(task, history, metrics) {
    const epochs = column(history, "epoch");
    return (METRICS[task] || []).map(([name, label]) => {
      const values = column(history, name);
      const recorded = values ? values.filter(finite) : [];
      let value = recorded.length ? recorded[recorded.length - 1] : Number(metrics && metrics[name]);
      if (!finite(value)) return null;
      let best = null, bestEpoch = null;
      (values || []).forEach((entry, index) => {
        if (finite(entry) && (best === null || entry > best)) { best = entry; bestEpoch = epochs && finite(epochs[index]) ? epochs[index] : index + 1; }
      });
      return {name, label, value, best, bestEpoch};
    }).filter(Boolean);
  }

  // Columns worth plotting: metrics first, then losses; learning rates and timings are left out.
  function chartColumns(history) {
    const columns = (history && history.columns || []).filter(name => name && name !== "epoch" && !/^lr\/|^time$/.test(name));
    const usable = columns.filter(name => (column(history, name) || []).some(finite));
    return [...usable.filter(name => name.startsWith("metrics/")), ...usable.filter(name => !name.startsWith("metrics/"))];
  }

  function series(history, name) {
    const values = column(history, name) || [], epochs = column(history, "epoch");
    return values.map((y, index) => ({x: epochs && finite(epochs[index]) ? epochs[index] : index + 1, y})).filter(point => finite(point.y));
  }

  const visibleBoxes = (item, threshold) => (item.boxes || []).filter(box => box.conf >= threshold);

  function iou(a, b) {
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (w <= 0 || h <= 0) return 0;
    const inter = w * h, union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter;
    return union > 0 ? inter / union : 0;
  }

  // Greedy same-class matching in descending confidence, as in a standard detection evaluation.
  function match(predicted, truth, minimum = 0.5) {
    const used = new Set(), matched = new Set(), pairs = [];
    [...predicted.keys()].sort((a, b) => predicted[b].conf - predicted[a].conf).forEach(index => {
      let best = -1, bestIou = minimum;
      truth.forEach((target, t) => {
        if (used.has(t) || target.cls !== predicted[index].cls) return;
        const overlap = iou(predicted[index].box, target.box);
        if (overlap >= bestIou) { best = t; bestIou = overlap; }
      });
      if (best >= 0) { used.add(best); matched.add(index); pairs.push([index, best]); }
    });
    return {tp: matched.size, fp: predicted.length - matched.size, fn: truth.length - used.size, matched, used, pairs};
  }

  /** Largest distance in pixels between predicted and labeled keypoints of the matched objects, or null.
      swapped: two points are found, but each at the other one's place. */
  function pointError(predicted, truth, pairs) {
    let worst = null, swapped = false;
    const largest = (a, b) => Math.max(0, ...b.map((point, i) => a[i] && point[2] !== 0 ? Math.hypot(a[i][0] - point[0], a[i][1] - point[1]) : 0));
    for (const [p, q] of pairs) {
      const found = predicted[p].keypoints, wanted = truth[q].keypoints;
      if (!found || !wanted || !found.length || !wanted.length) continue;
      const straight = largest(found, wanted), crossed = wanted.length === 2 ? largest([...found].reverse(), wanted) : Infinity;
      if (straight > 4 && crossed < straight / 3) swapped = true;
      worst = Math.max(worst ?? 0, straight);
    }
    return worst === null ? null : {worst, swapped};
  }

  /** Per class: how many labeled objects (or images) were found. The classes with the most misses come first. */
  function perClass(items, task, threshold, classes) {
    const counts = new Map();
    const count = (label, right) => {
      const entry = counts.get(label) || {label, right: 0, total: 0};
      entry.total++; if (right) entry.right++;
      counts.set(label, entry);
    };
    for (const item of items) {
      if (item.error || !hasTruth(item)) continue;
      if (task === "classify") { count(item.truth.label, topLabel(item, classes) === item.truth.label); continue; }
      const {used} = match(visibleBoxes(item, threshold), item.truth.boxes);
      item.truth.boxes.forEach((box, index) => count(classes[box.cls] ?? String(box.cls), used.has(index)));
    }
    return [...counts.values()].sort((a, b) => a.right / a.total - b.right / b.total || a.label.localeCompare(b.label));
  }

  const hasTruth = item => !!item.truth && (Array.isArray(item.truth.boxes) || typeof item.truth.label === "string");
  const topLabel = (item, classes) => item.top && item.top.length ? classes[item.top[0].cls] ?? String(item.top[0].cls) : null;

  // Per-image state for the list: prediction count or top label, and whether it disagrees with ground truth.
  function itemStatus(item, task, threshold, classes) {
    if (item.error) return {error: true, count: 0, mismatch: null};
    if (task === "classify") {
      const label = topLabel(item, classes), conf = item.top && item.top.length ? item.top[0].conf : 0;
      return {label, conf, count: label ? 1 : 0, uncertain: conf < threshold,
        mismatch: hasTruth(item) ? label !== item.truth.label : null};
    }
    const boxes = visibleBoxes(item, threshold);
    if (!hasTruth(item)) return {count: boxes.length, mismatch: null};
    const result = match(boxes, item.truth.boxes);
    return {count: boxes.length, mismatch: result.fp > 0 || result.fn > 0, points: task === "pose" ? pointError(boxes, item.truth.boxes, result.pairs) : null, ...result};
  }

  function summarize(items, task, threshold, classes) {
    const done = items.filter(item => !item.error);
    const summary = {images: items.length, errors: items.length - done.length};
    if (task === "classify") {
      const judged = done.filter(hasTruth);
      summary.total = judged.length;
      summary.correct = judged.filter(item => topLabel(item, classes) === item.truth.label).length;
      summary.accuracy = judged.length ? summary.correct / judged.length : null;
      summary.uncertain = done.filter(item => !item.top || !item.top.length || item.top[0].conf < threshold).length;
      return summary;
    }
    let hits = 0, count = 0, tp = 0, fp = 0, fn = 0, judged = 0;
    for (const item of done) {
      const status = itemStatus(item, task, threshold, classes);
      count += status.count; if (status.count) hits++;
      if (status.mismatch !== null) { judged++; tp += status.tp; fp += status.fp; fn += status.fn; }
    }
    Object.assign(summary, {hits, count, judged, tp, fp, fn,
      precision: tp + fp ? tp / (tp + fp) : null, recall: tp + fn ? tp / (tp + fn) : null});
    return summary;
  }

  function filterItems(items, filter, task, threshold, classes) {
    return items.filter(item => {
      if (filter === "errors") return !!item.error;
      if (filter === "all") return true;
      const status = itemStatus(item, task, threshold, classes);
      if (filter === "hits") return !item.error && status.count > 0;
      if (filter === "empty") return !item.error && status.count === 0;
      if (filter === "mismatch") return status.mismatch === true;
      return true;
    });
  }

  /** Keep a zoomed image covering the w×h view: offsets are in view pixels, zoom 1 = fit. */
  function clampPan(zoom, x, y, w, h) {
    return {zoom, x: Math.min(0, Math.max(w - w * zoom, x)), y: Math.min(0, Math.max(h - h * zoom, y))};
  }
  /** Zoom by factor around view point (px, py), keeping that point under the cursor. */
  function zoomAt(state, factor, px, py, w, h) {
    const zoom = Math.min(16, Math.max(1, state.zoom * factor));
    const ratio = zoom / state.zoom;
    return clampPan(zoom, px - (px - state.x) * ratio, py - (py - state.y) * ratio, w, h);
  }

  const LIVE_STATUSES = new Set(["starting", "preparing", "running"]);
  /** Whether an open run detail should keep refreshing. */
  const isLive = status => LIVE_STATUSES.has(status);
  /** Epochs finished so far (rows in results.csv) and the planned total. */
  function progress(history, epochs) {
    const rows = history && Array.isArray(history.rows) ? history.rows : [];
    const column = history && Array.isArray(history.columns) ? history.columns.indexOf("epoch") : -1;
    const last = rows.length ? rows[rows.length - 1] : null;
    const epoch = last && column >= 0 && Number.isFinite(Number(last[column])) ? Number(last[column]) : rows.length;
    const total = Number(epochs);
    return {epoch, epochs: Number.isFinite(total) && total > 0 ? total : null};
  }

  return {fill, headline, chartColumns, series, visibleBoxes, iou, match, pointError, perClass, itemStatus, summarize, filterItems, HEADLINE,
    isLive, progress, LIVE_SECONDS: 30, zoomAt, clampPan, ZOOM_MIN: 1, ZOOM_MAX: 16};
})();

if (typeof document !== "undefined" && typeof text !== "undefined") (() => {
  Object.assign(text.en, runResultsText.en);
  Object.assign(text.ja, runResultsText.ja);
  const L = runResultsLogic, fill = L.fill;
  const COLORS = ["#4cc9f0", "#f72585", "#ffd166", "#06d6a0", "#f8961e", "#b388ff", "#90be6d", "#ef476f", "#4895ef", "#ff9f1c"];
  const ACTIVE = new Set(["starting", "preparing", "running"]);
  const view = {detail: null, project: null, plot: null, plotCache: new Map(), chart: null,
    source: "val", path: "", job: null, items: [], classes: [], index: 0, threshold: 0.25, truth: true,
    filter: "all", poll: null, images: new Map(), statuses: new Map(), message: "", messageError: false,
    live: null, liveUpdated: null, liveBusy: false, liveFinished: false, listScroll: 0, plotImage: null,
    zoom: {zoom: 1, x: 0, y: 0}, canvas: null};

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node[key] = value;
      else if (key in node && typeof value !== "string") node[key] = value;
      else node.setAttribute(key, value === true ? "" : value);
    }
    node.append(...children.flat().filter(child => child !== null && child !== undefined && child !== false));
    return node;
  }
  const percent = value => value === null || value === undefined ? "—" : `${(value * 100).toFixed(1)}%`;
  const number = value => Number(value).toFixed(3);
  const panel = () => $("runDetail");
  const icon = name => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), use = document.createElementNS(svg.namespaceURI, "use");
    svg.setAttribute("class", "app-icon"); svg.setAttribute("aria-hidden", "true"); use.setAttribute("href", `#app-icon-${name}`);
    svg.append(use);
    return svg;
  };
  const classes = () => view.classes.length ? view.classes : (view.job && view.job.classes) || [];
  const className = index => classes()[index] ?? String(index);

  // ---- Run detail ----
  // A run opens in place of the list, at the top of the page: nothing above it can push it around.
  function showDetail(on) {
    if (on && window.runGroups) window.runGroups.closeMenu();
    $("runsView").classList.toggle("hidden", on);
    panel().classList.toggle("hidden", !on);
  }

  async function openRun(id) {
    requireProject();
    const requested = project;
    const detail = await api("/runs/detail", {project: requested, run: id});
    if (project !== requested) return;
    stopPolling();
    if (!view.detail) view.listScroll = window.scrollY;
    Object.assign(view, {detail, project: requested, plot: null, plotImage: null, chart: null, job: null, items: [], classes: [],
      index: 0, filter: "all", message: "", messageError: false});
    view.plotCache.clear(); view.images.clear();
    const sources = detail.sources || {};
    view.source = ["val", "test", "train"].find(key => sources[key]) || "folder";
    view.device = typeof gpu !== "undefined" && gpu && gpu.available ? "0" : "cpu";
    view.liveUpdated = new Date(); view.liveFinished = false;
    render();
    showDetail(true);
    window.scrollTo(0, 0);
    $("runTitle").focus({preventScroll: true});
    updateLive();
  }

  // ---- Live refresh while the open run is still training ----
  function updateLive() {
    const live = view.detail && L.isLive(view.detail.run.status);
    if (live && !view.live) view.live = setInterval(() => refreshDetail(), L.LIVE_SECONDS * 1000);
    if (!live && view.live) { clearInterval(view.live); view.live = null; }
  }

  /** Reload the open run in place: only the parts that changed are replaced, and "Try the model" is left alone. */
  async function refreshDetail(force = false) {
    const detail = view.detail;
    if (!detail || view.liveBusy) return;
    const visible = !$("results").classList.contains("hidden") && !document.hidden;
    if (!force && (!visible || !L.isLive(detail.run.status) || scopeBusy)) return;
    view.liveBusy = true;
    try {
      const next = await api("/runs/detail", {project: view.project, run: detail.run.id});
      if (view.detail !== detail) return;
      const finished = L.isLive(detail.run.status) && !L.isLive(next.run.status);
      // Keep the inference list from the open job; the rest comes from the new detail.
      view.detail = {...next, inference: next.inference || detail.inference};
      view.liveUpdated = new Date();
      view.liveFinished = view.liveFinished || finished;
      swap("runHead", headBlock());
      swap("runCards", cardsBlock());
      if (L.chartColumns(next.history).join() !== L.chartColumns(detail.history).join()) swap("runChartBlock", chartBlock());
      drawChart();
      if (next.plots.join() !== detail.plots.join()) swap("runPlotBlock", plotsBlock());
      // The plots are drawn again during training; the old one stays until the new one is loaded.
      view.plotCache.clear();
      showPlot();
      if (Boolean(detail.run.best || detail.run.last) !== Boolean(next.run.best || next.run.last)) swap("tryModel", tryBlock());
      updateLive();
    } catch (error) {
      if ($("runLive")) $("runLive").textContent = `${t("error")}: ${error.message}`;
    } finally { view.liveBusy = false; }
  }

  /** Replace one part of the page if it looks different, keeping the keyboard focus. */
  function swap(id, next) {
    const old = $(id);
    if (!old || old.isEqualNode(next)) return;
    const focused = old.contains(document.activeElement) ? document.activeElement.id : "";
    old.replaceWith(next);
    if (focused && $(focused)) $(focused).focus({preventScroll: true});
  }

  function closeRun() {
    const id = view.detail && view.detail.run.id;
    stopPolling();
    if (view.live) { clearInterval(view.live); view.live = null; }
    view.liveFinished = false;
    view.detail = null;
    showDetail(false);
    panel().replaceChildren();
    if ($("results").classList.contains("hidden")) return;
    window.scrollTo(0, view.listScroll);
    const button = id && document.querySelector(`#runsBody [data-run="${CSS.escape(id)}"] [data-action="view"]`);
    if (button) button.focus({preventScroll: true});
  }

  function render() {
    panel().replaceChildren(headBlock(), cardsBlock(), el("div", {class: "run-detail-grid"}, chartBlock(), plotsBlock()), tryBlock());
    drawChart();
    showPlot();
    renderViewer();
  }

  // A retrained model: whether it has the classes of the model it is meant to replace.
  function classLine(run) {
    const outcome = window.retrainForm ? window.retrainForm.outcome(run) : null;
    return outcome ? el("p", {class: "small " + (outcome.ok ? "success" : "warning"), text: outcome.text}) : null;
  }

  function liveLine(run, history) {
    if (L.isLive(run.status)) {
      const step = L.progress(history, run.epochs);
      const status = window.trainingForm ? window.trainingForm.statusLabel(run.status) : run.status;
      const time = view.liveUpdated ? view.liveUpdated.toLocaleTimeString() : "—";
      return el("p", {class: "small run-live", id: "runLive", role: "status"},
        el("span", {class: "run-live-dot", "aria-hidden": "true"}),
        el("span", {text: fill(t("liveStatus"), {status, seconds: L.LIVE_SECONDS, time,
          progress: step.epoch && step.epochs ? fill(t("liveProgress"), step) : ""})}),
        el("button", {class: "btn link", id: "runLiveRefresh", type: "button", text: t("liveRefreshNow"), onclick: () => perform(() => refreshDetail(true))}));
    }
    if (!view.liveFinished) return null;
    // A stopped or failed run also leaves the live state; only a completed one has finished training.
    const done = run.status === "completed" || !window.trainingForm;
    const ended = done ? t("liveFinished") : window.trainingForm.statusLabel(run.status);
    return el("p", {class: "small run-live" + (done ? " done" : ""), id: "runLive", role: "status", text: ended});
  }

  function headBlock() {
    const {run, history} = view.detail, live = L.isLive(run.status), groups = window.runGroups;
    const exportable = !live && Boolean(run.last || run.best), augmentation = window.augmentationForm && window.augmentationForm.describeRun(run);
    return el("div", {class: "run-detail-head", id: "runHead"},
      el("button", {class: "btn", id: "runBack", type: "button", onclick: closeRun}, icon("back"), el("span", {text: t("backToRuns")})),
      el("div", {class: "run-detail-title"},
        el("h2", {id: "runTitle", tabindex: "-1", title: run.id, text: (groups && groups.label(run.id)) || fill(t("runDetailTitle"), {id: run.id})}),
        el("p", {class: "small", text: fill(t("runDetailMeta"), {task: t(run.task || "—"), model: String(run.model || "—").split(/[\\/]/).pop(),
          epochs: run.epochs ?? "—", device: run.device === "0" ? t("deviceGpu") : run.device === "cpu" ? t("deviceCpu") : (run.device || "—")})}),
        augmentation ? el("p", {class: "small run-augmentation", text: t("augRunLabel").replace("{value}", augmentation)}) : null,
        classLine(run), liveLine(run, history)),
      el("div", {class: "run-detail-actions"},
        exportable ? el("button", {class: "btn primary", id: "runExport", type: "button", title: t("exportModelHelp"),
          onclick: event => exportModel(run.id, event.currentTarget)}, icon("download"), el("span", {text: t("exportModel")})) : null,
        exportable ? el("button", {class: "btn", id: "runExportFiles", type: "button", text: t("exportFiles"), title: t("exportFilesHelp"),
          onclick: event => exportFiles(run.id, event.currentTarget)}) : null,
        exportable && groups ? el("button", {class: "btn", id: "runUse", type: "button", text: t("runRetrain"), onclick: () => perform(() => groups.retrain(run))}) : null,
        live && groups ? el("button", {class: "btn danger", id: "runStopNow", type: "button", text: t("runStop"), title: t("runStopHelp"), onclick: () => groups.stop(run.id)}) : null));
  }

  function cardsBlock() {
    const {run, history} = view.detail, cards = L.headline(run.task, history, run.metrics);
    const counts = run.dataset_counts && typeof run.dataset_counts === "object"
      ? Object.entries(run.dataset_counts).filter(([key, value]) => typeof value === "number" && key !== "lines_against").map(([key, value]) => `${key} ${value}`).join(" · ") : "";
    return el("div", {id: "runCards"},
      cards.length ? el("div", {class: "metric-cards"}, cards.map(card => el("div", {class: "metric-card"},
        el("small", {text: t(card.label)}),
        el("strong", {text: card.name.includes("accuracy") ? percent(card.value) : number(card.value)}),
        card.best !== null && card.bestEpoch !== null ? el("span", {class: "small", text: fill(t("metricBest"), {
          value: card.name.includes("accuracy") ? percent(card.best) : number(card.best), epoch: card.bestEpoch})}) : null)))
        : el("p", {class: "small", text: t("metricsMissing")}),
      el("p", {class: "small muted", text: cards.length ? t("metricsHelp") + (counts ? " " + fill(t("datasetCounts"), {counts}) : "") : ""}),
      (window.trainingProgress ? window.trainingProgress.datasetNotes(run.dataset_counts) : []).map(note => el("p", {class: "small warning", text: note})));
  }

  // ---- Export: one click, no form, nothing on the page moves ----
  function showSaved(message, result) {
    toast(message, {label: t("exportShow"), run: () => perform(() => api("/runs/show-export", {path: result.path}))});
  }

  /** Run an export with its button switched off, so a second click cannot start another one. */
  async function exporting(button, action) {
    if (button) button.disabled = true;
    try { await perform(action); } finally { if (button) button.disabled = false; }
  }

  function exportModel(id, button = null) {
    const requested = project;
    return exporting(button, async () => {
      const result = await api("/runs/export", {project: requested, run: id});
      const saved = fill(t(result.existed ? "exportExisted" : "exportDone"), result);
      showSaved(result.weights === "last.pt" ? saved : `${saved}\n${t("exportBest")}`, result);
    });
  }

  function exportFiles(id, button = null) {
    const requested = project;
    return exporting(button, async () => {
      const chosen = await api("/browse", {kind: "folder"});
      if (!chosen.path) return;
      const result = await api("/runs/export-files", {project: requested, run: id, destination: chosen.path});
      showSaved(fill(t("exportFilesDone"), {count: result.files.length, path: result.path}), result);
    });
  }

  // ---- Training curve (inline SVG, hover shows values) ----
  function chartBlock() {
    const columns = L.chartColumns(view.detail.history);
    if (!columns.length) return el("section", {class: "run-block", id: "runChartBlock"}, el("h3", {text: t("chartTitle")}), el("p", {class: "small", text: t("chartEmpty")}));
    const preferred = L.HEADLINE[view.detail.run.task];
    if (!view.chart || !columns.includes(view.chart)) view.chart = columns.includes(preferred) ? preferred : columns[0];
    return el("section", {class: "run-block", id: "runChartBlock"},
      el("div", {class: "run-block-head"}, el("h3", {text: t("chartTitle")}),
        el("select", {id: "runChartSeries", "aria-label": t("chartTitle"), onchange: event => { view.chart = event.target.value; drawChart(); }},
          columns.map(name => el("option", {value: name, text: name, selected: name === view.chart})))),
      el("div", {class: "run-chart", id: "runChart"}));
  }

  function drawChart() {
    const host = $("runChart");
    if (!host || !view.detail) return;
    const points = L.series(view.detail.history, view.chart);
    const ns = "http://www.w3.org/2000/svg", W = 560, H = 220, pad = {l: 46, r: 12, t: 12, b: 28};
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", view.chart);
    const add = (tag, attrs, content) => { const node = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); if (content !== undefined) node.textContent = content; svg.append(node); return node; };
    if (!points.length) { host.replaceChildren(); return; }
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), yMin = Math.min(...ys), yMax = Math.max(...ys);
    const y0 = yMin === yMax ? yMin - 1 : yMin, y1 = yMin === yMax ? yMax + 1 : yMax;
    const sx = x => pad.l + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (W - pad.l - pad.r);
    const sy = y => H - pad.b - (y - y0) / (y1 - y0) * (H - pad.t - pad.b);
    for (let i = 0; i <= 4; i++) {
      const value = y0 + (y1 - y0) * i / 4, y = sy(value);
      add("line", {x1: pad.l, x2: W - pad.r, y1: y, y2: y, class: "chart-grid"});
      add("text", {x: pad.l - 6, y: y + 4, "text-anchor": "end", class: "chart-label"}, value.toFixed(3));
    }
    add("text", {x: pad.l, y: H - 8, class: "chart-label"}, `${t("chartEpoch")} ${x0}`);
    add("text", {x: W - pad.r, y: H - 8, "text-anchor": "end", class: "chart-label"}, String(x1));
    add("polyline", {points: points.map(p => `${sx(p.x)},${sy(p.y)}`).join(" "), class: "chart-line"});
    const marker = add("circle", {r: 4, class: "chart-marker", visibility: "hidden"});
    const tip = add("text", {x: W - pad.r, y: pad.t + 10, "text-anchor": "end", class: "chart-tip"}, "");
    svg.onpointermove = event => {
      const box = svg.getBoundingClientRect(), x = (event.clientX - box.left) / box.width * W;
      let nearest = points[0];
      for (const point of points) if (Math.abs(sx(point.x) - x) < Math.abs(sx(nearest.x) - x)) nearest = point;
      marker.setAttribute("cx", sx(nearest.x)); marker.setAttribute("cy", sy(nearest.y)); marker.setAttribute("visibility", "visible");
      tip.textContent = `${t("chartEpoch")} ${nearest.x}: ${nearest.y.toFixed(4)}`;
    };
    svg.onpointerleave = () => { marker.setAttribute("visibility", "hidden"); tip.textContent = ""; };
    host.replaceChildren(svg);
  }

  // ---- Ultralytics plots ----
  function plotsBlock() {
    const {plots} = view.detail;
    if (!plots.length) return el("section", {class: "run-block", id: "runPlotBlock"}, el("h3", {text: t("plotsTitle")}), el("p", {class: "small", text: t("plotsEmpty")}));
    if (!plots.includes(view.plot)) view.plot = plots[0];
    return el("section", {class: "run-block", id: "runPlotBlock"},
      el("div", {class: "run-block-head"}, el("h3", {text: t("plotsTitle")}),
        el("select", {id: "runPlotSelect", "aria-label": t("plotsTitle"), onchange: event => { view.plot = event.target.value; showPlot(); }},
          plots.map(name => el("option", {value: name, text: name.replace(/\.(png|jpe?g)$/i, ""), selected: name === view.plot})))),
      el("figure", {class: "run-plot", id: "runPlot"}, plotImage() || el("p", {class: "small", text: t("plotLoading")})));
  }

  const plotImage = () => view.plotImage && view.plotImage.name === view.plot
    ? el("button", {type: "button", id: "runPlotOpen", title: t("plotEnlarge"), "aria-label": `${t("plotEnlarge")}: ${view.plot}`, onclick: enlargePlot},
      el("img", {src: view.plotImage.src, alt: view.plot})) : null;

  function enlargePlot() {
    $("plotDialogImage").src = view.plotImage.src;
    $("plotDialogImage").alt = view.plotImage.name;
    $("plotDialog").showModal();
  }
  $("plotDialogClose").onclick = () => $("plotDialog").close();
  $("plotDialog").onclick = event => { if (event.target === $("plotDialog")) $("plotDialog").close(); };

  /** Load the chosen plot; what is on screen stays until it is there. */
  async function showPlot() {
    const detail = view.detail, name = view.plot;
    if (!name || !$("runPlot")) return;
    if (!view.plotCache.has(name)) view.plotCache.set(name, api("/runs/plot", {project: view.project, run: detail.run.id, name}));
    const request = view.plotCache.get(name);
    try {
      const result = await request;
      if (!view.detail || view.detail.run.id !== detail.run.id || view.plot !== name || !$("runPlot")) return;
      if (view.plotImage && view.plotImage.name === name && view.plotImage.src === result.image && $("runPlot").querySelector("img")) return;
      view.plotImage = {name, src: result.image};
      $("runPlot").replaceChildren(plotImage());
    } catch (error) {
      if (view.plotCache.get(name) === request) view.plotCache.delete(name);
      if ($("runPlot") && view.plot === name) $("runPlot").replaceChildren(el("p", {class: "small warning", text: `${t("error")}: ${error.message}`}));
    }
  }

  // ---- Try the model ----
  function tryBlock() {
    const {run} = view.detail;
    if (!run.best && !run.last) return el("section", {class: "run-block try-model", id: "tryModel"}, el("h3", {text: t("tryTitle")}), el("p", {class: "small", text: t("tryNoWeights")}));
    return el("section", {class: "run-block try-model", id: "tryModel"}, tryControls(), el("div", {id: "tryViewer"}));
  }

  /** Rebuild the controls only; the images below stay as they are. */
  function renderTry() {
    swap("tryControls", tryControls());
    renderViewer();
  }

  function tryControls() {
    const sources = view.detail.sources || {};
    const running = view.job && ACTIVE.has(view.job.status);
    const choices = ["val", "test", "train"].filter(key => sources[key]).concat("folder");
    const previous = (view.detail.inference || []);
    return el("div", {id: "tryControls"},
      el("h3", {text: t("tryTitle")}), el("p", {class: "small", text: t("tryHelp")}),
      el("div", {class: "try-sources", role: "radiogroup", "aria-label": t("trySource")},
        choices.map(key => el("button", {type: "button", class: "chip", id: `trySource_${key}`, role: "radio", "aria-checked": String(view.source === key),
          "aria-pressed": String(view.source === key), disabled: running,
          text: fill(t("trySource_" + key), {count: sources[key] ?? ""}), onclick: () => { view.source = key; renderTry(); }}))),
      view.source === "folder" ? el("div", {class: "row try-path"},
        el("div", {}, el("label", {for: "tryPath", text: t("tryPath")}),
          el("input", {id: "tryPath", value: view.path, disabled: running, oninput: event => { view.path = event.target.value; }})),
        el("button", {class: "btn", type: "button", text: t("tryBrowseImage"), disabled: running, onclick: () => browse("file")}),
        el("button", {class: "btn", type: "button", text: t("tryBrowseFolder"), disabled: running, onclick: () => browse("folder")})) : null,
      el("div", {class: "try-controls"},
        el("div", {}, el("label", {for: "tryDevice", text: t("tryDevice")}),
          el("select", {id: "tryDevice", disabled: running, onchange: event => { view.device = event.target.value; }},
            el("option", {value: "0", text: t("deviceGpu"), selected: view.device === "0"}),
            el("option", {value: "cpu", text: t("deviceCpu"), selected: view.device === "cpu"}))),
        el("div", {}, el("label", {for: "tryLimit", text: t("tryLimit")}),
          el("input", {id: "tryLimit", type: "number", min: "1", max: "2000", step: "1", value: String(view.limit || 200), disabled: running,
            oninput: event => { view.limit = event.target.valueAsNumber; }})),
        el("div", {}, el("label", {for: "tryPrevious", text: t("tryPrevious")}),
          el("select", {id: "tryPrevious", disabled: running || !previous.length, onchange: event => event.target.value && perform(() => loadJob(event.target.value))},
            el("option", {value: "", text: previous.length ? "—" : t("tryPreviousNone")}),
            previous.map(job => el("option", {value: job.id, selected: view.job && view.job.id === job.id,
              text: `${new Date(job.created).toLocaleString()} · ${job.weights ? job.weights + " · " : ""}${job.source === "folder" ? String(job.source_path || "").split(/[\\/]/).pop() : fill(t("trySource_" + job.source), {count: job.total})} · ${job.processed}/${job.total}`})))),
        el("button", {class: "btn primary", type: "button", id: "tryRun", text: t("tryRun"), disabled: running, onclick: () => perform(startJob)})),
      el("p", {class: "small" + (view.messageError ? " warning" : ""), id: "tryMessage", role: "status", text: view.message}));
  }

  async function browse(kind) {
    await perform(async () => {
      const out = await api("/browse", {kind});
      if (!out.path) return;
      view.path = out.path; renderTry();
    });
  }

  async function startJob() {
    const run = view.detail.run;
    if (view.source === "folder" && !view.path.trim()) throw Error(t("tryNeedPath"));
    const limit = Number.isInteger(view.limit) ? view.limit : 200;
    const requested = view.detail;
    const result = await api("/runs/predict", {project: view.project, run: run.id, source: view.source,
      path: view.source === "folder" ? view.path : undefined, device: view.device, limit});
    if (view.detail !== requested) return;
    view.detail.inference = [{id: result.id, source: view.source, source_path: view.path, total: 0, processed: 0, status: "starting",
      created: new Date().toISOString()}, ...(view.detail.inference || [])];
    await loadJob(result.id);
  }

  async function loadJob(id) {
    stopPolling();
    Object.assign(view, {job: {id, status: "starting", processed: 0, total: 0}, items: [], classes: [], index: 0, message: t("tryStarting"), messageError: false});
    view.images.clear();
    // The old images leave a gap of the same size until the new ones arrive, so the page does not jump.
    if ($("tryViewer")) $("tryViewer").style.minHeight = `${$("tryViewer").offsetHeight}px`;
    renderTry();
    await pollJob();
  }

  async function pollJob() {
    const detail = view.detail, job = view.job;
    if (!detail || !job) return;
    let result;
    try {
      result = await api("/runs/prediction", {project: view.project, run: detail.run.id, job: job.id, start: view.items.length});
    } catch (error) {
      view.message = fill(t("tryFailed"), {error: error.message}); view.messageError = true; renderTry(); return;
    }
    // A live refresh may have replaced view.detail meanwhile; the job is still the one that is shown.
    if (!view.detail || view.detail.run.id !== detail.run.id || view.job !== job) return;
    const wasActive = ACTIVE.has(view.job.status);
    view.job = result.job;
    view.classes = result.job.classes || [];
    if (result.start === view.items.length) view.items.push(...result.items);
    const active = ACTIVE.has(view.job.status);
    view.message = view.job.status === "failed" ? fill(t("tryFailed"), {error: view.job.error || "—"})
      : active ? (view.job.status === "starting" ? t("tryStarting") : fill(t("tryRunning"), {processed: view.job.processed, total: view.job.total}))
      : fill(t("tryDone"), {total: view.items.length}) + (view.job.available > view.job.total ? " " + fill(t("tryLimitNote"), {total: view.job.total, available: view.job.available}) : "");
    view.messageError = view.job.status === "failed";
    if (wasActive !== active) renderTry(); else { const node = $("tryMessage"); if (node) { node.textContent = view.message; node.classList.toggle("warning", view.messageError); } renderViewer(); }
    if (active) view.poll = setTimeout(pollJob, 1000);
  }

  function stopPolling() { clearTimeout(view.poll); view.poll = null; }

  // ---- Interactive viewer ----
  // Controls are built once per job; moving the slider or changing the filter only updates the
  // summary, the image list and the canvas, so a slider drag is never interrupted.
  function renderViewer() {
    const host = $("tryViewer");
    if (!host) return;
    if (!view.items.length) {
      host.replaceChildren();
      if (!view.job || !ACTIVE.has(view.job.status)) host.style.minHeight = "";  // Nothing more will come.
      return;
    }
    if (!host.querySelector(".try-viewer")) { buildViewer(host); host.style.minHeight = ""; }
    updateViewer();
  }

  function buildViewer(host) {
    host.replaceChildren(el("div", {class: "try-viewer"},
      el("div", {class: "try-summary", id: "trySummary"}),
      el("div", {class: "try-toolbar"},
        el("label", {class: "try-slider", for: "tryThreshold"},
          el("span", {id: "tryThresholdText"}),
          el("input", {id: "tryThreshold", type: "range", min: String(view.job.confidence_floor || 0.05), max: "1", step: "0.01",
            value: String(view.threshold), oninput: event => { view.threshold = Number(event.target.value); updateViewer(); }})),
        el("label", {class: "try-check hidden", for: "tryTruth", id: "tryTruthToggle"},
          el("input", {id: "tryTruth", type: "checkbox", checked: view.truth, onchange: event => { view.truth = event.target.checked; drawImage(); }}),
          el("span", {text: t("tryShowTruth")})),
        el("label", {class: "try-filter", for: "tryFilter"}, el("span", {text: t("tryFilter")}),
          el("select", {id: "tryFilter", onchange: event => { view.filter = event.target.value; updateViewer(); }})),
        el("div", {class: "try-nav"},
          el("button", {class: "btn", type: "button", text: t("tryPrev"), onclick: () => step(-1)}),
          el("button", {class: "btn", type: "button", text: t("tryNext"), onclick: () => step(1)}))),
      el("div", {class: "try-body"},
        el("div", {class: "try-list", id: "tryList", role: "listbox", "aria-label": t("trySource"), onkeydown: event => {
          if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
            event.preventDefault();
            step(event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1, true);
          }
        }}),
        el("div", {class: "try-stage", tabindex: "0", "aria-label": `${t("tryKeys")} ${t("tryZoomHelp")}`, onkeydown: stageKey},
          el("div", {class: "try-zoom", role: "group", "aria-label": t("tryZoomHelp")},
            el("button", {class: "btn", type: "button", title: t("tryZoomOut"), "aria-label": t("tryZoomOut"), text: "−", onclick: () => zoomBy(1 / 1.5)}),
            el("span", {class: "try-zoom-value", id: "tryZoomValue", text: "100%"}),
            el("button", {class: "btn", type: "button", title: t("tryZoomIn"), "aria-label": t("tryZoomIn"), text: "+", onclick: () => zoomBy(1.5)}),
            el("button", {class: "btn", type: "button", text: t("tryZoomFit"), onclick: () => { view.zoom = {zoom: 1, x: 0, y: 0}; paint(); }})),
          el("div", {class: "try-canvas-wrap", id: "tryCanvasWrap"}, el("canvas", {id: "tryCanvas"})),
          el("div", {class: "try-caption", id: "tryCaption"}),
          el("p", {class: "small muted", text: `${t("tryKeys")} ${t("tryZoomHelp")}`})))));
    attachZoom($("tryCanvas"));
  }

  function stageKey(event) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); step(event.key === "ArrowLeft" ? -1 : 1); }
    else if (event.key === "+" || event.key === "=") { event.preventDefault(); zoomBy(1.5); }
    else if (event.key === "-" || event.key === "_") { event.preventDefault(); zoomBy(1 / 1.5); }
    else if (event.key === "0") { event.preventDefault(); view.zoom = {zoom: 1, x: 0, y: 0}; paint(); }
  }

  function zoomBy(factor, px, py) {
    const c = view.canvas;
    if (!c) return;
    view.zoom = L.zoomAt(view.zoom, factor, px ?? c.w / 2, py ?? c.h / 2, c.w, c.h);
    paint();
  }

  // Wheel zooms around the cursor; drag pans while zoomed; double-click zooms in or back to fit.
  function attachZoom(canvas) {
    const point = event => { const rect = canvas.getBoundingClientRect(); return [event.clientX - rect.left, event.clientY - rect.top]; };
    canvas.addEventListener("wheel", event => {
      if (!view.canvas) return;
      event.preventDefault();
      const [x, y] = point(event);
      zoomBy(Math.exp(-event.deltaY * 0.0015), x, y);
    }, {passive: false});
    let drag = null;
    canvas.addEventListener("pointerdown", event => {
      if (!view.canvas || view.zoom.zoom <= 1 || event.button !== 0) return;
      drag = {x: event.clientX, y: event.clientY, start: {...view.zoom}};
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add("dragging");
    });
    canvas.addEventListener("pointermove", event => {
      if (!drag || !view.canvas) return;
      const c = view.canvas;
      view.zoom = L.clampPan(drag.start.zoom, drag.start.x + event.clientX - drag.x, drag.start.y + event.clientY - drag.y, c.w, c.h);
      paint();
    });
    const end = event => { if (drag) { drag = null; canvas.classList.remove("dragging"); if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId); } };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("dblclick", event => {
      if (!view.canvas) return;
      if (view.zoom.zoom > 1) { view.zoom = {zoom: 1, x: 0, y: 0}; paint(); return; }
      const [x, y] = point(event);
      zoomBy(3, x, y);
    });
  }

  const FILTER_TEXT = {all: "tryFilterAll", hits: "tryFilterHits", empty: "tryFilterEmpty", mismatch: "tryFilterMismatch", errors: "tryFilterErrors"};

  function updateViewer() {
    const task = view.job.task, names = classes();
    const summary = L.summarize(view.items, task, view.threshold, names);
    const anyTruth = view.items.some(item => item.truth);
    const filters = ["all", "hits", "empty"].concat(anyTruth ? ["mismatch"] : [], summary.errors ? ["errors"] : []);
    if (!filters.includes(view.filter)) view.filter = "all";
    const filterSelect = $("tryFilter");
    if ([...filterSelect.options].map(option => option.value).join() !== filters.join())
      filterSelect.replaceChildren(...filters.map(key => el("option", {value: key, text: t(FILTER_TEXT[key])})));
    filterSelect.value = view.filter;
    $("tryTruthToggle").classList.toggle("hidden", !anyTruth || task === "classify");
    $("tryThresholdText").textContent = fill(t("tryConfidence"), {value: view.threshold.toFixed(2)});
    const summaryText = task === "classify"
      ? (summary.total ? fill(t("trySummaryClassify"), {images: summary.images, accuracy: percent(summary.accuracy), correct: summary.correct, total: summary.total})
        : fill(t("trySummaryClassifyNoTruth"), {images: summary.images})) + (summary.uncertain ? " · " + fill(t("tryUncertain"), {count: summary.uncertain}) : "")
      : fill(t("trySummaryDetect"), {images: summary.images, hits: summary.hits, count: summary.count});
    const truthText = task !== "classify" && summary.judged ? fill(t("trySummaryTruth"), {precision: percent(summary.precision), recall: percent(summary.recall),
      tp: summary.tp, fp: summary.fp, fn: summary.fn}) : "";
    const perClass = L.perClass(view.items, task, view.threshold, names), poor = perClass.filter(entry => entry.right < entry.total);
    const classText = perClass.length > 1 || poor.length ? el("p", {class: "small"}, `${t("tryPerClass")} `,
      perClass.slice(0, 8).map((entry, at) => el("span", {class: entry.right ? "" : "bad", text: `${at ? " · " : ""}${fill(t("tryClassShare"), entry)}`}))) : null;
    const size = view.detail.train_size, large = view.job.source === "folder" && size &&
      view.items.some(item => item.width > 2 * size[0] || item.height > 2 * size[1]);
    $("trySummary").replaceChildren(...[el("p", {text: summaryText}), truthText ? el("p", {class: "small", text: truthText}) : null, classText,
      large ? el("p", {class: "small warning", text: fill(t("tryLargeImages"), {width: size[0], height: size[1]})}) : null].filter(Boolean));
    const filtered = L.filterItems(view.items, view.filter, task, view.threshold, names);
    if (filtered.length && !filtered.some(item => item.index === view.index)) view.index = filtered[0].index;
    const list = $("tryList");
    list.replaceChildren(...(filtered.length ? filtered.map(item => {
      const status = L.itemStatus(item, task, view.threshold, names);
      const badge = status.error ? "!" : task === "classify" ? `${status.label ?? "—"}` : String(status.count);
      return el("button", {type: "button", role: "option", class: "try-item" + (item.index === view.index ? " active" : ""),
        "aria-selected": String(item.index === view.index), tabindex: item.index === view.index ? "0" : "-1",
        title: item.path, onclick: () => select(item.index, true)},
        el("span", {class: "try-item-name", text: item.name}),
        el("span", {class: "try-item-badge" + (status.mismatch ? " bad" : status.mismatch === false ? " good" : ""), text: badge}));
    }) : [el("p", {class: "small", text: t("tryEmptyList")})]));
    const active = list.querySelector(".try-item.active");
    if (active) reveal(list, active);
    drawImage();
  }

  /** Scroll the list only: scrollIntoView would move the whole page to it as well. */
  function reveal(list, item) {
    const box = list.getBoundingClientRect(), row = item.getBoundingClientRect();
    if (row.top < box.top) list.scrollTop -= box.top - row.top;
    else if (row.bottom > box.bottom) list.scrollTop += row.bottom - box.bottom;
  }

  /** Show an image; keepListFocus leaves keyboard focus on the list so ↑/↓ keep working. */
  function select(index, keepListFocus = false) {
    const changed = view.index !== index;
    view.index = index;
    if (changed) view.zoom = {zoom: 1, x: 0, y: 0};
    updateViewer();
    const target = keepListFocus ? document.querySelector("#tryList .try-item.active") : document.querySelector(".try-stage");
    if (target) target.focus({preventScroll: true});
  }

  function step(offset, keepListFocus = false) {
    const filtered = L.filterItems(view.items, view.filter, view.job.task, view.threshold, classes());
    const position = filtered.findIndex(item => item.index === view.index);
    const next = filtered[Math.max(0, Math.min(filtered.length - 1, position + offset))];
    if (next) select(next.index, keepListFocus);
  }

  function loadImage(index) {
    if (!view.images.has(index)) {
      if (view.images.size > 40) view.images.delete(view.images.keys().next().value);
      view.images.set(index, api("/runs/prediction-image", {project: view.project, run: view.detail.run.id, job: view.job.id, index})
        .then(result => new Promise((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve({image, width: result.width, height: result.height});
          image.onerror = () => reject(Error("Could not display image"));
          image.src = result.image;
        })).catch(error => { view.images.delete(index); throw error; }));
    }
    return view.images.get(index);
  }

  async function drawImage() {
    const canvas = $("tryCanvas"), caption = $("tryCaption");
    const item = view.items[view.index];
    if (!canvas || !item) return;
    const task = view.job.task, names = classes(), job = view.job;
    if (item.error) {
      canvas.width = canvas.height = 0;
      view.canvas = null;
      caption.replaceChildren(el("p", {class: "warning", text: fill(t("tryImageError"), {error: item.error})}));
      return;
    }
    let loaded;
    try { loaded = await loadImage(item.index); } catch (error) {
      if (view.items[view.index] === item) caption.replaceChildren(el("p", {class: "warning", text: fill(t("tryImageError"), {error: error.message})}));
      return;
    }
    if (view.job !== job || view.items[view.index] !== item || !canvas.isConnected) return;
    caption.replaceChildren();
    const box = canvas.parentElement.getBoundingClientRect();
    const maxWidth = Math.max(240, box.width - 2), maxHeight = Math.max(240, Math.min(window.innerHeight * 0.62, 640));
    const fit = Math.min(maxWidth / loaded.width, maxHeight / loaded.height);
    const w = Math.round(loaded.width * fit), h = Math.round(loaded.height * fit);
    if (!view.canvas || view.canvas.item !== item) view.zoom = {zoom: 1, x: 0, y: 0};
    else if (view.canvas.w !== w || view.canvas.h !== h) view.zoom = L.clampPan(view.zoom.zoom, view.zoom.x * w / view.canvas.w, view.zoom.y * h / view.canvas.h, w, h);
    view.canvas = {item, loaded, fit, w, h};
    view.stage = view.stageJob === job && view.stageWidth === maxWidth ? Math.max(view.stage, h) : h;
    view.stageJob = job; view.stageWidth = maxWidth;
    canvas.parentElement.style.minHeight = `${view.stage}px`;
    paint();
    const status = L.itemStatus(item, task, view.threshold, names);
    if (task !== "classify") {
      caption.append(...[el("p", {text: fill(t("tryImageDetect"), {count: status.count, ms: item.ms ?? "—"})}),
        item.truth && item.truth.boxes ? el("p", {class: "small try-legend"},
          el("span", {class: "legend-pred", text: t("tryLegendPred")}), el("span", {class: "legend-truth", text: t("tryLegendTruth")}),
          status.mismatch === null ? null : el("span", {class: status.mismatch ? "bad" : "good",
            text: status.mismatch ? fill(t("tryExtraMissed"), {fp: status.fp, fn: status.fn}) : t(task === "pose" ? "tryFound" : "tryCorrect")}),
          pointText(status)) : null].filter(Boolean));
      return;
    }
    const top = item.top || [];
    caption.append(...[
      el("p", {text: fill(t("tryImageClassify"), {label: status.label ?? "—", conf: top.length ? percent(top[0].conf) : "—", ms: item.ms ?? "—"})},
        status.mismatch === null ? null : el("span", {class: "try-verdict " + (status.mismatch ? "bad" : "good"), text: t(status.mismatch ? "tryWrong" : "tryCorrect")})),
      item.truth ? el("p", {class: "small", text: fill(t("tryTruthLabel"), {label: item.truth.label})}) : null,
      el("div", {class: "try-bars"}, top.map(entry => {
        const name = names[entry.cls] ?? String(entry.cls);
        return el("div", {class: "try-bar" + (item.truth && item.truth.label === name ? " truth" : "") + (entry.conf < view.threshold ? " dim" : "")},
          el("span", {class: "try-bar-label", text: name}),
          el("span", {class: "try-bar-track"}, el("span", {class: "try-bar-fill", style: `width:${(entry.conf * 100).toFixed(1)}%`})),
          el("span", {class: "try-bar-value", text: percent(entry.conf)}));
      }))].filter(Boolean));
  }

  /** How far keypoints are from the labels; the app cannot know which distance is acceptable. */
  function pointText(status) {
    if (!status.points) return null;
    return el("span", {class: status.points.swapped ? "bad" : "", text: fill(t(status.points.swapped ? "tryPointsSwapped" : "tryPointError"), {px: status.points.worst.toFixed(1)})});
  }

  /** Draw the loaded image and overlays at the current zoom; called on every zoom/pan step. */
  function paint() {
    const canvas = $("tryCanvas"), c = view.canvas;
    if (!canvas || !c || view.items[view.index] !== c.item) return;
    const {item, loaded, fit, w, h} = c, task = view.job.task, names = classes();
    const ratio = window.devicePixelRatio || 1, zoom = view.zoom.zoom, scale = fit * zoom;
    if (canvas.width !== w * ratio || canvas.height !== h * ratio) { canvas.width = w * ratio; canvas.height = h * ratio; }
    canvas.style.width = w + "px"; canvas.style.height = h + "px";
    canvas.classList.toggle("zoomed", zoom > 1);
    if ($("tryZoomValue")) $("tryZoomValue").textContent = `${Math.round(zoom * 100)}%`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = zoom < 4;
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * view.zoom.x, ratio * view.zoom.y);
    ctx.drawImage(loaded.image, 0, 0, loaded.width, loaded.height);
    const line = 2 / scale, font = 13 / scale;
    ctx.font = `600 ${font}px system-ui, sans-serif`; ctx.textBaseline = "top";
    const label = (text, x, y, color) => {
      const width = ctx.measureText(text).width + 6 / scale, height = font + 4 / scale, top = Math.max(0, y - height);
      ctx.fillStyle = color; ctx.fillRect(x, top, width, height);
      ctx.fillStyle = "#111"; ctx.fillText(text, x + 3 / scale, top + 2 / scale);
    };
    const keypoints = (points, color, dashed) => {
      if (!points || !points.length) return;
      ctx.strokeStyle = color; ctx.lineWidth = line; ctx.setLineDash(dashed ? [6 / scale, 4 / scale] : []);
      ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (points.length > 1) ctx.stroke();
      ctx.setLineDash([]);
      for (const [x, y, c] of points) { if (c === 0) continue; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 4 / scale, 0, Math.PI * 2); ctx.fill(); }
    };
    if (task !== "classify") {
      if (view.truth && item.truth && item.truth.boxes) for (const target of item.truth.boxes) {
        const [x1, y1, x2, y2] = target.box;
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = line; ctx.setLineDash([6 / scale, 4 / scale]); ctx.strokeRect(x1, y1, x2 - x1, y2 - y1); ctx.setLineDash([]);
        keypoints(target.keypoints, "#ffffff", true);
      }
      for (const prediction of L.visibleBoxes(item, view.threshold)) {
        const color = COLORS[prediction.cls % COLORS.length], [x1, y1, x2, y2] = prediction.box;
        ctx.strokeStyle = color; ctx.lineWidth = line; ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
        keypoints(prediction.keypoints, color, false);
        label(`${names[prediction.cls] ?? prediction.cls} ${prediction.conf.toFixed(2)}`, x1, y1, color);
      }
    }
  }

  // ---- Results table integration and completion notices ----
  function headlineText(run) {
    const key = L.HEADLINE[run.task], value = Number(run.metrics && run.metrics[key]);
    if (!Number.isFinite(value)) return "";
    const card = L.headline(run.task, null, run.metrics).find(entry => entry.name === key);
    return card ? ` · ${t(card.label)} ${key.includes("accuracy") ? percent(value) : number(value)}` : "";
  }

  const originalRenderRuns = renderRuns;
  window.renderRuns = runs => {
    originalRenderRuns(runs);
    if (view.detail && (view.project !== project || !runs.some(run => run.id === view.detail.run.id))) closeRun();
    runs.forEach(run => {
      const key = `${project}|${run.id}`, before = view.statuses.get(key);
      if (before && ACTIVE.has(before) && ["completed", "failed"].includes(run.status)) announce(run);
      view.statuses.set(key, run.status);
    });
    if (view.detail) {
      const current = runs.find(run => run.id === view.detail.run.id);
      if (current && current.status !== view.detail.run.status) perform(() => refreshDetail(true));
    }
  };

  /** Say that a training has finished or failed, with a button to its results; the page itself stays where it is. */
  function announce(run) {
    const open = view.detail && view.detail.run.id === run.id && window.workflowUI.page === "results", requested = project;
    if (run.status === "failed") {
      const reason = window.trainingProgress ? window.trainingProgress.failureText(run) : run.error;
      toast(fill(t("runFailedToast"), {run: (window.runGroups && window.runGroups.label(run.id)) || run.id, error: String(reason || "—").split("\n")[0]}));
      return;
    }
    toast(fill(t("runFinishedToast"), {run: (window.runGroups && window.runGroups.label(run.id)) || run.id, metric: headlineText(run)}),
      open ? null : {label: t("runDetails"), run: () => perform(async () => {
        if (project === requested && (window.workflowUI.page === "results" || await navigateTo("results"))) await openRun(run.id);
      })});
  }

  // Runs keep training while the user works elsewhere; check now and then so completion is noticed.
  setInterval(() => {
    const active = [...view.statuses.entries()].some(([key, status]) => key.startsWith(`${project}|`) && ACTIVE.has(status));
    const watching = active || !$("training").classList.contains("hidden");
    if (!watching || !scopeReady || scopeBusy || !$("results").classList.contains("hidden")) return;
    const requested = project;
    api("/runs", {project: requested}).then(result => { if (project === requested) window.renderRuns(result.runs); }).catch(() => {});
  }, 15000);
  const originalTranslate = translate;
  window.translate = () => { originalTranslate(); if (view.detail) render(); };
  window.addEventListener("resize", () => { if (view.detail && view.items.length) drawImage(); });
  // Leaving a task closes its open run; choosing Results again while a run is open goes back to the list.
  const originalNavigate = window.workflowUI.navigate, originalUi = window.workflowUI.render;
  window.workflowUI.navigate = async target => {
    if (target === "results" && window.workflowUI.page === "results" && view.detail && !scopeBusy) closeRun();
    return originalNavigate(target);
  };
  window.workflowUI.render = () => { originalUi(); if (view.detail && view.project !== project) closeRun(); };
  window.runResults = {open: openRun, close: closeRun, exportModel};
})();

if (typeof module !== "undefined") module.exports = runResultsLogic;
