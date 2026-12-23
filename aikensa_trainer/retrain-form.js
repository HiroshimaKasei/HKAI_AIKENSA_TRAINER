/* Retraining an existing model: its classes keep their names and ids, new ones are added at the end. */
var retrainLogic = (() => {
  const simple = name => String(name).normalize("NFKC").toLowerCase().replace(/[\s_-]+/g, "");
  const letters = name => [...simple(name)].sort().join("");

  function oneEdit(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    let x = a.length, y = b.length;
    while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
    return x - i <= 1 && y - i <= 1;
  }

  // The old class a label probably means: other capitals or spaces, swapped words (CLIPWHITE / WHITECLIP), one typo.
  function similar(label, names) {
    return names.find(name => simple(name) === simple(label)) ||
      names.find(name => letters(name) === letters(label)) ||
      (simple(label).length >= 4 && names.find(name => oneEdit(simple(name), simple(label)))) || null;
  }

  /** Labels of one dataset that are probably the same class, most used first. A question that cannot be answered away must
      be rare, so swapped words need four letters, and CLIP12 / CLIP21 or L_R / R_L are different names. */
  function twins(labels) {
    const groups = new Map();
    for (const name of Object.keys(labels)) {
      const digits = simple(name).replace(/\D/g, ""), words = simple(name).replace(/\d/g, "");
      const key = [...words].length >= 4 ? `${digits} ${letters(words)}` : simple(name);
      groups.set(key, [...groups.get(key) || [], name]);
    }
    return [...groups.values()].filter(names => names.length > 1).map(names => names.sort((a, b) => labels[b] - labels[a]));
  }

  // names: classes of the old model in id order. labels: {label: annotations} of the dataset.
  // choices: {label: "=" + old class, or "+" for a new class}, only for labels the old model does not know.
  function plan(names, labels, choices) {
    const unknown = Object.keys(labels).filter(label => !names.includes(label)).sort((a, b) => a.localeCompare(b));
    const rename = {}, added = [], pending = [];
    for (const label of unknown) {
      const choice = choices[label] || "", target = choice.slice(1);
      if (choice === "+") added.push(label);
      else if (choice[0] === "=" && names.includes(target)) rename[label] = target;
      else pending.push(label);
    }
    const count = name => (labels[name] || 0) +
      Object.keys(rename).filter(label => rename[label] === name).reduce((sum, label) => sum + labels[label], 0);
    const rows = [...names, ...added].map((name, id) => ({id, name, old: id < names.length, annotations: count(name)}));
    return {rows, unknown, pending, rename, added, missing: rows.filter(row => row.old && !row.annotations).map(row => row.name)};
  }

  // Whether the finished model has exactly the planned classes; null while that is not known.
  function check(retrain) {
    if (!retrain || !Array.isArray(retrain.result)) return null;
    const expected = [...retrain.names, ...retrain.added];
    return expected.length === retrain.result.length && expected.every((name, id) => retrain.result[id] === name);
  }

  return {similar, twins, plan, check};
})();

if (typeof document !== "undefined") (() => {
  Object.assign(text.en, {
    startFrom: "Start from", startNew: "New model", startRetrain: "Retrain an existing model",
    retrainHelp: "Continues training a model you already use. Its classes keep their names and ids, so the new model can replace it. The scores can be too high if the old model has already seen some of the validation images.",
    retrainModel: "Existing model (.pt)", retrainReading: "Reading the model…",
    retrainRead: "{task} · {count} classes · image size {size}",
    retrainWrongTask: "This model is for {model}, but this task is {task}.",
    retrainClasses: "Classes of the new model", retrainId: "ID", retrainName: "Class", retrainOrigin: "Old model", retrainLabels: "Labels in this dataset",
    retrainKept: "same", retrainNewClass: "new",
    retrainMissing: "No labels for: {names}. These classes stay in the model, but it will probably forget how to find them. Add the images and labels they were trained on.",
    retrainUnknown: "Labels the old model does not know", retrainUnknownHelp: "Choose what each one means. Your saved labels are not changed; only the copy for this training is.",
    retrainChoose: "Choose…", retrainSame: "Same as {name}", retrainSameSimilar: "Same as {name} (similar name)", retrainAdd: "New class",
    blockRetrainModel: "Choose the model to retrain.", blockRetrainNames: "Choose what the unknown labels mean (step 2).",
    blockRetrainScan: "Press Find classes to compare the labels with the old model.",
    blockRetrainSource: "Retraining needs the labeled image folder as training data, so that labels can be matched by name.",
    retrainShort: "retraining", retrainConfirm: "Classes: {classes}",
    retrainOk: "Retrained from {model}. Checked: the {count} old classes have the same names and ids.",
    retrainBad: "Do not replace the old model with this one: its classes are {found}, but should be {expected}.",
    retrainUnchecked: "Retrained from {model}. The classes of the new model could not be checked: {error}"
  });
  Object.assign(text.ja, {
    startFrom: "学習の開始点", startNew: "新しいモデル", startRetrain: "既存のモデルを再学習",
    retrainHelp: "使用中のモデルの学習を続けます。クラスの名前と ID はそのまま保たれるため、新しいモデルに置き換えられます。元のモデルが検証画像の一部をすでに学習している場合、スコアが実際より高くなることがあります。",
    retrainModel: "既存のモデル（.pt）", retrainReading: "モデルを読み込み中…",
    retrainRead: "{task} · {count} クラス · 画像サイズ {size}",
    retrainWrongTask: "このモデルは「{model}」用ですが、このタスクは「{task}」です。",
    retrainClasses: "新しいモデルのクラス", retrainId: "ID", retrainName: "クラス", retrainOrigin: "元のモデル", retrainLabels: "このデータのラベル数",
    retrainKept: "同じ", retrainNewClass: "追加",
    retrainMissing: "ラベルがないクラス：{names}。モデルには残りますが、検出できなくなる可能性が高いです。以前の学習に使った画像とラベルを追加してください。",
    retrainUnknown: "元のモデルにないラベル", retrainUnknownHelp: "それぞれの意味を選んでください。保存済みのラベルは変更せず、この学習用のコピーだけに反映します。",
    retrainChoose: "選択…", retrainSame: "{name} と同じ", retrainSameSimilar: "{name} と同じ（名前が似ています）", retrainAdd: "新しいクラス",
    blockRetrainModel: "再学習するモデルを選んでください。", blockRetrainNames: "元のモデルにないラベルの意味を選んでください（手順 2）。",
    blockRetrainScan: "「クラスを検出」を押して、ラベルを元のモデルと比較してください。",
    blockRetrainSource: "再学習ではラベルを名前で対応させるため、学習データに「ラベル付き画像フォルダー」を選んでください。",
    retrainShort: "再学習", retrainConfirm: "クラス：{classes}",
    retrainOk: "{model} から再学習しました。確認済み：元の {count} クラスの名前と ID は同じです。",
    retrainBad: "元のモデルをこのモデルに置き換えないでください。クラスは {found} ですが、正しくは {expected} です。",
    retrainUnchecked: "{model} から再学習しました。新しいモデルのクラスを確認できませんでした：{error}"
  });
  const L = retrainLogic;
  const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match);
  const base = path => String(path || "").split(/[\\/]/).pop();
  const listed = names => names.map((name, id) => `${id} ${name}`).join(", ");
  let on = false, info = null, problem = "", reading = false, request = 0, choices = {};
  let chosenFor = "";   // Task type the model was chosen for.
  let waiting = null;   // Matches of an earlier training whose model is read when Train opens.

  const active = () => on && $("trainTask").value !== "classify";
  const labels = () => window.trainingForm.scanned();
  const current = () => info && labels() ? L.plan(info.names, labels().labels, choices) : null;

  function cell(row, value, tag = "td") {
    const item = document.createElement(tag);
    item.textContent = value; row.append(item);
    return item;
  }

  function renderTable(plan) {
    const table = $("retrainTable"), head = document.createElement("tr");
    for (const key of ["retrainId", "retrainName", "retrainOrigin", "retrainLabels"]) cell(head, t(key), "th");
    table.replaceChildren(head, ...plan.rows.map(entry => {
      const row = document.createElement("tr");
      cell(row, entry.id); cell(row, entry.name); cell(row, t(entry.old ? "retrainKept" : "retrainNewClass")); cell(row, entry.annotations);
      row.classList.toggle("missing", entry.old && !entry.annotations && !plan.pending.length);
      row.classList.toggle("added", !entry.old);
      return row;
    }));
  }

  function renderUnknown(plan) {
    $("retrainUnknown").classList.toggle("hidden", !plan.unknown.length);
    $("retrainUnknownRows").replaceChildren(...plan.unknown.map(label => {
      const row = document.createElement("label"), name = document.createElement("strong"), picker = document.createElement("select");
      const close = L.similar(label, info.names);
      const option = (value, title) => { const item = document.createElement("option"); item.value = value; item.textContent = title; picker.append(item); };
      name.textContent = `${label} (${labels().labels[label]})`;
      option("", t("retrainChoose"));
      if (close) option("=" + close, fill(t("retrainSameSimilar"), {name: close}));
      option("+", t("retrainAdd"));
      for (const other of info.names) if (other !== close) option("=" + other, fill(t("retrainSame"), {name: other}));
      picker.value = choices[label] || "";
      picker.onchange = () => { choices[label] = picker.value; window.trainingForm.render(); };
      row.classList.toggle("pending", !picker.value);
      row.append(name, picker);
      return row;
    }));
  }

  function render() {
    const possible = $("trainTask").value !== "classify", retrain = active();
    $("trainStartRow").classList.toggle("hidden", !possible);
    $("trainStartNew").checked = !on; $("trainStartRetrain").checked = on;
    $("newModelFields").classList.toggle("hidden", retrain);
    $("retrainFields").classList.toggle("hidden", !retrain);
    $("trainClasses").parentElement.classList.toggle("hidden", retrain);  // The old model decides the list.
    $("trainKeypoints").disabled = !!(retrain && info && info.keypoints);
    if (!retrain) return;
    $("retrainStatus").textContent = reading ? t("retrainReading") : problem ? `${t("error")}: ${problem}` : info
      ? fill(t("retrainRead"), {task: t(info.task), count: info.names.length, size: info.imgsz || "—"}) : "";
    $("retrainStatus").classList.toggle("warning", !!problem);
    const plan = current();
    $("retrainPlan").classList.toggle("hidden", !plan);
    if (!plan) return;
    renderTable(plan);
    // Undecided labels may still belong to an old class, so the warning waits for them.
    $("retrainMissing").textContent = plan.missing.length && !plan.pending.length ? fill(t("retrainMissing"), {names: plan.missing.join(", ")}) : "";
    // Rebuilding a list while it is open would close it.
    if (!$("retrainUnknownRows").contains(document.activeElement)) renderUnknown(plan);
    else $("retrainUnknownRows").querySelectorAll("label").forEach(row => row.classList.toggle("pending", !row.querySelector("select").value));
  }

  // again: matches of an earlier training with this model; its image size is already in the form then.
  async function read(again = null) {
    const path = $("retrainModel").value.trim(), id = ++request;
    info = null; problem = ""; choices = again || {}; waiting = null;
    chosenFor = $("trainTask").value;
    reading = !!path;
    window.trainingForm.render();
    if (!path) return;
    let result = null, failure = "";
    try { result = await api("/models/info", {path}); } catch (error) { failure = error.message; }
    if (id !== request) return;  // Another model was chosen meanwhile.
    reading = false;
    if (result && result.task !== $("trainTask").value) {
      failure = fill(t("retrainWrongTask"), {model: text[lang][result.task] ? t(result.task) : result.task, task: t($("trainTask").value)});
    }
    if (failure) problem = failure;
    else {
      info = result;
      if (info.imgsz && !again) $("imgsz").value = info.imgsz;
      if (info.keypoints) $("trainKeypoints").value = info.keypoints;
    }
    window.trainingForm.render();
  }

  function set(value) { on = value; window.trainingForm.render(); }
  function clear() {
    on = reading = false; info = waiting = null; problem = chosenFor = ""; choices = {};
    request++;  // A model that is still being read does not come back.
    $("retrainModel").value = "";
  }
  const samePath = (a, b) => [a, b].map(path => String(path || "").trim().replace(/\\/g, "/").toLocaleLowerCase()).every((path, _, all) => path && path === all[0]);
  $("trainStartNew").onchange = () => set(false);
  $("trainStartRetrain").onchange = () => set(true);
  $("retrainModel").onchange = () => perform(read);

  window.retrainForm = {
    render, active, clear,
    off() { set(false); },
    // A task of another type cannot retrain the same model.
    taskChanged() { if (chosenFor && chosenFor !== $("trainTask").value) clear(); },
    /** Retrain this model: its labels must come from a labeled image folder. Resolves when the model has been read. */
    async use(path) {
      if ($("trainTask").value === "classify") return;
      if ($("trainSourceMode").value !== "labeled") { $("trainSourceMode").value = "labeled"; updateSourceMode(); }
      on = true; $("retrainModel").value = path;
      await read();
    },
    /** Do not leave a deleted model selected. */
    forget(path) { if (samePath($("retrainModel").value, path)) { clear(); window.trainingForm.render(); } },
    /** Go on like an earlier retraining. Its model is only read when Train opens. */
    again(run) {
      on = true; chosenFor = $("trainTask").value; $("retrainModel").value = run.model;
      waiting = Object.fromEntries([...run.retrain.added.map(label => [label, "+"]),
        ...Object.entries(run.retrain.rename).map(([label, name]) => [label, "=" + name])]);
    },
    /** The model and the matches chosen now, in the form that again() takes. */
    state() {
      const picked = Object.entries(waiting || choices);
      return {model: $("retrainModel").value.trim(), retrain: {
        added: picked.filter(([, choice]) => choice === "+").map(([label]) => label),
        rename: Object.fromEntries(picked.filter(([, choice]) => choice[0] === "=").map(([label, choice]) => [label, choice.slice(1)]))}};
    },
    opened() {
      const matches = waiting;
      if (matches) perform(() => read(matches));
    },
    model: () => active() ? $("retrainModel").value.trim() : "",
    blockers() {
      if (!active()) return [];
      if ($("trainSourceMode").value !== "labeled") return ["blockRetrainSource"];
      if (!info) return reading || waiting ? ["retrainReading"] : ["blockRetrainModel"];
      const plan = current();
      return !plan ? ["blockRetrainScan"] : plan.pending.length ? ["blockRetrainNames"] : [];
    },
    payload() {
      const plan = current();
      return {names: info.names, added: plan.added, rename: plan.rename};
    },
    confirmText() {
      if (!active()) {
        // The order of the list decides the class ids of a new model too.
        return $("trainSourceMode").value !== "labeled" ? ""
          : "\n" + fill(t("retrainConfirm"), {classes: listed($("trainClasses").value.split(",").map(name => name.trim()))});
      }
      const plan = current();
      if (!plan) return "";
      return "\n" + fill(t("retrainConfirm"), {classes: listed(plan.rows.map(row => row.name))}) +
        (plan.missing.length ? "\n\n" + fill(t("retrainMissing"), {names: plan.missing.join(", ")}) : "");
    },
    // One line about a finished run for the Train and Results pages: {text, ok}, or null.
    outcome(run) {
      const retrain = run && run.retrain, model = base(run && run.model);
      if (!retrain || run.status !== "completed") return null;
      const same = L.check(retrain);
      if (same === null) return {ok: false, text: fill(t("retrainUnchecked"), {model, error: retrain.check_error || "—"})};
      return same ? {ok: true, text: fill(t("retrainOk"), {model, count: retrain.names.length})}
        : {ok: false, text: fill(t("retrainBad"), {found: listed(retrain.result), expected: listed([...retrain.names, ...retrain.added])})};
    }
  };
  translate();
  window.trainingForm.render();
})();

if (typeof module === "object" && module.exports) module.exports = retrainLogic;
