/* "Replace labels in several images": a list of images to check, and what each label becomes. labeling.js supplies the hooks. */
var labelReplacer = (() => {
  const texts = {
    en: {
      labelReplaceOpen: "Replace in several images…", labelReplaceButton: "Replace labels…", labelReplaceTitle: "Replace labels in several images",
      labelReplaceHelp: "Check the images in the list, then choose what each label becomes. Only the checked images are changed.",
      labelReplaceCounting: "Reading the labels…", labelReplaceNone: "There are no saved labels in this folder yet.",
      labelReplaceModel: "Only model labels that are not checked yet ({count})",
      labelReplaceFilter: "Filter by name or label", labelReplaceEvery: "All {count} images", labelReplaceListed: "All {count} listed images",
      labelReplaceChecked: "{count} checked", labelReplaceCheckedHelp: "Show only the checked images", labelReplacePreview: "Point at an image in the list to see it here.",
      labelReplaceAll: "Change all to…", labelReplaceKeep: "Keep", labelReplaceTo: "New label for {label}",
      labelReplaceCount: "{count} in {images} images", labelReplaceCountNone: "not in the checked images",
      labelReplaceStart: "Replace {count} labels in {images} images", labelReplaceStartNone: "Replace labels", labelReplaceWorking: "Replacing…",
      labelReplaceDone: "{count} labels replaced in {images} images.", labelReplaceUndo: "Undo",
      labelReplaceUndone: "{count} labels are back as they were.",
      labelReplaceKept: "{count} were edited or removed since then and stay as they are.",
      labelReplaceLast: "Last replacement ({time}): {changes}. {count} labels in {images} images.",
      labelReplaceUnreadable: "Not listed, because the file cannot be read: {names}",
      labelReplaceRunning: "Label all images is still running. Wait until it has finished, or stop it first.",
      labelReplaceTraining: "A training is reading these labels. Try again when its first epoch has started."
    },
    ja: {
      labelReplaceOpen: "複数の画像で置き換え…", labelReplaceButton: "ラベルを置き換え…", labelReplaceTitle: "複数の画像のラベルを置き換え",
      labelReplaceHelp: "一覧で画像にチェックを入れ、各ラベルの変更先を選んでください。チェックした画像だけを変更します。",
      labelReplaceCounting: "ラベルを読み込んでいます…", labelReplaceNone: "このフォルダーには保存済みのラベルがまだありません。",
      labelReplaceModel: "モデルが付けた未確認のラベルのみ ({count})",
      labelReplaceFilter: "名前またはラベルで絞り込み", labelReplaceEvery: "全画像 {count} 枚", labelReplaceListed: "表示中の {count} 枚すべて",
      labelReplaceChecked: "{count} 枚を選択中", labelReplaceCheckedHelp: "チェックした画像だけを表示", labelReplacePreview: "一覧の画像にカーソルを合わせると、ここに表示されます。",
      labelReplaceAll: "すべて変更…", labelReplaceKeep: "変更しない", labelReplaceTo: "{label} の新しいラベル",
      labelReplaceCount: "{count} 件・画像 {images} 枚", labelReplaceCountNone: "選択した画像にはありません",
      labelReplaceStart: "画像 {images} 枚のラベル {count} 件を置き換え", labelReplaceStartNone: "ラベルを置き換え", labelReplaceWorking: "置き換えています…",
      labelReplaceDone: "画像 {images} 枚のラベル {count} 件を置き換えました。", labelReplaceUndo: "元に戻す",
      labelReplaceUndone: "{count} 件のラベルを元に戻しました。",
      labelReplaceKept: "{count} 件はその後編集または削除されたため、そのままです。",
      labelReplaceLast: "前回の置き換え ({time}): {changes}。画像 {images} 枚のラベル {count} 件。",
      labelReplaceUnreadable: "ファイルを読み込めないため表示していません: {names}",
      labelReplaceRunning: "全画像のラベル付けが実行中です。完了を待つか、先に停止してください。",
      labelReplaceTraining: "学習がこのラベルを読み込んでいます。最初のエポックが始まってからもう一度お試しください。"
    }
  };
  const NEW = "\u0000new", PREVIEW_HEIGHT = 170;

  // files: [{path, name, labels: {label: [annotations, unchecked ones from a model]}}] as the server gives them.
  /** The labels of a file that can be replaced: [[label, count]]. */
  const labelsOf = (file, onlyModel) => Object.entries(file.labels).map(([label, counts]) => [label, counts[onlyModel ? 1 : 0]])
    .filter(([, count]) => count).sort(([a], [b]) => a.localeCompare(b));
  /** The files to list: those that have something to replace and match the words of the filter by name or label. */
  function listed(files, query, onlyModel) {
    const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return files.filter(file => {
      const labels = labelsOf(file, onlyModel).map(([label]) => label);
      const known = [file.name, ...labels].join("\n").toLocaleLowerCase();
      return labels.length && words.every(word => known.includes(word));
    });
  }
  /** Every label of the files, with how often the checked files have it: [{label, count, images}]. */
  function rows(files, checked, onlyModel) {
    const found = new Map();
    for (const file of files) for (const [label, count] of labelsOf(file, onlyModel)) {
      const row = found.get(label) || {label, count: 0, images: 0};
      if (checked.has(file.path)) { row.count += count; row.images++; }
      found.set(label, row);
    }
    return [...found.values()].sort((a, b) => a.label.localeCompare(b.label));
  }
  /** What the choices change: {changes: {old: new}, images: [paths], count, gone: the changes after which no file has the old label}. */
  function plan(files, checked, onlyModel, chosen) {
    const changes = {}, images = [], left = new Map();
    let count = 0;
    for (const file of files) {
      const parts = checked.has(file.path) ? labelsOf(file, onlyModel).filter(([label]) => chosen.get(label) && chosen.get(label) !== label) : [];
      for (const [label, number] of parts) { changes[label] = chosen.get(label); count += number; }
      if (parts.length) images.push(file.path);
      const replaced = new Map(parts);
      for (const [label, [all]] of Object.entries(file.labels)) left.set(label, (left.get(label) || 0) + all - (replaced.get(label) || 0));
    }
    const used = new Set(Object.values(changes));
    return {changes, images, count, gone: Object.fromEntries(Object.entries(changes).filter(([label]) => !left.get(label) && !used.has(label)))};
  }

  /**
   * hooks: place() gives {project, folder}; image() the open image; labels() the labels offered; color(label);
   * newLabel(suggestion) asks for a name; thumbnail(img) loads the picture of img.dataset.path; ready() saves the open
   * image and resolves to false when nothing may be changed now; hold(action) keeps the editor still during a change;
   * changed(place, gone) shows the new labels; gone: {old: new} for labels that are not used any more.
   */
  function create({$, t, api, toast, perform, hooks}) {
    const dialog = $("labelReplaceDialog"), list = $("labelReplaceImages"), every = $("labelReplaceEvery"), filter = $("labelReplaceFilter");
    // The checked images are kept while the window is closed, so that images can be looked at in the editor in between.
    let place = null, info = null, chosen = new Map(), checked = new Set(), added = [], busy = false, error = "";
    let shown = [], onlyChecked = false, last = -1, previewed = null, previewTimer = 0;
    const fill = (key, values) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, () => value), t(key));
    const make = (tag, values = {}, ...children) => { const node = Object.assign(document.createElement(tag), values); node.append(...children); return node; };
    const named = changes => Object.entries(changes).map(pair => pair.join(" → ")).join(", ");
    const files = () => info ? info.files : [], onlyModel = () => $("labelReplaceModel").checked;
    const message = problem => /reading these labels/.test(problem.message) ? t("labelReplaceTraining")
      : /Label all images is still running/.test(problem.message) ? t("labelReplaceRunning") : problem.message;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) { observer.unobserve(entry.target); hooks.thumbnail(entry.target); }
    }, {root: list, rootMargin: "100px"});

    // A choice of labels, with own: the label of the row, which is not offered again.
    function picker(first, own = "") {
      const select = make("select", {className: "label-shape-class"});
      const labels = new Set([...files().flatMap(file => Object.keys(file.labels)), ...hooks.labels(), ...added]);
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

    // The list of images. It is built again only when other images are listed, so it keeps its place while checking.
    function renderImages() {
      observer.disconnect();
      shown = listed(files(), filter.value, onlyModel()).filter(file => !onlyChecked || checked.has(file.path)); last = -1;
      list.replaceChildren(...shown.map((file, index) => {
        const input = make("input", {type: "checkbox"}), picture = make("img", {className: "label-thumb", alt: ""});
        picture.dataset.path = file.path;
        const labels = labelsOf(file, onlyModel()).map(([label, count]) => {
          const chip = make("span", {textContent: `${label} ${count}`});
          chip.style.setProperty("--label-color", hooks.color(label));
          return chip;
        });
        const row = make("label", {className: "label-replace-image", title: file.name}, input, picture,
          make("div", {}, make("strong", {textContent: file.name}), make("small", {}, ...labels)));
        input.onclick = event => check(index, input.checked, event.shiftKey);
        input.onfocus = row.onpointerenter = () => preview(file);
        observer.observe(picture);
        return row;
      }));
      render();
    }
    // With Shift, all images from the last one that was clicked get the same check mark.
    function check(index, on, range) {
      const from = range && last >= 0 ? last : index;
      for (let at = Math.min(from, index); at <= Math.max(from, index); at++) mark(shown[at], on);
      last = index;
      render();
    }
    function mark(file, on) { if (on) checked.add(file.path); else checked.delete(file.path); }

    function preview(file) {
      if (previewed === file) return;
      previewed = file;
      clearTimeout(previewTimer);
      previewTimer = setTimeout(async () => {
        let content;
        try {
          const {image, width, height, shapes} = await api("/labels/preview", {path: file.path});
          content = make("div", {className: "label-replace-picture"}, make("img", {src: image, alt: file.name}), ...shapes.filter(shape => (shape.points || []).length).map(shape => {
            const xs = shape.points.map(point => point[0]), ys = shape.points.map(point => point[1]);
            const [left, top] = [Math.min(...xs), Math.min(...ys)], mark = make("i", {title: shape.label});
            Object.assign(mark.style, {left: `${left / width * 100}%`, top: `${top / height * 100}%`,
              width: `${(Math.max(...xs) - left) / width * 100}%`, height: `${(Math.max(...ys) - top) / height * 100}%`});
            mark.style.setProperty("--label-color", hooks.color(shape.label));
            return mark;
          }));
          Object.assign(content.style, {width: `min(100%, ${Math.round(PREVIEW_HEIGHT * width / height)}px)`, aspectRatio: `${width} / ${height}`});
        } catch (problem) { content = make("p", {className: "small", textContent: problem.message}); }
        if (previewed === file) $("labelReplacePreview").replaceChildren(content, make("span", {textContent: file.name}));
      }, 120);
    }
    function clearPreview() {
      clearTimeout(previewTimer); previewed = null;
      $("labelReplacePreview").replaceChildren(make("p", {className: "small", textContent: t("labelReplacePreview")}));
    }

    // Everything but the list of images itself. focus: the label whose choice gets the focus.
    function render(focus = "") {
      const labels = $("labelReplaceRows"), all = $("labelReplaceAll"), some = files().length > 0;
      const entries = rows(files(), checked, onlyModel()), {count, images} = plan(files(), checked, onlyModel(), chosen);
      const model = files().reduce((sum, file) => sum + Object.values(file.labels).reduce((part, counts) => part + counts[1], 0), 0);
      $("labelReplaceHelp").textContent = !info ? error ? "" : t("labelReplaceCounting") : t(some ? "labelReplaceHelp" : "labelReplaceNone");
      $("labelReplaceChoice").classList.toggle("hidden", !some);
      $("labelReplaceModelRow").classList.toggle("hidden", !model);
      $("labelReplaceModelText").textContent = fill("labelReplaceModel", {count: model});
      $("labelReplaceModel").disabled = filter.disabled = busy;
      filter.placeholder = t("labelReplaceFilter");
      filter.setAttribute("aria-label", filter.placeholder);

      [...list.children].forEach((row, index) => {
        const input = row.children[0];
        input.checked = checked.has(shown[index].path); input.disabled = busy;
        row.classList.toggle("checked", input.checked);
      });
      const marks = shown.filter(file => checked.has(file.path)).length;
      every.checked = marks > 0 && marks === shown.length;
      every.indeterminate = marks > 0 && marks < shown.length;
      every.disabled = busy || !shown.length;
      $("labelReplaceEveryText").textContent = fill(filter.value.trim() || onlyChecked ? "labelReplaceListed" : "labelReplaceEvery", {count: shown.length});
      const marked = listed(files(), "", onlyModel()).filter(file => checked.has(file.path)).length;
      $("labelReplaceChecked").textContent = fill("labelReplaceChecked", {count: marked});
      $("labelReplaceChecked").title = t("labelReplaceCheckedHelp");
      $("labelReplaceChecked").setAttribute("aria-pressed", String(onlyChecked));
      $("labelReplaceChecked").disabled = busy || (!marked && !onlyChecked);

      labels.replaceChildren(...entries.map(({label, count, images}) => {
        const row = make("li", {className: "label-replace-row"}), select = picker(t("labelReplaceKeep"), label);
        row.style.setProperty("--label-color", hooks.color(label));
        select.setAttribute("aria-label", fill("labelReplaceTo", {label}));
        select.value = chosen.get(label) || "";
        select.onchange = () => { chosen.set(label, picked(select, label)); render(label); };
        row.classList.toggle("changed", !!select.value && count > 0);
        row.classList.toggle("unused", !count);
        row.append(make("div", {}, make("strong", {textContent: label, title: label}),
          make("small", {textContent: count ? fill("labelReplaceCount", {count, images}) : t("labelReplaceCountNone")})), make("i", {textContent: "→"}), select);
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

      $("labelReplaceStart").textContent = busy ? t("labelReplaceWorking") : count ? fill("labelReplaceStart", {count, images: images.length}) : t("labelReplaceStartNone");
      $("labelReplaceStart").disabled = busy || !count;
      $("labelReplaceCancel").disabled = busy;
      $("labelReplaceStatus").textContent = [error, info && info.unreadable.length ? fill("labelReplaceUnreadable", {names: info.unreadable.slice(0, 5).join(", ")
        + (info.unreadable.length > 5 ? ` … (${info.unreadable.length})` : "")}) : ""].filter(Boolean).join("\n");
      const recent = info && info.last;
      $("labelReplaceLast").classList.toggle("hidden", !recent);
      if (recent) $("labelReplaceLastText").textContent = fill("labelReplaceLast", {time: new Date(recent.time).toLocaleString(), changes: named(recent.changes), count: recent.count, images: recent.images});
      $("labelReplaceUndo").disabled = busy;
    }

    /** from: a label that was right-clicked in the open image. Its choice gets the focus and the image is checked. */
    async function open(from = "") {
      if (busy || dialog.open || !await hooks.ready()) return;
      const before = place, opened = place = hooks.place();
      if (!before || before.project !== place.project || before.folder !== place.folder) checked = new Set();
      info = null; chosen = new Map(); added = []; error = "";
      $("labelReplaceModel").checked = onlyChecked = false; filter.value = "";
      clearPreview(); renderImages();
      dialog.showModal();
      try {
        const found = await api("/labels/usage", opened);
        if (place !== opened) return;
        info = found;
        const paths = new Set(info.files.map(file => file.path));
        checked = new Set([...checked].filter(path => paths.has(path)));
        if (from && paths.has(hooks.image())) checked.add(hooks.image());
      } catch (problem) { error = `${t("error")}: ${problem.message}`; }
      renderImages();
      render(from);
      const at = shown.findIndex(file => file.path === hooks.image());
      if (at < 0) return;
      preview(shown[at]);
      if (list.children[at].scrollIntoView) list.children[at].scrollIntoView({block: "center"});
    }

    async function start() {
      const {changes, count, images, gone} = plan(files(), checked, onlyModel(), chosen), only_model = onlyModel(), target = place;
      if (busy || !count) return;
      busy = true; error = ""; render();
      let result = null;
      try {
        result = await hooks.hold(() => api("/labels/replace", {...target, changes, only_model, images}));
      } catch (problem) { error = `${t("error")}: ${message(problem)}`; }
      finally { busy = false; }
      if (!result) { if (dialog.open) render(); else toast(error); return; }
      checked = new Set();
      dialog.close();
      await hooks.changed(target, gone);
      toast(fill("labelReplaceDone", result), {label: t("labelReplaceUndo"), run: () => perform(() => undo(target, result.id))});
    }

    async function undo(target, id) {
      if (busy || !await hooks.ready()) return;
      busy = true;
      if (dialog.open) { error = ""; render(); }
      try {
        const result = await hooks.hold(() => api("/labels/replace-undo", {project: target.project, id}));
        dialog.close();
        await hooks.changed(target, {});
        toast(fill("labelReplaceUndone", result) + (result.kept ? " " + fill("labelReplaceKept", {count: result.kept}) : ""));
      } catch (problem) {
        if (!dialog.open) throw Error(message(problem));
        error = `${t("error")}: ${message(problem)}`;
      } finally {
        busy = false;
        if (dialog.open) render();
      }
    }

    $("labelReplaceModel").onchange = filter.oninput = renderImages;
    $("labelReplaceChecked").onclick = () => { onlyChecked = !onlyChecked; renderImages(); };
    every.onclick = () => { for (const file of shown) mark(file, every.checked); render(); };
    // The arrow keys go through the images; Space checks one.
    list.onkeydown = event => {
      const step = {ArrowDown: 1, ArrowUp: -1}[event.key], at = [...list.children].findIndex(row => row.contains(event.target));
      const row = step && list.children[at + step];
      if (!step) return;
      event.preventDefault();
      if (row) row.children[0].focus();
    };
    $("labelReplaceStart").onclick = () => perform(start);
    $("labelReplaceUndo").onclick = () => perform(() => undo(place, info.last.id));
    $("labelReplaceCancel").onclick = () => dialog.close();
    dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
    return {open, get isOpen() { return !!dialog.open; }};
  }
  return {texts, listed, rows, plan, create};
})();

if (typeof module === "object" && module.exports) module.exports = labelReplacer;
