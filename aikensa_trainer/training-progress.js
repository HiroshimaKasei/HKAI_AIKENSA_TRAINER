/* Live training progress in the Train page's side column, like the progress bar YOLO prints in a terminal. */
var trainingProgressLogic = (() => {
  const ACTIVE = ["starting", "preparing", "running"];

  // What the two bars show. value null: a moving bar without a position, while the amount of work is unknown.
  function bars(run) {
    const p = run.progress;
    if (!p || !p.epochs || !p.epoch) return {total: null, step: null};
    const step = p.batches ? Math.min(1, p.batch / p.batches) : null;
    // Validation follows the training batches of the same epoch, so its epoch already counts as trained.
    const within = p.phase === "validating" || p.phase === "finishing" ? 1 : step || 0;
    return {total: Math.min(1, (p.epoch - 1 + within) / p.epochs), step};
  }

  // Seconds left, from the last finished epoch; nothing is guessed before there is one.
  function remaining(p) {
    if (!p || !p.epoch_seconds || !p.epochs) return null;
    const share = p.phase === "validating" || p.phase === "finishing" ? 1 : p.batches ? p.batch / p.batches : 0;
    const left = p.epoch_seconds * (p.epochs - p.epoch + 1 - share);
    return left > 0 ? left : null;  // The final check and saving take a while of their own.
  }

  function duration(seconds) {
    const minutes = Math.round(seconds / 60);
    if (seconds < 60) return {key: "liveSeconds", n: Math.max(1, Math.round(seconds))};
    return minutes < 60 ? {key: "liveMinutes", n: minutes} : {key: "liveHours", h: Math.floor(minutes / 60), n: minutes % 60};
  }

  function phase(run) {
    if (run.status === "starting" || run.status === "preparing") return run.status;
    return run.progress && run.progress.epoch ? run.progress.phase : "loading";
  }

  // The one score worth watching: mAP50 for boxes and keypoints, accuracy for classes.
  function score(p) {
    const metrics = p && p.metrics || {};
    for (const [key, name] of [["metrics/mAP50(P)", "Pose mAP50"], ["metrics/mAP50(B)", "mAP50"], ["metrics/accuracy_top1", "Top-1"]]) {
      if (Number.isFinite(metrics[key])) return {name, value: metrics[key]};
    }
    return null;
  }

  /** Text for a failure whose cause is known; null leaves the error as the worker wrote it. */
  function failure(run) {
    const used = run.batch_used || run.progress && run.progress.batch_used;
    const key = {gpu_oom: used ? "failGpuMemoryReduced" : "failGpuMemory", ram_oom: "failPcMemory", interrupted: "failInterrupted"}[run.error_code];
    return key ? {key, imgsz: run.imgsz, batch: run.batch, used} : null;
  }

  return {ACTIVE, bars, remaining, duration, phase, score, failure};
})();

if (typeof document !== "undefined") (() => {
  Object.assign(text.en, {
    liveValMissing: "Not in the validation images: {names}. The scores say nothing about these classes.",
    liveLinesAgainst: "{n} lines were drawn in the opposite direction to the others, so their first and last points are swapped. Redraw them in the same direction.",
    liveTitle: "Training now", liveDone: "Training finished", liveStopped: "Training stopped", liveFailed: "Training failed",
    livePhase_starting: "Starting…", livePhase_preparing: "Preparing the dataset…", livePhase_loading: "Loading the model and images…",
    livePhase_training: "Training: batch {batch} of {batches}", livePhase_validating: "Checking validation images: {batch} of {batches}",
    livePhase_finishing: "Saving the results…", liveEpoch: "Epoch {epoch} of {epochs} · {percent}%",
    liveLeft: "About {time} left", liveEpochTime: "{seconds} s per epoch", liveSeconds: "{n} s", liveMinutes: "{n} min", liveHours: "{h} h {n} min",
    liveLoss: "Loss", liveOpen: "Open results", liveStop: "Stop training",
    liveBatchReduced: "Batch size reduced from {batch} to {used}: the GPU memory was full.",
    failGpuMemory: "The GPU ran out of memory (image size {imgsz}, batch size {batch}). Use a smaller image size or model, a smaller batch size, or stop other GPU work.",
    failGpuMemoryReduced: "The GPU ran out of memory (image size {imgsz}, batch size {batch}, already reduced to {used}). Use a smaller image size or model, or stop other GPU work.",
    failPcMemory: "The PC probably ran out of memory (RAM). Lower Data loading workers in Settings, use a smaller batch or image size, or close other programs.",
    failInterrupted: "The PC or AIKENSA Trainer stopped before this training finished. If at least one epoch was finished, its weights can still be used.",
    otherTraining: "Also training now: {list}", otherItem: "{name}, epoch {epoch} of {epochs}", otherItemStart: "{name}, starting",
    startSecond: "Another training is still running: {list}.\n\nBoth will be slower, and the GPU memory may not be enough for both. Start this one too?",
    closeAsk: "Close AIKENSA Trainer?", closeTraining: "A training is still running and cannot be resumed after closing: {list}.",
    closeJobs: "Running jobs will stop.", closeUnsaved: "Unsaved edits will be discarded."
  });
  Object.assign(text.ja, {
    liveValMissing: "検証画像に含まれないクラス：{names}。スコアにはこれらのクラスの結果が含まれません。",
    liveLinesAgainst: "{n} 本の線がほかの線と逆向きに描かれているため、始点と終点が入れ替わっています。同じ向きに描き直してください。",
    liveTitle: "学習中", liveDone: "学習が完了しました", liveStopped: "学習を停止しました", liveFailed: "学習に失敗しました",
    livePhase_starting: "開始しています…", livePhase_preparing: "データセットを準備中…", livePhase_loading: "モデルと画像を読み込み中…",
    livePhase_training: "学習：バッチ {batch} / {batches}", livePhase_validating: "検証画像を確認中：{batch} / {batches}",
    livePhase_finishing: "結果を保存中…", liveEpoch: "エポック {epoch} / {epochs} · {percent}%",
    liveLeft: "残り約 {time}", liveEpochTime: "1 エポック {seconds} 秒", liveSeconds: "{n} 秒", liveMinutes: "{n} 分", liveHours: "{h} 時間 {n} 分",
    liveLoss: "損失", liveOpen: "結果を開く", liveStop: "学習を停止",
    liveBatchReduced: "GPU メモリが不足したため、バッチ数を {batch} から {used} に下げました。",
    failGpuMemory: "GPU メモリが不足しました（画像サイズ {imgsz}、バッチ数 {batch}）。画像サイズ・モデル・バッチ数を小さくするか、GPU を使う他の処理を止めてください。",
    failGpuMemoryReduced: "GPU メモリが不足しました（画像サイズ {imgsz}、バッチ数 {batch} を自動で {used} まで下げた後）。画像サイズかモデルを小さくするか、GPU を使う他の処理を止めてください。",
    failPcMemory: "PC のメモリ（RAM）が不足した可能性があります。設定の「データ読み込みのワーカー数」・バッチ数・画像サイズを小さくするか、他のプログラムを閉じてください。",
    failInterrupted: "学習の途中で PC または AIKENSA Trainer が終了しました。1 エポック以上完了していれば、その重みは使用できます。",
    otherTraining: "他に実行中の学習：{list}", otherItem: "{name}（エポック {epoch} / {epochs}）", otherItemStart: "{name}（開始中）",
    startSecond: "別の学習が実行中です：{list}。\n\n同時に実行すると両方とも遅くなり、GPU メモリが足りなくなる可能性があります。この学習も開始しますか？",
    closeAsk: "AIKENSA Trainer を終了しますか？", closeTraining: "学習が実行中です。終了すると停止し、再開できません：{list}。",
    closeJobs: "実行中の処理は停止します。", closeUnsaved: "未保存の変更は破棄されます。"
  });
  const L = trainingProgressLogic;
  const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match);
  let shown = null, shownProject = "", timer = null, asking = false;
  let running = [], gpuState = "";
  const followed = new Map();  // The last run seen per task: how it ended is still shown after a visit to another task.

  /** What to know about the dataset a model was trained on, as sentences. */
  const datasetNotes = counts => {
    const missing = counts && counts.val_missing || [], against = counts && counts.lines_against || 0;
    return [missing.length ? fill(t("liveValMissing"), {names: missing.join(", ")}) : "", against ? fill(t("liveLinesAgainst"), {n: against}) : ""].filter(Boolean);
  };
  const failureText = run => {
    const known = L.failure(run);
    return known ? fill(t(known.key), known) : run.error;
  };
  const listed = trainings => trainings.map(item => {
    const label = item.project === project && window.runGroups ? window.runGroups.label(item.id) : "";
    const name = trainingFormLogic.taskName(item.project) + (label ? ` · ${label}` : "");
    return fill(t(item.epoch ? "otherItem" : "otherItemStart"), {...item, name});
  }).join(" · ");

  function setBar(bar, value) {
    if (value === null) bar.removeAttribute("value"); else { bar.max = 1; bar.value = value; }
  }

  function render() {
    const run = shownProject === project ? shown : null, box = $("trainLive");
    const others = running.filter(item => !run || item.id !== run.id);
    $("trainOthers").classList.toggle("hidden", !others.length);
    $("trainOthers").textContent = others.length ? fill(t("otherTraining"), {list: listed(others)}) : "";
    box.classList.toggle("hidden", !run);
    if (!run) return;
    const active = L.ACTIVE.includes(run.status), p = run.progress || {}, values = L.bars(run);
    const outcome = window.retrainForm ? window.retrainForm.outcome(run) : null;
    box.classList.toggle("bad", run.status === "failed" || !!outcome && !outcome.ok);
    $("trainLiveTitle").textContent = t(active ? "liveTitle" : run.status === "completed" ? "liveDone" : run.status === "stopped" ? "liveStopped" : "liveFailed");
    $("trainLiveRun").textContent = `${String(run.model || "").split(/[\\/]/).pop()} · ${run.experiment || "Default"}`;
    $("trainLiveBars").classList.toggle("hidden", !active);
    setBar($("trainLiveTotal"), values.total); setBar($("trainLiveStep"), values.step);
    $("trainLiveEpoch").textContent = values.total === null ? "" : fill(t("liveEpoch"), {...p, percent: Math.floor(100 * values.total)});
    $("trainLivePhase").textContent = fill(t("livePhase_" + L.phase(run)), p);
    const left = active ? L.remaining(p) : null, score = L.score(p), lines = [];
    if (left !== null) {
      const time = L.duration(left);
      lines.push(fill(t("liveLeft"), {time: fill(t(time.key), time)}) + " · " +
        fill(t("liveEpochTime"), {seconds: p.epoch_seconds.toFixed(p.epoch_seconds < 10 ? 1 : 0)}));
    }
    const losses = Object.entries(p.losses || {}).map(([name, value]) => `${name.replace(/_loss$/, "")} ${Number(value).toFixed(3)}`);
    if (losses.length) lines.push(`${t("liveLoss")}: ${losses.join(" · ")}`);
    if (score) lines.push(`${score.name}: ${score.value.toFixed(3)}`);
    const used = run.batch_used || p.batch_used;
    if (used && !run.error) lines.push(fill(t("liveBatchReduced"), {batch: run.batch, used}));
    lines.push(...datasetNotes(run.dataset_counts));
    if (!active && run.error) lines.push(failureText(run));
    if (outcome) lines.push(outcome.text);
    $("trainLiveDetail").textContent = lines.join("\n");
    $("trainLiveStop").classList.toggle("hidden", !active);
    $("trainLiveExport").classList.toggle("hidden", run.status !== "completed");
  }

  // Asks while the Train page is open: often during a run, now and then otherwise.
  async function poll() {
    clearTimeout(timer);
    if (!asking && scopeReady && window.workflowUI.page === "training") {
      const requested = project;
      asking = true;
      try {
        const result = await api("/runs/progress", {project: requested, run: followed.get(requested) || null});
        if (result.run) followed.set(requested, result.run.id);
        if (requested === project) {
          shown = result.run; shownProject = requested; running = result.running ? result.running.trainings : [];
          render(); followGpu();
        }
      } catch { /* The next request tries again; other parts of the page report a lost server. */ } finally { asking = false; }
    }
    const active = shown && shownProject === project && L.ACTIVE.includes(shown.status);
    clearTimeout(timer);
    timer = setTimeout(poll, active ? 1000 : 4000);
  }

  // The free GPU memory changes when a training starts, reaches its first epoch or ends.
  function followGpu(force = false) {
    const state = running.map(item => `${item.id} ${item.epoch ? 1 : 0}`).join();
    if (state === gpuState && !force) return;
    gpuState = state;
    refreshGpu().catch(() => { /* The last state stays; the refresh button reports problems. */ });
  }

  /** What the app runs in every task, asked now because polling stops outside the Train page; null without a quick answer. */
  async function ask() {
    const late = new Promise(resolve => setTimeout(() => resolve(null), 2000));
    try {
      const answer = await Promise.race([api("/runs/progress", {project: scopeReady ? project : ""}), late]);
      return answer && answer.running || null;
    } catch { return null; }
  }

  $("trainLiveOpen").onclick = () => perform(async () => {
    const run = shown;
    if (run && await navigateTo("results")) await window.runResults.open(run.id);
  });
  $("trainLiveExport").onclick = event => shown && window.runResults.exportModel(shown.id, event.currentTarget);
  $("trainLiveStop").onclick = () => perform(async () => {
    const run = shown, target = project;
    if (!run || !confirm(fill(t("runStopConfirm"), {run: $("trainLiveRun").textContent}))) return;
    await api("/runs/stop", {project: target, run: run.id});
    await poll();
  });
  const originalNavigate = window.workflowUI.navigate;
  window.workflowUI.navigate = async target => {
    try { return await originalNavigate(target); } finally {
      render();
      if (window.workflowUI.page === "training") { poll(); followGpu(true); }
    }
  };
  const originalRender = window.workflowUI.render;
  window.workflowUI.render = () => { originalRender(); render(); };
  window.trainingProgress = {
    // Shows a run that was just started, without waiting for the next question to the server.
    follow(id, model = $("trainModel").value) {
      shown = {id, status: "starting", model}; shownProject = project; followed.set(project, id);
      render(); return poll();
    },
    failureText, datasetNotes,
    /** The question before a start: another training on the same GPU is allowed, but not by accident. */
    async startQuestion() {
      const now = await ask();
      return now && now.trainings.length ? fill(t("startSecond"), {list: listed(now.trainings)}) : t("confirmTrain");
    },
    async closeQuestion() {
      const now = await ask();
      if (!now) return t("appCloseConfirm");
      return [t("closeAsk"), now.trainings.length ? fill(t("closeTraining"), {list: listed(now.trainings)}) : "", now.jobs ? t("closeJobs") : "",
        window.labelEditor && window.labelEditor.hasUnsaved() ? t("closeUnsaved") : ""].filter(Boolean).join("\n\n");
    }
  };
  translate();
  poll();
})();

if (typeof module === "object" && module.exports) module.exports = trainingProgressLogic;
