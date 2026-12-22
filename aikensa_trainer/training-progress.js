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

  return {ACTIVE, bars, remaining, duration, phase, score};
})();

if (typeof document !== "undefined") (() => {
  Object.assign(text.en, {
    liveTitle: "Training now", liveDone: "Training finished", liveStopped: "Training stopped", liveFailed: "Training failed",
    livePhase_starting: "Starting…", livePhase_preparing: "Preparing the dataset…", livePhase_loading: "Loading the model and images…",
    livePhase_training: "Training: batch {batch} of {batches}", livePhase_validating: "Checking validation images: {batch} of {batches}",
    livePhase_finishing: "Saving the results…", liveEpoch: "Epoch {epoch} of {epochs} · {percent}%",
    liveLeft: "About {time} left", liveEpochTime: "{seconds} s per epoch", liveSeconds: "{n} s", liveMinutes: "{n} min", liveHours: "{h} h {n} min",
    liveLoss: "Loss", liveOpen: "Open results", liveStop: "Stop training"
  });
  Object.assign(text.ja, {
    liveTitle: "学習中", liveDone: "学習が完了しました", liveStopped: "学習を停止しました", liveFailed: "学習に失敗しました",
    livePhase_starting: "開始しています…", livePhase_preparing: "データセットを準備中…", livePhase_loading: "モデルと画像を読み込み中…",
    livePhase_training: "学習：バッチ {batch} / {batches}", livePhase_validating: "検証画像を確認中：{batch} / {batches}",
    livePhase_finishing: "結果を保存中…", liveEpoch: "エポック {epoch} / {epochs} · {percent}%",
    liveLeft: "残り約 {time}", liveEpochTime: "1 エポック {seconds} 秒", liveSeconds: "{n} 秒", liveMinutes: "{n} 分", liveHours: "{h} 時間 {n} 分",
    liveLoss: "損失", liveOpen: "結果を開く", liveStop: "学習を停止"
  });
  const L = trainingProgressLogic;
  const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match);
  let shown = null, shownProject = "", timer = null, asking = false;

  function setBar(bar, value) {
    if (value === null) bar.removeAttribute("value"); else { bar.max = 1; bar.value = value; }
  }

  function render() {
    const run = shownProject === project ? shown : null, box = $("trainLive");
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
    if (!active && run.error) lines.push(run.error);
    if (outcome) lines.push(outcome.text);
    $("trainLiveDetail").textContent = lines.join("\n");
    $("trainLiveStop").classList.toggle("hidden", !active);
  }

  // Asks while the Train page is open: often during a run, now and then otherwise.
  async function poll() {
    clearTimeout(timer);
    if (!asking && scopeReady && window.workflowUI.page === "training") {
      const requested = project;
      asking = true;
      try {
        const result = await api("/runs/progress", {project: requested, run: shownProject === requested && shown ? shown.id : null});
        if (requested === project) { shown = result.run; shownProject = requested; render(); }
      } catch { /* The next request tries again; other parts of the page report a lost server. */ } finally { asking = false; }
    }
    const active = shown && shownProject === project && L.ACTIVE.includes(shown.status);
    clearTimeout(timer);
    timer = setTimeout(poll, active ? 1000 : 4000);
  }

  $("trainLiveOpen").onclick = () => perform(() => navigateTo("results"));
  $("trainLiveStop").onclick = () => perform(async () => {
    const run = shown, target = project;
    if (!run || !confirm(fill(t("runStopConfirm"), {run: $("trainLiveRun").textContent}))) return;
    await api("/runs/stop", {project: target, run: run.id});
    await poll();
  });
  const originalNavigate = window.workflowUI.navigate;
  window.workflowUI.navigate = async target => {
    try { return await originalNavigate(target); } finally { render(); if (window.workflowUI.page === "training") poll(); }
  };
  const originalRender = window.workflowUI.render;
  window.workflowUI.render = () => { originalRender(); render(); };
  window.trainingProgress = {
    // Shows a run that was just started, without waiting for the next question to the server.
    follow(id) { shown = {id, status: "starting", model: $("trainModel").value}; shownProject = project; render(); return poll(); }
  };
  translate();
  poll();
})();

if (typeof module === "object" && module.exports) module.exports = trainingProgressLogic;
