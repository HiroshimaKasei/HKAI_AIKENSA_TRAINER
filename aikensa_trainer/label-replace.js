/* "Replace labels in all images": every label of the folder with the label it becomes. labeling.js supplies the hooks. */
var labelReplacer = (() => {
  const texts = {
    en: {
      labelReplaceOpen: "Replace in all images…", labelReplaceButton: "Replace labels…", labelReplaceTitle: "Replace labels in all images",
      labelReplaceHelp: "Choose what each label becomes. This changes the saved labels of the {images} labeled images in “{folder}” and its subfolders.",
      labelReplaceCounting: "Counting the labels…", labelReplaceNone: "There are no saved labels in this folder yet.",
      labelReplaceModel: "Only model labels that are not checked yet ({count})",
      labelReplaceAll: "Change all to…", labelReplaceKeep: "Keep", labelReplaceTo: "New label for {label}",
      labelReplaceCount: "{count} in {images} images",
      labelReplaceStart: "Replace {count} labels", labelReplaceStartNone: "Replace labels", labelReplaceWorking: "Replacing…",
      labelReplaceDone: "{count} labels replaced in {images} images.", labelReplaceUndo: "Undo",
      labelReplaceUndone: "{count} labels are back as they were.",
      labelReplaceKept: "{count} were edited or removed since then and stay as they are.",
      labelReplaceLast: "Last replacement ({time}): {changes}. {count} labels in {images} images.",
      labelReplaceUnreadable: "Not changed, because the file cannot be read: {names}",
      labelReplaceRunning: "Label all images is still running. Wait until it has finished, or stop it first.",
      labelReplaceTraining: "A training is reading these labels. Try again when its first epoch has started."
    },
    ja: {
      labelReplaceOpen: "全画像で置き換え…", labelReplaceButton: "ラベルを置き換え…", labelReplaceTitle: "全画像のラベルを置き換え",
      labelReplaceHelp: "各ラベルの変更先を選んでください。「{folder}」とそのサブフォルダーにあるラベル付き画像 {images} 枚の保存済みラベルを変更します。",
      labelReplaceCounting: "ラベルを数えています…", labelReplaceNone: "このフォルダーには保存済みのラベルがまだありません。",
      labelReplaceModel: "モデルが付けた未確認のラベルのみ ({count})",
      labelReplaceAll: "すべて変更…", labelReplaceKeep: "変更しない", labelReplaceTo: "{label} の新しいラベル",
      labelReplaceCount: "{count} 件・画像 {images} 枚",
      labelReplaceStart: "{count} 件のラベルを置き換え", labelReplaceStartNone: "ラベルを置き換え", labelReplaceWorking: "置き換えています…",
      labelReplaceDone: "画像 {images} 枚のラベル {count} 件を置き換えました。", labelReplaceUndo: "元に戻す",
      labelReplaceUndone: "{count} 件のラベルを元に戻しました。",
      labelReplaceKept: "{count} 件はその後編集または削除されたため、そのままです。",
      labelReplaceLast: "前回の置き換え ({time}): {changes}。画像 {images} 枚のラベル {count} 件。",
      labelReplaceUnreadable: "ファイルを読み込めないため変更していません: {names}",
      labelReplaceRunning: "全画像のラベル付けが実行中です。完了を待つか、先に停止してください。",
      labelReplaceTraining: "学習がこのラベルを読み込んでいます。最初のエポックが始まってからもう一度お試しください。"
    }
  };
  const NEW = "\u0000new";

  /** The labels to show with their counts: all of them, or only what a model labeled and nobody has checked. */
  function rows(labels, onlyModel) {
    return labels.map(entry => ({label: entry.label, count: onlyModel ? entry.model : entry.count, images: onlyModel ? entry.model_images : entry.images}))
      .filter(entry => entry.count).sort((a, b) => a.label.localeCompare(b.label));
  }
  /** What the choices change: {changes: {old: new}, count}. */
  function plan(shown, chosen) {
    const changed = shown.filter(({label}) => chosen.get(label) && chosen.get(label) !== label);
    return {changes: Object.fromEntries(changed.map(({label}) => [label, chosen.get(label)])), count: changed.reduce((sum, {count}) => sum + count, 0)};
  }

  /**
   * hooks: place() gives {project, folder}; labels() the labels offered; color(label); newLabel(suggestion) asks for a
   * name; ready() saves the open image and resolves to false when nothing may be changed now; hold(action) keeps the
   * editor still during a change; changed(changes, all) shows the new labels.
   */
  function create({$, t, api, toast, perform, hooks}) {
    const dialog = $("labelReplaceDialog");
    let place = null, info = null, chosen = new Map(), added = [], busy = false, error = "";
    const fill = (key, values) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, () => value), t(key));
    const make = (tag, values = {}) => Object.assign(document.createElement(tag), values);
    const named = changes => Object.entries(changes).map(pair => pair.join(" → ")).join(", ");
    const shown = () => rows(info.labels, $("labelReplaceModel").checked);
    const message = problem => /reading these labels/.test(problem.message) ? t("labelReplaceTraining")
      : /Label all images is still running/.test(problem.message) ? t("labelReplaceRunning") : problem.message;

    // A choice of labels, with own: the label of the row, which is not offered again.
    function picker(first, own = "") {
      const select = make("select", {className: "label-shape-class"});
      const labels = new Set([...info.labels.map(entry => entry.label), ...hooks.labels(), ...added]);
      select.append(make("option", {value: "", textContent: first}),
        ...[...labels].filter(label => label && label !== own).sort((a, b) => a.localeCompare(b)).map(label => make("option", {value: label, textContent: label})),
        make("option", {value: NEW, textContent: t("labelNewClass")}));
      select.disabled = busy;
      return select;
    }
    function picked(select, suggestion) {
      if (select.value !== NEW) return select.value;
      const label = hooks.newLabel(suggestion);
      if (label) added.push(label);
      return label;
    }

    function render(focus = "") {
      const list = $("labelReplaceRows"), all = $("labelReplaceAll"), entries = info ? shown() : [];
      const model = info ? info.labels.reduce((sum, entry) => sum + entry.model, 0) : 0;
      $("labelReplaceHelp").textContent = !info ? error ? "" : t("labelReplaceCounting") : !info.labels.length ? t("labelReplaceNone")
        : fill("labelReplaceHelp", {images: info.images, folder: hooks.name(place.folder)});
      $("labelReplaceModelRow").classList.toggle("hidden", !model);
      $("labelReplaceModelText").textContent = fill("labelReplaceModel", {count: model});
      $("labelReplaceModel").disabled = busy;
      list.replaceChildren(...entries.map(({label, count, images}) => {
        const row = make("li", {className: "label-replace-row"}), select = picker(t("labelReplaceKeep"), label);
        row.style.setProperty("--label-color", hooks.color(label));
        select.setAttribute("aria-label", fill("labelReplaceTo", {label}));
        select.value = chosen.get(label) || "";
        select.onchange = () => { chosen.set(label, picked(select, label)); render(label); };
        row.classList.toggle("changed", !!select.value);
        row.append(make("strong", {textContent: label, title: label}),
          make("span", {textContent: fill("labelReplaceCount", {count, images})}), make("i", {textContent: "→"}), select);
        if (label === focus) queueMicrotask(() => { select.focus(); if (select.scrollIntoView) select.scrollIntoView({block: "nearest"}); });
        return row;
      }));
      all.classList.toggle("hidden", entries.length < 2);
      if (entries.length > 1) {
        const select = picker(t("labelReplaceAll"));
        select.setAttribute("aria-label", t("labelReplaceAll"));
        select.onchange = () => {
          const label = picked(select, entries[0].label);
          if (label) for (const entry of entries) chosen.set(entry.label, entry.label === label ? "" : label);
          render();
        };
        all.replaceChildren(select);
      }
      const {count} = info ? plan(entries, chosen) : {count: 0};
      $("labelReplaceStart").textContent = busy ? t("labelReplaceWorking") : count ? fill("labelReplaceStart", {count}) : t("labelReplaceStartNone");
      $("labelReplaceStart").disabled = busy || !count;
      $("labelReplaceCancel").disabled = busy;
      $("labelReplaceStatus").textContent = [error, info && info.unreadable.length ? fill("labelReplaceUnreadable", {names: info.unreadable.slice(0, 5).join(", ")
        + (info.unreadable.length > 5 ? ` … (${info.unreadable.length})` : "")}) : ""].filter(Boolean).join("\n");
      const last = info && info.last;
      $("labelReplaceLast").classList.toggle("hidden", !last);
      if (last) $("labelReplaceLastText").textContent = fill("labelReplaceLast", {time: new Date(last.time).toLocaleString(), changes: named(last.changes), count: last.count, images: last.images});
      $("labelReplaceUndo").disabled = busy;
    }

    /** from: the label whose row gets the focus, for example the one that was right-clicked. */
    async function open(from = "") {
      if (busy || dialog.open || !await hooks.ready()) return;
      place = hooks.place(); info = null; chosen = new Map(); added = []; error = "";
      const opened = place;
      $("labelReplaceModel").checked = false;
      render();
      dialog.showModal();
      try {
        const found = await api("/labels/usage", opened);
        if (place !== opened) return;
        info = found;
      } catch (problem) { error = `${t("error")}: ${problem.message}`; }
      render(from);
    }

    async function start() {
      const {changes, count} = plan(shown(), chosen), only_model = $("labelReplaceModel").checked, target = place;
      if (busy || !count) return;
      busy = true; error = ""; render();
      let result = null;
      try {
        result = await hooks.hold(() => api("/labels/replace", {...target, changes, only_model}));
      } catch (problem) { error = `${t("error")}: ${message(problem)}`; }
      finally { busy = false; }
      if (!result) { if (dialog.open) render(); else toast(error); return; }
      dialog.close();
      await hooks.changed(target, result.changes, !only_model);
      toast(fill("labelReplaceDone", result), {label: t("labelReplaceUndo"), run: () => perform(() => undo(target, result.id))});
    }

    async function undo(target, id) {
      if (busy || !await hooks.ready()) return;
      busy = true;
      if (dialog.open) { error = ""; render(); }
      try {
        const result = await hooks.hold(() => api("/labels/replace-undo", {project: target.project, id}));
        dialog.close();
        await hooks.changed(target, {}, false);
        toast(fill("labelReplaceUndone", result) + (result.kept ? " " + fill("labelReplaceKept", {count: result.kept}) : ""));
      } catch (problem) {
        if (!dialog.open) throw Error(message(problem));
        error = `${t("error")}: ${message(problem)}`;
      } finally {
        busy = false;
        if (dialog.open) render();
      }
    }

    $("labelReplaceModel").onchange = () => render();
    $("labelReplaceStart").onclick = () => perform(start);
    $("labelReplaceUndo").onclick = () => perform(() => undo(place, info.last.id));
    $("labelReplaceCancel").onclick = () => dialog.close();
    dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
    return {open, get isOpen() { return !!dialog.open; }};
  }
  return {texts, rows, plan, create};
})();

if (typeof module === "object" && module.exports) module.exports = labelReplacer;
