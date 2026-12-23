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
    groupMetric: "Metric", groupBest: "Best in this view", groupMove: "Move to sub-project", groupMoved: "Moved {run} to {name}",
    groupEpochs: "{value} epochs", groupSize: "{value} px", groupBatch: "batch {value}", groupBatchLess: " (GPU memory)", groupTile: "tiles {value} px", groupMargin: "box margin {value}%",
    groupAug: "{value} augmentation", groupLast: "last {value}", groupLoading: "Loading curves…",
    trainExperiment: "Sub-project", trainExperimentNew: "+ New sub-project…", summaryExperiment: "→ {name}",
    trainExperimentPending: "Create the new sub-project or cancel it before starting training.",
    runRetrain: "Retrain this model", runRetrainDone: "Training starts from {run}. Check the classes, then start.",
    runSuggest: "Use for label suggestions", runSuggestDone: "{run} is now used for label suggestions and detector crops.",
    runMore: "More actions", runLogOpen: "Show log", runLogTitle: "Training log", runLogEmpty: "This run has no log.", runDeleteOpen: "Delete…",
    runStop: "Stop", runStopHelp: "Stop this training now",
    runStopConfirm: "Stop {run}?\n\nTraining ends now and cannot be resumed. Weights saved by the last finished epoch can still be used.",
    runStopped: "Stopped {run}", runStopLate: "{run} had already finished",
    runDeleteConfirm: "Permanently delete this run?\n\n{run}\n\nIts weights, metrics, logs, prepared dataset copy and predictions are deleted and cannot be recovered. The task's images and labels are kept.",
    runDeleteImportedConfirm: "Remove this run from the task?\n\n{run}\n\nPredictions made here are deleted and cannot be recovered. The original run folder you imported is kept:\n{folder}",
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
    groupMetric: "指標", groupBest: "この表示で最良", groupMove: "サブプロジェクトへ移動", groupMoved: "{run} を {name} に移動しました",
    groupEpochs: "{value} エポック", groupSize: "{value} px", groupBatch: "バッチ {value}", groupBatchLess: "（GPU メモリ）", groupTile: "タイル {value} px", groupMargin: "枠の余白 {value}%",
    groupAug: "データ拡張: {value}", groupLast: "最終 {value}", groupLoading: "曲線を読み込み中…",
    trainExperiment: "サブプロジェクト", trainExperimentNew: "+ 新しいサブプロジェクト…", summaryExperiment: "→ {name}",
    trainExperimentPending: "学習を開始する前に、新しいサブプロジェクトを作成するかキャンセルしてください。",
    runRetrain: "このモデルを再学習", runRetrainDone: "{run} から学習を始めます。クラスを確認して開始してください。",
    runSuggest: "ラベル候補の生成に使う", runSuggestDone: "{run} をラベル候補と検出切り出しに使用します。",
    runMore: "その他の操作", runLogOpen: "ログを表示", runLogTitle: "学習ログ", runLogEmpty: "この学習にはログがありません。", runDeleteOpen: "削除…",
    runStop: "停止", runStopHelp: "この学習を今すぐ停止します",
    runStopConfirm: "{run} を停止しますか?\n\n学習はすぐに終了し、再開できません。最後に完了したエポックまでに保存された重みは使用できます。",
    runStopped: "{run} を停止しました", runStopLate: "{run} はすでに終了していました",
    runDeleteConfirm: "この学習を完全に削除しますか?\n\n{run}\n\n重み、指標、ログ、準備済みデータセットのコピー、予測結果が削除され、元に戻せません。タスクの画像とラベルは残ります。",
    runDeleteImportedConfirm: "この学習をタスクから削除しますか?\n\n{run}\n\nここで行った予測結果は削除され、元に戻せません。取り込み元の学習フォルダーは残ります:\n{folder}",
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

  /** Something to look at: results so far, or a training that is running. */
  const viewable = run => Boolean(run.best || run.last || run.metrics || ACTIVE.has(run.status));
  /** A finished model. While training, last.pt is written again after every epoch. */
  const exportable = run => Boolean((run.last || run.best) && !ACTIVE.has(run.status));

  /** Only an open workspace whose list is not loaded needs a request; otherwise redraw -> load -> redraw never ends. */
  const needsExperiments = (ready, project, loaded) => Boolean(ready && project && loaded !== project);

  /** Finished runs are fetched once after their end; an active run's curve is refreshed at most every 15 seconds. */
  const needsHistory = (run, cached, now) => !cached || (ACTIVE.has(run.status) ? now - cached.at > 15000 : !!cached.live);

  function settings(run, t) {
    const parts = [];
    if (run.epochs) parts.push(fill(t("groupEpochs"), {value: run.epochs}));
    if (run.imgsz) parts.push(fill(t("groupSize"), {value: run.imgsz}));
    if (run.batch) parts.push(fill(t("groupBatch"), {value: run.batch_used ? `${run.batch} → ${run.batch_used}` : run.batch}) + (run.batch_used ? t("groupBatchLess") : ""));
    if (run.labeled && run.labeled.tile_size) parts.push(fill(t("groupTile"), {value: run.labeled.tile_size}));
    const padding = run.labeled && Number(run.labeled.box_padding);
    if (run.task === "pose" && Number.isFinite(padding)) parts.push(fill(t("groupMargin"), {value: +(padding * 100).toFixed(2)}));
    if (run.augmentation_preset) parts.push(fill(t("groupAug"), {value: t("augPreset_" + run.augmentation_preset)}));
    return parts.join(" · ");
  }

  return {DEFAULT, ALL, ACTIVE, METRICS, HEADLINE, COLORS, fill, groups, startTime, columns, viewable, exportable, value, best, defaultSelection,
    series, extent, settings, fold, needsExperiments, needsHistory};
})();

if (typeof document !== "undefined" && typeof text !== "undefined") (() => {
  Object.assign(text.en, runGroupsText.en);
  Object.assign(text.ja, runGroupsText.ja);
  const L = runGroupsLogic;
  const state = {project: null, experiments: [], runs: [], runsProject: null, selected: new Map(), histories: new Map(),
    metric: null, creating: false, draft: "", loading: null, chartRequest: 0, drawn: {}, rows: new Map(), menuFrom: null};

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
  // Two choices: the sub-project a new training goes into, and the one looked at in Results. Looking around
  // must not change where the next training is stored.
  const trainKey = () => `aikensa-experiment:${project}`, viewKey = () => `aikensa-experiment-view:${project}`;
  const task = () => (currentWorkflow && currentWorkflow.task) || $("trainTask").value;

  function trainGroup(list) {
    const saved = localStorage.getItem(trainKey()) || L.DEFAULT;
    return (list.find(group => L.fold(group.name) === L.fold(saved)) || list[0]).name;
  }
  function current(list) {
    const saved = localStorage.getItem(viewKey()) || trainGroup(list);
    if (saved === L.ALL && list.length > 1) return L.ALL;
    const match = list.find(group => L.fold(group.name) === L.fold(saved));
    return match ? match.name : list[0].name;
  }
  function choose(name) {
    localStorage.setItem(viewKey(), name);
    draw();
  }
  function chooseTrain(name) {
    localStorage.setItem(trainKey(), name);
    choose(name);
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
    chooseTrain(result.name);
    return result.name;
  }

  function knownRuns() { return state.runsProject === project ? state.runs : []; }
  function groupList() { return L.groups(knownRuns(), state.project === project ? state.experiments : []); }
  // The server counts "Run N" within each sub-project, so an exported file carries the same number.
  const runLabel = run => L.fill(t("groupRun"), {number: run.number || "?"});

  // ---- Results: tabs, table and chart ----
  function render(runs) {
    state.runs = Array.isArray(runs) ? runs : [];
    state.runsProject = project;
    if (L.needsExperiments(scopeReady, project, state.project)) {
      loadExperiments().then(() => { draw(); fillTrainSelect(); }).catch(() => {});
    }
    draw();
  }

  /** The list refreshes every few seconds. Each part is drawn again only when something it shows has changed:
      drawing closes an open list, drops the focus and can move the page. */
  function changed(part, ...shown) {
    const key = JSON.stringify([lang, project, ...shown]);
    if (state.drawn[part] === key) return false;
    state.drawn[part] = key;
    return true;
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
    if (!changed("tabs", scopeReady, currentWorkflow && currentWorkflow.name, state.creating, active,
      list.map(group => [group.name, group.runs.length]))) return;
    const typing = document.activeElement === $("groupName");
    const tabs = list.map(group => el("button", {type: "button", class: "chip group-tab", "aria-pressed": String(group.name === active),
      onclick: () => choose(group.name)}, el("span", {text: group.name}), el("span", {class: "group-count", text: String(group.runs.length)})));
    if (list.length > 1) tabs.push(el("button", {type: "button", class: "chip group-tab group-all", "aria-pressed": String(active === L.ALL),
      onclick: () => choose(L.ALL)}, el("span", {text: t("groupAll")}), el("span", {class: "group-count", text: String(knownRuns().length)})));
    const creator = state.creating
      ? el("form", {class: "group-create", onsubmit: event => { event.preventDefault(); perform(() => createExperiment(state.draft)); }},
        el("input", {id: "groupName", "aria-label": t("groupNew"), placeholder: t("groupNamePlaceholder"), maxlength: "60", value: state.draft,
          oninput: event => { state.draft = event.target.value; }}),
        el("button", {class: "btn primary", type: "submit", text: t("groupCreate")}),
        el("button", {class: "btn", type: "button", text: t("groupCancel"), onclick: () => { state.creating = false; draw(); }}))
      : el("button", {type: "button", class: "btn group-new", disabled: !scopeReady, onclick: () => { state.creating = true; draw(); $("groupName").focus(); }},
        el("span", {text: "+ " + t("groupNew")}));
    $("runGroupBar").replaceChildren(
      el("div", {class: "group-head"}, el("h3", {text: currentWorkflow ? `${currentWorkflow.name} · ${t("groupTitle")}` : t("groupTitle")}), el("p", {class: "small muted", text: t("groupHelp")})),
      el("div", {class: "group-tabs", role: "group", "aria-label": t("groupTitle")}, tabs, creator));
    if (typing && $("groupName")) $("groupName").focus({preventScroll: true});
  }

  // The reason in the language of the page where the app knows it.
  const failure = run => window.trainingProgress ? window.trainingProgress.failureText(run) : run.error;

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
      const error = failure(run);
      cell.append(el("small", {class: "run-error", title: error, text: error.length > 160 ? error.slice(0, 157) + "…" : error}));
    }
    return cell;
  }

  function drawTable(runs, showGroup, list) {
    const cols = L.columns(runs, task()), top = L.best(runs, cols), selected = selection(runs);
    if (changed("head", cols, showGroup)) $("runsHead").replaceChildren(el("tr", {},
      el("th", {class: "run-pick", text: t("groupCompare")}), el("th", {text: t("groupColumnRun")}),
      showGroup ? el("th", {text: t("groupColumnGroup")}) : null,
      el("th", {text: t("status")}), el("th", {text: t("model")}), el("th", {text: t("groupColumnSettings")}),
      cols.map(([key, label]) => el("th", {class: "num", title: key, text: t(label)})),
      el("th", {text: t("groupColumnActions")})));
    const isBest = (run, key) => runs.length > 1 && !L.ACTIVE.has(run.status) && top[key] !== null && L.value(run, key) === top[key];
    const rows = runs.map(run => {
      const key = JSON.stringify([lang, project, run, showGroup, cols.map(([name]) => [name, isBest(run, name)])]);
      let known = state.rows.get(run.id);
      if (!known || known.key !== key) {
        known = {key, row: tableRow(run, showGroup, cols, name => isBest(run, name))};
        state.rows.set(run.id, known);
      }
      known.row.querySelector(".run-pick input").checked = selected.has(run.id);
      return known.row;
    });
    place($("runsBody"), rows);
    for (const id of state.rows.keys()) if (!runs.some(run => run.id === id)) state.rows.delete(id);
    if (!changed("empty", !runs.length, scopeReady)) return;
    $("emptyRuns").classList.toggle("hidden", !!runs.length);
    const message = $("emptyRuns").querySelector("p");
    if (message) message.textContent = scopeReady ? t("groupEmpty") : t("noRuns");
  }

  /** Put rows in place without touching the ones that are already there; the focus moves on to a row's successor. */
  function place(body, rows) {
    const held = body.contains(document.activeElement) ? document.activeElement : null;
    const from = held && held.closest("tr").dataset.run, action = held && held.dataset.action;
    const wanted = new Set(rows);
    for (const row of [...body.children]) if (!wanted.has(row)) row.remove();
    rows.forEach((row, at) => { if (body.children[at] !== row) body.insertBefore(row, body.children[at] || null); });
    if (!held || held.isConnected || !action) return;
    const next = rows.find(row => row.dataset.run === from);
    const target = next && next.querySelector(`[data-action="${action}"]`);
    if (target) target.focus({preventScroll: true});
  }

  function tableRow(run, showGroup, cols, isBest) {
    const started = L.startTime(run);
    return el("tr", {"data-run": run.id},
      el("td", {class: "run-pick"}, el("input", {type: "checkbox", "data-action": "compare", "aria-label": L.fill(t("groupSelectRun"), {run: runLabel(run)}),
        onchange: event => { toggle(run.id, event.target.checked); draw(); }})),
      el("td", {class: "run-name", title: run.id}, el("strong", {text: runLabel(run)}),
        el("small", {text: started === null ? run.id : new Date(started).toLocaleString()})),
      showGroup ? el("td", {text: run.experiment || L.DEFAULT}) : null,
      statusCell(run),
      el("td", {class: "run-model", text: run.model ? String(run.model).split(/[\\/]/).pop() : "—"}),
      el("td", {class: "small run-settings", text: L.settings(run, t) || "—"}),
      cols.map(([key]) => {
        const value = L.value(run, key), best = isBest(key);
        return el("td", {class: "num" + (best ? " metric-best" : ""), title: best ? t("groupBest") : undefined, text: value === null ? "—" : value.toFixed(3)});
      }),
      actionsCell(run));
  }

  function actionsCell(run) {
    const active = L.ACTIVE.has(run.status);
    const button = (action, kind, label, help, onclick) =>
      el("button", {class: "btn" + kind, type: "button", "data-action": action, text: t(label), title: help ? t(help) : undefined, onclick});
    return el("td", {class: "run-actions"},
      L.viewable(run) ? button("view", " primary", "runDetails", null, () => perform(() => window.runResults.open(run.id)))
        : button("log", "", "log", null, () => perform(() => showLog(run.id))),
      L.exportable(run) ? button("export", "", "exportModel", "exportModelHelp", event => window.runResults.exportModel(run.id, event.currentTarget)) : null,
      active ? button("stop", " danger", "runStop", "runStopHelp", () => stopRun(run.id)) : null,
      el("button", {class: "btn run-more", type: "button", "data-action": "more", "aria-haspopup": "menu", "aria-label": t("runMore"), title: t("runMore"),
        text: "⋯", onclick: event => openMenu(event.currentTarget, run.id)}));
  }

  // ---- Everything else that can be done with a run: the "…" menu ----
  function menuItems(run) {
    const active = L.ACTIVE.has(run.status), items = [];
    if (L.exportable(run)) {
      items.push({text: t("runRetrain"), run: () => perform(() => retrain(run))});
      if (run.task !== "classify") items.push({text: t("runSuggest"), run: () => useForLabels(run)});
    }
    if (L.viewable(run) && !run.external_output) items.push({text: t("runLogOpen"), run: () => perform(() => showLog(run.id))});
    if (!active && run.status !== "unreadable") {
      const others = groupList().filter(group => L.fold(group.name) !== L.fold(run.experiment || L.DEFAULT));
      if (others.length) items.push({title: t("groupMove")}, ...others.map(group => ({text: group.name, run: () => moveRun(run, group.name)})));
    }
    if (!active) items.push({text: t("runDeleteOpen"), danger: true, run: () => deleteRun(run)});
    return items;
  }

  function closeMenu(refocus = false) {
    const menu = $("runMenu"), from = state.menuFrom;
    if (menu.classList.contains("hidden")) return;
    menu.classList.add("hidden");
    state.menuFrom = null;
    if (from) from.removeAttribute("aria-expanded");
    if (refocus && from && from.isConnected) from.focus({preventScroll: true});
  }

  function openMenu(button, id) {
    const again = state.menuFrom === button, run = knownRuns().find(item => item.id === id), menu = $("runMenu");
    closeMenu();
    if (again || !run) return;
    menu.setAttribute("aria-label", runLabel(run));
    menu.replaceChildren(...menuItems(run).map(item => item.title ? el("div", {class: "label-menu-title", text: item.title})
      : el("button", {type: "button", role: "menuitem", class: item.danger ? "danger" : "", onclick: () => { closeMenu(true); item.run(); }}, el("span", {text: item.text}))));
    menu.classList.remove("hidden");
    // Below the button and always fully inside the window.
    const box = button.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(box.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${box.bottom + 4 + menu.offsetHeight <= innerHeight ? box.bottom + 4 : Math.max(4, box.top - 4 - menu.offsetHeight)}px`;
    state.menuFrom = button;
    button.setAttribute("aria-expanded", "true");
    menu.querySelector("button").focus({preventScroll: true});
  }
  $("runMenu").onkeydown = event => {
    const items = [...$("runMenu").querySelectorAll("button")], at = items.indexOf(document.activeElement);
    const step = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (step) items[(at + step + items.length) % items.length].focus();
    else if (event.key === "Escape" || event.key === "Tab") closeMenu(true);
    else return;
    event.preventDefault();
  };
  document.addEventListener("pointerdown", event => {
    if (!$("runMenu").contains(event.target) && !(state.menuFrom && state.menuFrom.contains(event.target))) closeMenu();
  }, true);
  document.addEventListener("scroll", event => { if (event.target !== $("runMenu")) closeMenu(); }, true);
  for (const type of ["blur", "resize"]) window.addEventListener(type, () => closeMenu());

  // The model that is exported is also the one to go on with.
  const weights = run => run.last || run.best;

  /** Open Train with this model as the starting point. For boxes and keypoints its classes keep their names and ids. */
  async function retrain(run) {
    const file = weights(run);
    if (!await navigateTo("training")) return;
    if (run.task === "classify" || !window.retrainForm.use) $("trainModel").value = file;
    else await window.retrainForm.use(file);
    updateRisk();
    toast(L.fill(t("runRetrainDone"), {run: label(run.id)}));
  }

  function useForLabels(run) {
    for (const id of ["cropModel", "autoModel"]) $(id).value = weights(run);
    toast(L.fill(t("runSuggestDone"), {run: label(run.id)}));
  }

  function moveRun(run, target) {
    return perform(async () => {
      const before = runLabel(run);
      await api("/runs/experiment", {project, run: run.id, experiment: target});
      await loadExperiments(true);
      await refreshRuns();
      toast(L.fill(t("groupMoved"), {run: before, name: target}));
    });
  }

  async function showLog(id) {
    const run = knownRuns().find(item => item.id === id);
    const result = await api("/runs/log", {project, run: id});
    $("runLogTitle").textContent = `${t("runLogTitle")} · ${label(id)}`;
    $("runLogError").textContent = run && run.error ? failure(run) : "";
    $("runLogError").classList.toggle("hidden", !(run && run.error));
    $("runLogText").textContent = result.log || t("runLogEmpty");
    $("runLogDialog").showModal();
    $("runLogText").scrollTop = $("runLogText").scrollHeight;  // The end tells how it went.
  }
  $("runLogClose").onclick = () => $("runLogDialog").close();

  /** Enough to recognize a run in a question: numbers move up when another run is deleted. */
  function describe(run) {
    const started = L.startTime(run), key = L.HEADLINE[run.task], score = L.value(run, key);
    const metric = (L.METRICS[run.task] || []).find(([name]) => name === key);
    return [label(run.id), started === null ? "" : new Date(started).toLocaleString(), String(run.model || "").split(/[\\/]/).pop(),
      score === null ? "" : `${t(metric[1])} ${score.toFixed(3)}`].filter(Boolean).join(" · ");
  }

  function stopRun(id) {
    const name = label(id), target = project, run = knownRuns().find(item => item.id === id);
    if (!confirm(L.fill(t("runStopConfirm"), {run: run ? describe(run) : name}))) return;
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
    if (!confirm(L.fill(t(question), {run: describe(run), folder: run.external_output}))) return;
    return perform(async () => {
      try {
        await api("/runs/delete", {project: target, run: run.id});
        state.histories.delete(`${target}|${run.id}`);
        // Do not leave the deleted weights selected elsewhere.
        for (const file of run.external_output ? [] : [run.best, run.last].filter(Boolean)) {
          if ($("trainModel").value === file) updateModel();
          for (const field of ["cropModel", "autoModel"]) if ($(field).value === file) $(field).value = "";
          if (window.retrainForm.forget) window.retrainForm.forget(file);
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
    if (!state.selected.has(key)) state.selected.set(key, Object.assign(new Set(L.defaultSelection(runs)), {seen: new Set(runs.map(run => run.id))}));
    const set = state.selected.get(key), ids = new Set(runs.map(run => run.id));
    // A run that is new since then joins the chart as soon as it has results.
    const known = set.seen || (set.seen = new Set(ids));
    for (const id of L.defaultSelection(runs)) if (!known.has(id)) { known.add(id); set.add(id); }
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
    const cols = L.columns(runs, task());
    root.classList.toggle("hidden", !runs.length || !cols.length);
    if (!runs.length || !cols.length) return;
    if (!state.metric || !cols.some(([key]) => key === state.metric)) {
      const preferred = L.HEADLINE[task()];
      state.metric = cols.some(([key]) => key === preferred) ? preferred : cols[0][0];
    }
    if (changed("compare", cols)) {
      root.replaceChildren(el("div", {class: "run-block-head"}, el("h3", {text: t("groupCompareTitle")}),
        el("label", {class: "compare-metric"}, el("span", {text: t("groupMetric")}),
          el("select", {id: "compareMetric", onchange: event => { state.metric = event.target.value; draw(); }},
            cols.map(([key, label]) => el("option", {value: key, text: t(label)}))))),
        el("div", {class: "run-chart compare-chart", id: "compareChart"}), el("ul", {class: "compare-legend", id: "compareLegend"}));
      state.drawn.curves = null;
    }
    $("compareMetric").value = state.metric;
    const chosen = runs.filter(run => selection(runs).has(run.id)).slice(0, 12);
    const cached = run => state.histories.get(`${project}|${run.id}`), now = Date.now();
    const missing = chosen.filter(run => L.needsHistory(run, cached(run), now)).map(run => run.id);
    if (missing.length) {
      const requested = project, live = new Set(chosen.filter(run => L.ACTIVE.has(run.status)).map(run => run.id));
      api("/runs/histories", {project: requested, runs: missing}).then(result => {
        if (project !== requested) return;
        const at = Date.now();
        for (const [id, history] of Object.entries(result.histories || {})) state.histories.set(`${requested}|${id}`, {history, at, live: live.has(id)});
        if (request === state.chartRequest) drawCurves(runs, chosen);
      }).catch(error => { if (request === state.chartRequest) chartMessage(`${t("error")}: ${error.message}`, " warning"); });
      // The curves on screen stay until the new ones are there.
      if (chosen.some(run => !cached(run))) {
        if (!$("compareChart").querySelector("svg")) chartMessage(t("groupLoading"));
        return;
      }
    }
    drawCurves(runs, chosen);
  }

  function chartMessage(message, kind = " muted") {
    state.drawn.curves = null;
    $("compareChart").replaceChildren(el("p", {class: "small" + kind, text: message}));
    $("compareLegend").replaceChildren();
  }

  function drawCurves(runs, chosen) {
    const all = current(groupList()) === L.ALL;
    const lines = chosen.map(run => ({
      label: runLabel(run) + (all ? ` · ${run.experiment || L.DEFAULT}` : ""), color: L.COLORS[runs.indexOf(run) % L.COLORS.length],
      points: L.series((state.histories.get(`${project}|${run.id}`) || {}).history, state.metric)})).filter(line => line.points.length);
    const box = L.extent(lines);
    if (!box) { chartMessage(t("groupCompareNone")); return; }
    if (!changed("curves", state.metric, lines)) return;
    const legend = $("compareLegend"), W = 760, H = 260, pad = {l: 48, r: 14, t: 12, b: 28};
    const sx = x => pad.l + (box.x1 === box.x0 ? 0.5 : (x - box.x0) / (box.x1 - box.x0)) * (W - pad.l - pad.r);
    const sy = y => H - pad.b - (y - box.y0) / (box.y1 - box.y0) * (H - pad.t - pad.b);
    const chart = svg("svg", {viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": t("groupCompareTitle")});
    for (let i = 0; i <= 4; i++) {
      const value = box.y0 + (box.y1 - box.y0) * i / 4, y = sy(value);
      chart.append(svg("line", {x1: pad.l, x2: W - pad.r, y1: y, y2: y, class: "chart-grid"}));
      const mark = svg("text", {x: pad.l - 6, y: y + 4, "text-anchor": "end", class: "chart-label"}); mark.textContent = value.toFixed(3); chart.append(mark);
    }
    const first = svg("text", {x: pad.l, y: H - 8, class: "chart-label"}); first.textContent = `${t("chartEpoch")} ${box.x0}`; chart.append(first);
    const last = svg("text", {x: W - pad.r, y: H - 8, "text-anchor": "end", class: "chart-label"}); last.textContent = String(box.x1); chart.append(last);
    legend.replaceChildren();
    for (const line of lines) {
      const path = svg("polyline", {points: line.points.map(point => `${sx(point.x)},${sy(point.y)}`).join(" "), fill: "none", stroke: line.color, "stroke-width": 2});
      const title = svg("title"); title.textContent = line.label; path.append(title);
      chart.append(path);
      const end = line.points[line.points.length - 1];
      chart.append(svg("circle", {cx: sx(end.x), cy: sy(end.y), r: 3, fill: line.color}));
      legend.append(el("li", {}, el("span", {class: "compare-swatch", style: `background:${line.color}`}),
        el("span", {text: line.label}), el("small", {text: L.fill(t("groupLast"), {value: end.y.toFixed(3)})})));
    }
    $("compareChart").replaceChildren(chart);
  }

  // ---- Train page: which sub-project a new run goes into ----
  function fillTrainSelect() {
    const select = $("trainExperiment");
    // Leave the list alone while a new name is being typed.
    if (!select || !$("trainExperimentCreate").classList.contains("hidden")) return;
    const list = groupList();
    const target = trainGroup(list);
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
    chooseTrain($("trainExperiment").value);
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
  window.translate = () => { originalTranslate(); draw(); fillTrainSelect(); };

  /** The table's name for a run, e.g. "Run 2 · Baseline"; empty when the run is not listed. */
  function label(id) {
    const run = knownRuns().find(item => item.id === id);
    return run ? `${runLabel(run)} · ${run.experiment || L.DEFAULT}` : "";
  }

  window.runGroups = {render, trainTarget, pending, label, stop: stopRun, retrain, closeMenu};
})();

if (typeof module !== "undefined") module.exports = runGroupsLogic;
