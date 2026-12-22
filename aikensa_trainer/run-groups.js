/* Results grouped by sub-project: tabs, a compact comparison table and an overlay chart.
   A sub-project is a named group of runs that share one task's images and labels. */
const runGroupsText = {
  en: {
    groupTitle: "Sub-projects", groupAll: "All runs", groupNew: "New sub-project",
    groupHelp: "Keep runs you want to compare together, for example one sub-project per idea. Every sub-project uses this task's images and labels.",
    groupNamePlaceholder: "Name, e.g. Box margin 8%", groupCreate: "Create", groupCancel: "Cancel",
    groupCreated: "Sub-project created: {name}", groupEmpty: "No runs in this sub-project yet. Choose it on the Train page and start training.",
    groupRun: "Run {number}", groupColumnRun: "Run", groupColumnGroup: "Sub-project", groupColumnSettings: "Settings",
    groupColumnActions: "Actions", groupCompare: "Compare", groupSelectRun: "Compare {run}",
    groupCompareTitle: "Compare runs", groupCompareNone: "Tick runs that have results to draw them together.",
    groupMetric: "Metric", groupBest: "Best in this view", groupMove: "Move to…", groupMoved: "Moved {run} to {name}",
    groupEpochs: "{value} epochs", groupSize: "{value} px", groupBatch: "batch {value}", groupMargin: "box margin {value}%",
    groupAug: "{value} augmentation", groupLast: "last {value}", groupLoading: "Loading curves…",
    trainExperiment: "Sub-project", trainExperimentNew: "+ New sub-project…", summaryExperiment: "→ {name}",
    trainExperimentPending: "Create the new sub-project or cancel it before starting training.",
    runStop: "Stop", runStopHelp: "Stop this training now",
    runStopConfirm: "Stop {run}?\n\nTraining ends now and cannot be resumed. Weights saved by the last finished epoch can still be used.",
    runStopped: "Stopped {run}", runStopLate: "{run} had already finished",
    runDelete: "Delete", runDeleteHelp: "Delete this run permanently",
    runDeleteConfirm: "Permanently delete {run}?\n\nID: {id}\n\nIts weights, metrics, logs, prepared dataset copy and predictions are deleted and cannot be recovered. The task's images and labels are kept.",
    runDeleteImportedConfirm: "Remove {run} from this task?\n\nID: {id}\n\nPredictions made here are deleted and cannot be recovered. The original run folder you imported is kept:\n{folder}",
    runDeleted: "Deleted {run}"
  },
  ja: {
    groupTitle: "サブプロジェクト", groupAll: "すべての学習", groupNew: "新しいサブプロジェクト",
    groupHelp: "比較したい学習をまとめます (例: アイデアごとに 1 つ)。どのサブプロジェクトも、このタスクの画像とラベルを使います。",
    groupNamePlaceholder: "名前 (例: 枠の余白 8%)", groupCreate: "作成", groupCancel: "キャンセル",
    groupCreated: "サブプロジェクトを作成しました: {name}", groupEmpty: "このサブプロジェクトにはまだ学習がありません。学習ページで選んで学習を開始してください。",
    groupRun: "学習 {number}", groupColumnRun: "学習", groupColumnGroup: "サブプロジェクト", groupColumnSettings: "設定",
    groupColumnActions: "操作", groupCompare: "比較", groupSelectRun: "{run} を比較",
    groupCompareTitle: "学習の比較", groupCompareNone: "結果のある学習にチェックを入れると、重ねて表示します。",
    groupMetric: "指標", groupBest: "この表示で最良", groupMove: "移動…", groupMoved: "{run} を {name} に移動しました",
    groupEpochs: "{value} エポック", groupSize: "{value} px", groupBatch: "バッチ {value}", groupMargin: "枠の余白 {value}%",
    groupAug: "データ拡張: {value}", groupLast: "最終 {value}", groupLoading: "曲線を読み込み中…",
    trainExperiment: "サブプロジェクト", trainExperimentNew: "+ 新しいサブプロジェクト…", summaryExperiment: "→ {name}",
    trainExperimentPending: "学習を開始する前に、新しいサブプロジェクトを作成するかキャンセルしてください。",
    runStop: "停止", runStopHelp: "この学習を今すぐ停止します",
    runStopConfirm: "{run} を停止しますか?\n\n学習はすぐに終了し、再開できません。最後に完了したエポックまでに保存された重みは使用できます。",
    runStopped: "{run} を停止しました", runStopLate: "{run} はすでに終了していました",
    runDelete: "削除", runDeleteHelp: "この学習を完全に削除します",
    runDeleteConfirm: "{run} を完全に削除しますか?\n\nID: {id}\n\n重み、指標、ログ、準備済みデータセットのコピー、予測結果が削除され、元に戻せません。タスクの画像とラベルは残ります。",
    runDeleteImportedConfirm: "{run} をこのタスクから削除しますか?\n\nID: {id}\n\nここで行った予測結果は削除され、元に戻せません。取り込み元の学習フォルダーは残ります:\n{folder}",
    runDeleted: "{run} を削除しました"
  }
};

const runGroupsLogic = (() => {
  const DEFAULT = "Default", ALL = "*";
  const ACTIVE = new Set(["starting", "preparing", "running"]);
  const METRICS = {
    detect: [["metrics/precision(B)", "metricPrecision"], ["metrics/recall(B)", "metricRecall"],
      ["metrics/mAP50(B)", "metricMap50"], ["metrics/mAP50-95(B)", "metricMap5095"]],
    pose: [["metrics/mAP50(P)", "metricPoseMap50"], ["metrics/mAP50-95(P)", "metricPoseMap5095"],
      ["metrics/mAP50(B)", "metricMap50"], ["metrics/mAP50-95(B)", "metricMap5095"]],
    classify: [["metrics/accuracy_top1", "metricTop1"], ["metrics/accuracy_top5", "metricTop5"]]
  };
  const HEADLINE = {detect: "metrics/mAP50-95(B)", pose: "metrics/mAP50-95(P)", classify: "metrics/accuracy_top1"};
  // Distinguishable on dark and light backgrounds.
  const COLORS = ["#3a9fd6", "#e8833a", "#4caf6a", "#d64f6b", "#9b6fd6", "#c9a227", "#2bb5a3", "#d66fb0", "#7f8c99", "#5c7cfa", "#a1662f", "#64a338"];
  const fold = name => String(name).toLocaleLowerCase();
  const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match);

  /** Sub-projects in server order, then names only known from runs; every run lands in exactly one group. */
  function groups(runs, experiments) {
    const list = [];
    const find = name => list.find(group => fold(group.name) === fold(name));
    for (const item of experiments || []) if (item && item.name && !find(item.name)) list.push({name: item.name, runs: []});
    for (const run of runs || []) {
      const name = run.experiment || DEFAULT;
      let group = find(name);
      if (!group) list.push(group = {name, runs: []});
      group.runs.push(run);
    }
    if (!list.length) list.push({name: DEFAULT, runs: []});
    return list;
  }

  /** Start time from the job, else from the UTC time its id starts with; imported runs have neither and come last. */
  function startTime(run) {
    const created = Date.parse(run.created || "");
    if (Number.isFinite(created)) return created;
    const id = String(run.id).match(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)/);
    return id ? Date.UTC(+id[1], id[2] - 1, +id[3], +id[4], +id[5], +id[6]) : null;
  }

  /** "Run N" counts runs of one group from the oldest. */
  function numbers(runs) {
    const at = run => startTime(run) ?? Number.MAX_SAFE_INTEGER;
    const order = [...runs].sort((a, b) => at(a) - at(b) || String(a.id).localeCompare(String(b.id)));
    return new Map(order.map((run, index) => [run.id, index + 1]));
  }

  function columns(runs, fallbackTask) {
    const tasks = [...new Set((runs || []).map(run => run.task).filter(task => METRICS[task]))];
    if (!tasks.length && METRICS[fallbackTask]) tasks.push(fallbackTask);
    const seen = new Set(), result = [];
    for (const task of tasks) for (const [key, label] of METRICS[task]) if (!seen.has(key)) { seen.add(key); result.push([key, label]); }
    return result;
  }

  function value(run, key) {
    const number = Number(run && run.metrics && run.metrics[key]);
    return run && run.metrics && run.metrics[key] !== undefined && run.metrics[key] !== "" && Number.isFinite(number) ? number : null;
  }

  /** Highest value per metric column among finished runs; ties are all marked. */
  function best(runs, cols) {
    const result = {};
    for (const [key] of cols) {
      let top = null;
      for (const run of runs) {
        if (ACTIVE.has(run.status)) continue;
        const current = value(run, key);
        if (current !== null && (top === null || current > top)) top = current;
      }
      result[key] = top;
    }
    return result;
  }

  /** Newest runs that have any results, up to the limit, are compared by default. */
  function defaultSelection(runs, limit = 5) {
    return runs.filter(run => run.metrics && Object.keys(run.metrics).some(key => key.startsWith("metrics/"))).slice(0, limit).map(run => run.id);
  }

  function series(history, key) {
    if (!history || !Array.isArray(history.columns)) return [];
    const index = history.columns.indexOf(key), epoch = history.columns.indexOf("epoch");
    if (index < 0) return [];
    return history.rows.map((row, position) => ({x: epoch >= 0 && Number.isFinite(row[epoch]) ? row[epoch] : position + 1, y: row[index]}))
      .filter(point => typeof point.y === "number" && Number.isFinite(point.y));
  }

  function extent(lines) {
    const points = lines.flatMap(line => line.points);
    if (!points.length) return null;
    const xs = points.map(point => point.x), ys = points.map(point => point.y);
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (y0 === y1) { y0 -= 0.5; y1 += 0.5; }
    const pad = (y1 - y0) * 0.06, low = Math.min(...ys), high = Math.max(...ys);
    // Metrics are 0-1 fractions, so the padding must not suggest values outside that range.
    return {x0: Math.min(...xs), x1: Math.max(...xs), y0: low >= 0 ? Math.max(0, y0 - pad) : y0 - pad, y1: high <= 1 ? Math.min(1, y1 + pad) : y1 + pad};
  }

  /** Only an open workspace whose list is not loaded needs a request; otherwise redraw -> load -> redraw never ends. */
  const needsExperiments = (ready, project, loaded) => Boolean(ready && project && loaded !== project);

  /** Finished runs are fetched once; an active run's curve is refreshed at most every 15 seconds. */
  const needsHistory = (run, cached, now) => !cached || (ACTIVE.has(run.status) && now - cached.at > 15000);

  function settings(run, t) {
    const parts = [];
    if (run.epochs) parts.push(fill(t("groupEpochs"), {value: run.epochs}));
    if (run.imgsz) parts.push(fill(t("groupSize"), {value: run.imgsz}));
    if (run.batch) parts.push(fill(t("groupBatch"), {value: run.batch}));
    const padding = run.labeled && Number(run.labeled.box_padding);
    if (run.task === "pose" && Number.isFinite(padding)) parts.push(fill(t("groupMargin"), {value: +(padding * 100).toFixed(2)}));
    if (run.augmentation_preset) parts.push(fill(t("groupAug"), {value: t("augPreset_" + run.augmentation_preset)}));
    return parts.join(" · ");
  }

  return {DEFAULT, ALL, ACTIVE, METRICS, HEADLINE, COLORS, fill, groups, startTime, numbers, columns, value, best, defaultSelection,
    series, extent, settings, fold, needsExperiments, needsHistory};
})();

if (typeof document !== "undefined" && typeof text !== "undefined") (() => {
  Object.assign(text.en, runGroupsText.en);
  Object.assign(text.ja, runGroupsText.ja);
  const L = runGroupsLogic;
  const state = {project: null, experiments: [], runs: [], runsProject: null, selected: new Map(), histories: new Map(),
    metric: null, creating: false, draft: "", loading: null, chartRequest: 0};

  function el(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node[key] = value;
      else if (key === "checked" || key === "selected" || key === "disabled" || key === "value") node[key] = value;
      else node.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat()) if (child !== null && child !== undefined && child !== false) node.append(child);
    return node;
  }
  const svg = (tag, attributes = {}) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  };
  const storageKey = () => `aikensa-experiment:${project}`;
  const task = () => (currentWorkflow && currentWorkflow.task) || $("trainTask").value;

  function current(list) {
    const saved = localStorage.getItem(storageKey()) || L.DEFAULT;
    if (saved === L.ALL && list.length > 1) return L.ALL;
    const match = list.find(group => L.fold(group.name) === L.fold(saved));
    return match ? match.name : list[0].name;
  }
  // Redraw through renderRuns so run-results.js adds its View results buttons to the new rows.
  const redraw = () => (window.renderRuns ? window.renderRuns(knownRuns()) : draw());
  function choose(name) {
    localStorage.setItem(storageKey(), name);
    redraw();
    fillTrainSelect();
  }

  async function loadExperiments(force = false) {
    if (!scopeReady || !project) { state.project = null; state.experiments = []; return; }
    if (!force && state.project === project) return;
    const requested = project;
    if (!force && state.loading && state.loading.project === requested) return state.loading.promise;
    const promise = api("/experiments/list", {project: requested}).then(result => {
      if (project !== requested) return;
      state.project = requested;
      state.experiments = result.experiments || [];
    }).finally(() => { if (state.loading && state.loading.promise === promise) state.loading = null; });
    state.loading = {project: requested, promise};
    return promise;
  }

  async function createExperiment(name) {
    requireProject();
    const result = await api("/experiments/create", {project, name});
    state.project = project;
    state.experiments = result.experiments || [];
    state.creating = false; state.draft = "";
    toast(L.fill(t("groupCreated"), {name: result.name}));
    choose(result.name);
    return result.name;
  }

  function knownRuns() { return state.runsProject === project ? state.runs : []; }
  function groupList() { return L.groups(knownRuns(), state.project === project ? state.experiments : []); }
  /** "Run N" within each run's own sub-project. */
  function runNumbers() {
    const numbers = new Map();
    for (const group of groupList()) for (const [id, number] of L.numbers(group.runs)) numbers.set(id, number);
    return numbers;
  }
  const runLabel = (run, numbers) => L.fill(t("groupRun"), {number: numbers.get(run.id) || "?"});

  // ---- Results: tabs, table and chart ----
  function render(runs) {
    state.runs = Array.isArray(runs) ? runs : [];
    state.runsProject = project;
    if (L.needsExperiments(scopeReady, project, state.project)) {
      loadExperiments().then(() => { redraw(); fillTrainSelect(); }).catch(() => {});
    }
    draw();
  }

  function draw() {
    if (!$("runGroupBar")) return;
    const list = groupList();
    const active = current(list);
    const shown = active === L.ALL ? knownRuns() : (list.find(group => group.name === active) || list[0]).runs;
    drawTabs(list, active);
    drawTable(shown, active === L.ALL, list);
    drawCompare(shown);
  }

  function drawTabs(list, active) {
    const tabs = list.map(group => el("button", {type: "button", class: "chip group-tab", "aria-pressed": String(group.name === active),
      onclick: () => choose(group.name)}, el("span", {text: group.name}), el("span", {class: "group-count", text: String(group.runs.length)})));
    if (list.length > 1) tabs.push(el("button", {type: "button", class: "chip group-tab group-all", "aria-pressed": String(active === L.ALL),
      onclick: () => choose(L.ALL)}, el("span", {text: t("groupAll")}), el("span", {class: "group-count", text: String(knownRuns().length)})));
    const creator = state.creating
      ? el("form", {class: "group-create", onsubmit: event => { event.preventDefault(); perform(() => createExperiment(state.draft)); }},
        el("input", {id: "groupName", "aria-label": t("groupNew"), placeholder: t("groupNamePlaceholder"), maxlength: "60", value: state.draft,
          oninput: event => { state.draft = event.target.value; }}),
        el("button", {class: "btn primary", type: "submit", text: t("groupCreate")}),
        el("button", {class: "btn", type: "button", text: t("groupCancel"), onclick: () => { state.creating = false; redraw(); }}))
      : el("button", {type: "button", class: "btn group-new", disabled: !scopeReady, onclick: () => { state.creating = true; redraw(); $("groupName").focus(); }},
        el("span", {text: "+ " + t("groupNew")}));
    $("runGroupBar").replaceChildren(
      el("div", {class: "group-head"}, el("h3", {text: currentWorkflow ? `${currentWorkflow.name} · ${t("groupTitle")}` : t("groupTitle")}), el("p", {class: "small muted", text: t("groupHelp")})),
      el("div", {class: "group-tabs", role: "group", "aria-label": t("groupTitle")}, tabs, creator));
  }

  function statusCell(run) {
    const view = window.trainingForm, cell = el("td", {class: "run-state"});
    cell.append(el("span", {class: `run-status run-${run.status || "unknown"}`, text: view ? view.statusLabel(run.status) : (run.status || "—")}));
    const progress = view ? view.runProgress(run) : null;
    if (progress) {
      const bar = el("progress", {class: "run-progress", max: String(progress.total)});
      bar.value = progress.done;
      cell.append(bar, el("small", {text: `${t("epochs")} ${progress.done} / ${progress.total}`}));
    }
    if (run.status === "failed" && run.error) {
      cell.append(el("small", {class: "run-error", title: run.error, text: run.error.length > 160 ? run.error.slice(0, 157) + "…" : run.error}));
    }
    return cell;
  }

  function drawTable(runs, showGroup, list) {
    const cols = L.columns(runs, task()), top = L.best(runs, cols), numbers = runNumbers();
    const selected = selection(runs);
    $("runsHead").replaceChildren(el("tr", {},
      el("th", {class: "run-pick", text: t("groupCompare")}), el("th", {text: t("groupColumnRun")}),
      showGroup ? el("th", {text: t("groupColumnGroup")}) : null,
      el("th", {text: t("status")}), el("th", {text: t("model")}), el("th", {text: t("groupColumnSettings")}),
      cols.map(([key, label]) => el("th", {class: "num", title: key, text: t(label)})),
      el("th", {text: t("groupColumnActions")})));
    const body = $("runsBody");
    body.replaceChildren();
    for (const run of runs) {
      const name = runLabel(run, numbers);
      const started = L.startTime(run);
      const row = el("tr", {"data-run": run.id},
        el("td", {class: "run-pick"}, el("input", {type: "checkbox", "aria-label": L.fill(t("groupSelectRun"), {run: name}), checked: selected.has(run.id),
          onchange: event => { toggle(run.id, event.target.checked); drawCompare(runs); }})),
        el("td", {class: "run-name", title: run.id}, el("strong", {text: name}),
          el("small", {text: started === null ? run.id : new Date(started).toLocaleString()})),
        showGroup ? el("td", {text: run.experiment || L.DEFAULT}) : null,
        statusCell(run),
        el("td", {class: "run-model", text: run.model ? String(run.model).split(/[\\/]/).pop() : "—"}),
        el("td", {class: "small run-settings", text: L.settings(run, t) || "—"}),
        cols.map(([key]) => {
          const current = L.value(run, key), isBest = current !== null && top[key] !== null && current === top[key] && !L.ACTIVE.has(run.status) && runs.length > 1;
          return el("td", {class: "num" + (isBest ? " metric-best" : ""), title: isBest ? t("groupBest") : undefined, text: current === null ? "—" : current.toFixed(3)});
        }),
        actionsCell(run, list));
      body.append(row);
    }
    const empty = !runs.length;
    $("emptyRuns").classList.toggle("hidden", !empty);
    const message = $("emptyRuns").querySelector("p");
    if (message) message.textContent = scopeReady ? t("groupEmpty") : t("noRuns");
  }

  function actionsCell(run, list) {
    const cell = el("td", {class: "run-actions"});
    if (run.best) cell.append(el("button", {class: "btn", type: "button", text: t("use"), title: run.best, onclick: () => {
      for (const id of ["trainModel", "cropModel", "autoModel"]) $(id).value = run.best;
      if (window.retrainForm) window.retrainForm.off();
      toast(`${t("useWeightsDone")}\n${run.best}`);
    }}));
    cell.append(el("button", {class: "btn", type: "button", text: t("log"), onclick: () => {
      $("runLog").textContent = run.error || run.log_tail || "—";
      $("runLog").classList.remove("hidden");
    }}));
    const others = list.filter(group => L.fold(group.name) !== L.fold(run.experiment || L.DEFAULT));
    if (others.length && !L.ACTIVE.has(run.status) && run.status !== "unreadable") {
      cell.append(el("select", {class: "run-move", "aria-label": t("groupMove"), title: t("groupMove"), onchange: event => {
        const target = event.target.value;
        if (!target) return;
        perform(async () => {
          const before = runLabel(run, runNumbers());
          await api("/runs/experiment", {project, run: run.id, experiment: target});
          await loadExperiments(true);
          await refreshRuns();
          toast(L.fill(t("groupMoved"), {run: before, name: target}));
        });
      }}, el("option", {value: "", text: t("groupMove")}), others.map(group => el("option", {value: group.name, text: group.name}))));
    }
    cell.append(L.ACTIVE.has(run.status)
      ? el("button", {class: "btn danger", type: "button", text: t("runStop"), title: t("runStopHelp"), onclick: () => stopRun(run.id)})
      : el("button", {class: "btn danger", type: "button", text: t("runDelete"), title: t("runDeleteHelp"), onclick: () => deleteRun(run)}));
    return cell;
  }

  function stopRun(id) {
    const name = label(id), target = project;
    if (!confirm(L.fill(t("runStopConfirm"), {run: name}))) return;
    return perform(async () => {
      try {
        const result = await api("/runs/stop", {project: target, run: id});
        toast(L.fill(t(result.status === "stopped" ? "runStopped" : "runStopLate"), {run: name}));
      } finally {
        state.histories.delete(`${target}|${id}`);
        if (project === target) await refreshRuns();
      }
    });
  }

  function deleteRun(run) {
    const name = label(run.id), target = project;
    const question = run.external_output ? "runDeleteImportedConfirm" : "runDeleteConfirm";
    if (!confirm(L.fill(t(question), {run: name, id: run.id, folder: run.external_output}))) return;
    return perform(async () => {
      try {
        await api("/runs/delete", {project: target, run: run.id});
        state.histories.delete(`${target}|${run.id}`);
        // Do not leave the deleted weights selected elsewhere.
        if (run.best && !run.external_output) {
          if ($("trainModel").value === run.best) updateModel();
          for (const field of ["cropModel", "autoModel"]) if ($(field).value === run.best) $(field).value = "";
        }
        toast(L.fill(t("runDeleted"), {run: name}));
      } finally {
        if (project === target) { await loadExperiments(true); await refreshRuns(); }
      }
    });
  }

  // ---- Comparison chart ----
  function selectionKey() { return `${project}|${current(groupList())}`; }
  function selection(runs) {
    const key = selectionKey();
    if (!state.selected.has(key)) state.selected.set(key, new Set(L.defaultSelection(runs)));
    const set = state.selected.get(key), ids = new Set(runs.map(run => run.id));
    for (const id of [...set]) if (!ids.has(id)) set.delete(id);
    return set;
  }
  function toggle(id, on) {
    const set = state.selected.get(selectionKey()) || new Set();
    if (on) set.add(id); else set.delete(id);
    state.selected.set(selectionKey(), set);
  }

  function drawCompare(runs) {
    const root = $("runCompare");
    if (!root) return;
    // Every draw supersedes earlier requests, so a late answer cannot redraw another sub-project's runs.
    const request = ++state.chartRequest;
    const chosen = runs.filter(run => selection(runs).has(run.id)).slice(0, 12);
    const cols = L.columns(runs, task());
    if (!runs.length || !cols.length) { root.classList.add("hidden"); root.replaceChildren(); return; }
    if (!state.metric || !cols.some(([key]) => key === state.metric)) {
      const preferred = L.HEADLINE[task()];
      state.metric = cols.some(([key]) => key === preferred) ? preferred : cols[0][0];
    }
    root.classList.remove("hidden");
    const head = el("div", {class: "run-block-head"}, el("h3", {text: t("groupCompareTitle")}),
      el("label", {class: "compare-metric"}, el("span", {text: t("groupMetric")}),
        el("select", {id: "compareMetric", onchange: event => { state.metric = event.target.value; drawCompare(runs); }},
          cols.map(([key, label]) => el("option", {value: key, text: t(label), selected: key === state.metric})))));
    const chart = el("div", {class: "run-chart compare-chart", id: "compareChart"});
    const legend = el("ul", {class: "compare-legend"});
    root.replaceChildren(head, chart, legend);
    if (!chosen.length) { chart.append(el("p", {class: "small muted", text: t("groupCompareNone")})); return; }
    const now = Date.now();
    const missing = chosen.filter(run => L.needsHistory(run, state.histories.get(`${project}|${run.id}`), now)).map(run => run.id);
    if (missing.length) {
      chart.append(el("p", {class: "small muted", text: t("groupLoading")}));
      const requested = project;
      api("/runs/histories", {project: requested, runs: missing}).then(result => {
        if (project !== requested) return;
        const at = Date.now();
        for (const [id, history] of Object.entries(result.histories || {})) state.histories.set(`${requested}|${id}`, {history, at});
        if (request === state.chartRequest) drawCompare(runs);
      }).catch(error => { if (request === state.chartRequest) chart.replaceChildren(el("p", {class: "small warning", text: `${t("error")}: ${error.message}`})); });
      return;
    }
    const numbers = runNumbers(), all = current(groupList()) === L.ALL;
    const lines = chosen.map(run => {
      const index = runs.indexOf(run);
      const label = runLabel(run, numbers) + (all ? ` · ${run.experiment || L.DEFAULT}` : "");
      return {run, label, color: L.COLORS[index % L.COLORS.length], points: L.series((state.histories.get(`${project}|${run.id}`) || {}).history, state.metric)};
    }).filter(line => line.points.length);
    const box = L.extent(lines);
    if (!box) { chart.append(el("p", {class: "small muted", text: t("groupCompareNone")})); return; }
    const W = 760, H = 260, pad = {l: 48, r: 14, t: 12, b: 28};
    const sx = x => pad.l + (box.x1 === box.x0 ? 0.5 : (x - box.x0) / (box.x1 - box.x0)) * (W - pad.l - pad.r);
    const sy = y => H - pad.b - (y - box.y0) / (box.y1 - box.y0) * (H - pad.t - pad.b);
    const root2 = svg("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": t("groupCompareTitle")});
    for (let i = 0; i <= 4; i++) {
      const value = box.y0 + (box.y1 - box.y0) * i / 4, y = sy(value);
      root2.append(svg("line", {x1: pad.l, x2: W - pad.r, y1: y, y2: y, class: "chart-grid"}));
      const label = svg("text", {x: pad.l - 6, y: y + 4, "text-anchor": "end", class: "chart-label"}); label.textContent = value.toFixed(3); root2.append(label);
    }
    const first = svg("text", {x: pad.l, y: H - 8, class: "chart-label"}); first.textContent = `${t("chartEpoch")} ${box.x0}`; root2.append(first);
    const last = svg("text", {x: W - pad.r, y: H - 8, "text-anchor": "end", class: "chart-label"}); last.textContent = String(box.x1); root2.append(last);
    for (const line of lines) {
      const path = svg("polyline", {points: line.points.map(point => `${sx(point.x)},${sy(point.y)}`).join(" "), fill: "none", stroke: line.color, "stroke-width": 2});
      const title = svg("title"); title.textContent = line.label; path.append(title);
      root2.append(path);
      const end = line.points[line.points.length - 1];
      root2.append(svg("circle", {cx: sx(end.x), cy: sy(end.y), r: 3, fill: line.color}));
      legend.append(el("li", {}, el("span", {class: "compare-swatch", style: `background:${line.color}`}),
        el("span", {text: line.label}), el("small", {text: L.fill(t("groupLast"), {value: end.y.toFixed(3)})})));
    }
    chart.append(root2);
  }

  // ---- Train page: which sub-project a new run goes into ----
  function fillTrainSelect() {
    const select = $("trainExperiment");
    // Leave the list alone while a new name is being typed.
    if (!select || !$("trainExperimentCreate").classList.contains("hidden")) return;
    const list = groupList();
    const active = current(list), target = active === L.ALL ? list[0].name : active;
    select.replaceChildren(...list.map(group => el("option", {value: group.name, text: group.name, selected: group.name === target})),
      el("option", {value: "__new", text: t("trainExperimentNew")}));
    select.value = target;
    select.disabled = !scopeReady;
    if (typeof updateRisk === "function") updateRisk();
  }
  function trainTarget() {
    const select = $("trainExperiment");
    return select && select.value && select.value !== "__new" ? select.value : L.DEFAULT;
  }
  const pending = () => !$("trainExperimentCreate").classList.contains("hidden");
  $("trainExperiment").onchange = () => {
    if ($("trainExperiment").value === "__new") {
      $("trainExperimentCreate").classList.remove("hidden");
      $("trainExperimentName").value = "";
      $("trainExperimentName").focus();
      return;
    }
    $("trainExperimentCreate").classList.add("hidden");
    localStorage.setItem(storageKey(), $("trainExperiment").value);
    if (typeof updateRisk === "function") updateRisk();
  };
  const saveTrainExperiment = () => {
    perform(async () => {
      const name = await createExperiment($("trainExperimentName").value);
      $("trainExperimentCreate").classList.add("hidden");
      fillTrainSelect();
      $("trainExperiment").value = name;
    });
  };
  $("trainExperimentSave").onclick = saveTrainExperiment;
  $("trainExperimentName").onkeydown = event => {
    if (event.key === "Enter") { event.preventDefault(); saveTrainExperiment(); }
    if (event.key === "Escape") $("trainExperimentCancel").click();
  };
  $("trainExperimentCancel").onclick = () => { $("trainExperimentCreate").classList.add("hidden"); fillTrainSelect(); };

  // Scope changes: reload sub-projects for the newly selected task.
  const originalRender = window.workflowUI && window.workflowUI.render;
  if (originalRender) window.workflowUI.render = () => {
    originalRender();
    if (L.needsExperiments(scopeReady, project, state.project)) loadExperiments().then(fillTrainSelect).catch(() => {});
    else fillTrainSelect();
  };
  const originalTranslate = translate;
  window.translate = () => { originalTranslate(); redraw(); fillTrainSelect(); };

  /** The table's name for a run, e.g. "Run 2 · Baseline"; empty when the run is not listed. */
  function label(id) {
    const run = knownRuns().find(item => item.id === id);
    return run ? `${runLabel(run, runNumbers())} · ${run.experiment || L.DEFAULT}` : "";
  }

  window.runGroups = {render, trainTarget, pending, label, stop: stopRun};
})();

if (typeof module !== "undefined") module.exports = runGroupsLogic;
