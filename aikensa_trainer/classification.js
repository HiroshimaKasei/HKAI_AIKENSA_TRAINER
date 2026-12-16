/* Classification: import of already sorted class folders, and the class review page. No boxes or keypoints here. */
const classReviewLogic = (() => {
  const DISCARD = "__discard__";
  const NAME = /^[A-Za-z0-9_-]{1,60}$/;

  /** Every image of the completed batches as one flat list. */
  function flatten(entries) {
    const list = [];
    for (const batch of entries) {
      if (batch.status !== "completed") continue;
      batch.items.forEach((item, index) => list.push({key: `${batch.id}:${index}`, batch: batch.id, index, item,
        name: batch.method === "import" ? item.source.split(/[\\/]/).pop() : item.file}));
    }
    return list;
  }

  /** OK and NG first, then the other classes by name. OK and NG are offered until another class is used. */
  function classNames(list, extra = []) {
    const names = new Set(extra);
    for (const {item} of list) if (item.label && item.label !== DISCARD) names.add(item.label);
    const rank = name => { const at = ["OK", "NG"].indexOf(name.toUpperCase()); return at < 0 ? 2 : at; };
    if ([...names].every(name => rank(name) < 2)) {
      for (const name of ["OK", "NG"]) if (![...names].some(used => used.toUpperCase() === name)) names.add(name);
    }
    return [...names].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }

  /** view: "all", "none" (no class yet), "discard" or "class:<name>". */
  function matches(entry, view, batch, query) {
    const label = entry.item.label;
    if (batch && entry.batch !== batch) return false;
    if (view === "none" && label) return false;
    if (view === "discard" && label !== DISCARD) return false;
    if (view.startsWith("class:") && label !== view.slice(6)) return false;
    return !query || `${entry.item.source} ${entry.name}`.toLocaleLowerCase().includes(query.toLocaleLowerCase());
  }

  /** Same numbers as the server's /classification/summary. */
  function summarize(list) {
    const classes = new Map();
    let unassigned = 0, discarded = 0;
    for (const {item} of list) {
      if (!item.label) unassigned++;
      else if (item.label === DISCARD) discarded++;
      else {
        if (!classes.has(item.label)) classes.set(item.label, {images: 0, sources: new Set()});
        const entry = classes.get(item.label);
        entry.images++; entry.sources.add(item.source);
      }
    }
    return {classes: classNames(list).filter(label => classes.has(label))
      .map(label => ({label, images: classes.get(label).images, sources: classes.get(label).sources.size})), unassigned, discarded};
  }

  /** What stops training (problems) and what deserves attention (warnings), as text keys with values. */
  function readiness(summary, splits = 2) {
    const problems = [], warnings = [], classes = summary.classes;
    if (classes.length < 2) problems.push({key: "classNeedTwo", values: {}});
    for (const entry of classes) if (entry.sources < splits) {
      problems.push({key: "classNeedMore", values: {label: entry.label, count: entry.sources, need: splits}});
    }
    if (!problems.length) {
      const sorted = [...classes].sort((a, b) => a.images - b.images), small = sorted[0], large = sorted[sorted.length - 1];
      const ratio = Math.round(large.images / small.images);
      if (ratio >= 5) warnings.push({key: "classImbalance", values: {large: large.label, small: small.label, ratio}});
    }
    return {problems, warnings};
  }

  /** The class a key stands for: 1-9 a class, 0 no class, X or Delete discard, undefined for other keys. */
  function labelForKey(key, classes) {
    if (key === "0") return null;
    if (key === "Delete" || key === "x" || key === "X") return DISCARD;
    return /^[1-9]$/.test(key) ? classes[Number(key) - 1] : undefined;
  }

  /** Which image to look at after a change: the first one behind the changed images that is still listed. */
  function nextFocus(before, changed, after) {
    let last = -1;
    before.forEach((key, at) => { if (changed.has(key)) last = at; });
    const listed = new Set(after);
    for (let at = last + 1; at < before.length; at++) if (listed.has(before[at])) return before[at];
    for (let at = last; at >= 0; at--) if (listed.has(before[at])) return before[at];
    return after[0] || null;
  }

  return {DISCARD, NAME, flatten, classNames, matches, summarize, readiness, labelForKey, nextFocus};
})();

Object.assign(text.en, {
  classifyImages: "Check classes",
  classWorkspaceHelp: "Each image belongs to one class. Look through the images and correct any that are in the wrong class. Changes are saved immediately.",
  classKeysHelp: "Keys: 1–9 class · 0 no class · X discard · arrows move · Ctrl+A select all · Ctrl+Z undo. Ctrl or Shift + click selects several images.",
  classAllBatches: "All imports", classBatch: "Import", classUnassigned: "No class", classDiscarded: "Discarded", classDiscard: "Discard",
  classAll: "All", classAdd: "Add class", classNewName: "New class name", classUndo: "Undo", classSelectAll: "Select all shown",
  classSelected: "{count} selected", classFullSize: "Full size", classShowMore: "Show more ({count})",
  classAssignTo: "Set class of the selected images", classInvalidName: "Class names use 1–60 letters (A–Z), numbers, underscores or hyphens.",
  classNothing: "No images here.", classAllDone: "Every image has a class. Choose All or a class above to check them.",
  classEmpty: "No images in this task yet. Add your OK and NG folders in the Images step.",
  classReady: "Ready to train", classNeedTwo: "Training needs images in at least two classes.",
  classNeedMore: "{label} has {count} source image(s); this split needs at least {need}.",
  classImbalance: "{large} has about {ratio} times as many images as {small}. A model can look accurate by always answering {large}, so check the {small} images in Results and add more {small} images if you can.",
  classLeftOut: "{count} without a class are not used.",
  classFoldersTitle: "Images already sorted into folders",
  classFoldersHelp: "For example one folder with OK images and one with NG images. Choose the folder for each class: every image in it, including subfolders, gets that class. Files are copied; your folders are not changed.",
  classImportName: "Class", classImportFolder: "Folder", classImportCount: "{count} images", classImportNone: "No images", classImportChecking: "Counting…",
  classImportAdd: "Add class", classImportParent: "Fill from a parent folder…", classImportParentHelp: "With a parent folder, each subfolder becomes one class.",
  classImportStart: "Import into classes", classImportStartCount: "Import {count} images", classImportWorking: "Copying images…",
  classImportMissing: "Choose a folder for at least one class.", classImportNameMissing: "Enter a class name for every chosen folder.",
  classImportNoSub: "No subfolder with images in that folder.",
  classImportDone: "{count} images added", classImportAssigned: "{count} images already here got their class",
  classImportSkipped: "{count} duplicates skipped", classImportConflicts: "{count} images are in more than one class folder: choose their class",
  classPlainTitle: "Images not sorted yet", classPlainHelp: "Copy images without a class. You choose the class of each image in the next step.",
  classProjectImages: "Use project source images",
  classOrganize: "Export classified images", classOrganizeHelp: "Exports assigned images from all completed batches into class folders. Unassigned and discarded images are excluded; originals stay unchanged.",
  classOrganizedDestination: "Class folder output (optional)", classDefaultOrganized: "Leave blank to create a new folder under the active workspace's classification\\organized.",
  classPrepare: "Prepare classification dataset", classPrepareHelp: "Use an organized export or a folder containing one subfolder per class. Crops from the same source remain in the same split.",
  classPrepareSource: "Classified images folder", classPrepareDestination: "Dataset output folder (optional)",
  classDefaultDataset: "Leave blank to create a new folder under the active workspace's classification\\datasets.",
  classSplitHelp: "Every class needs a distinct source image in each nonzero split. Percentages must total 100%.",
  classExported: "Images exported", classExcluded: "unassigned images excluded", classPrepared: "Dataset prepared"
});
Object.assign(text.ja, {
  classifyImages: "クラスの確認",
  classWorkspaceHelp: "画像は 1 枚ごとに 1 つのクラスに属します。画像を確認し、クラスが違うものを直してください。変更はすぐに保存されます。",
  classKeysHelp: "キー：1～9 クラス ・ 0 クラスなし ・ X 除外 ・ 矢印 移動 ・ Ctrl+A すべて選択 ・ Ctrl+Z 元に戻す。Ctrl または Shift を押しながらクリックすると複数選択できます。",
  classAllBatches: "すべての取り込み", classBatch: "取り込み", classUnassigned: "クラスなし", classDiscarded: "除外", classDiscard: "除外",
  classAll: "すべて", classAdd: "クラスを追加", classNewName: "新しいクラス名", classUndo: "元に戻す", classSelectAll: "表示中をすべて選択",
  classSelected: "{count} 枚を選択中", classFullSize: "原寸", classShowMore: "さらに表示（{count}）",
  classAssignTo: "選択した画像のクラスを設定", classInvalidName: "クラス名は半角英数字・アンダースコア・ハイフンで 1～60 文字です。",
  classNothing: "ここに画像はありません。", classAllDone: "すべての画像にクラスがあります。上の「すべて」またはクラスを選んで確認してください。",
  classEmpty: "このタスクにはまだ画像がありません。「画像」で OK と NG のフォルダーを追加してください。",
  classReady: "学習できます", classNeedTwo: "学習には 2 つ以上のクラスの画像が必要です。",
  classNeedMore: "{label} の元画像は {count} 枚です。この分割には {need} 枚以上必要です。",
  classImbalance: "{large} の画像は {small} の約 {ratio} 倍あります。常に {large} と答えるだけでも精度が高く見えるため、「結果」で {small} の画像を確認し、可能であれば {small} の画像を増やしてください。",
  classLeftOut: "クラスなしの {count} 枚は使用しません。",
  classFoldersTitle: "フォルダーに分類済みの画像",
  classFoldersHelp: "例：OK 画像のフォルダーと NG 画像のフォルダー。クラスごとにフォルダーを選ぶと、サブフォルダーを含むすべての画像にそのクラスが付きます。画像はコピーされ、元のフォルダーは変更しません。",
  classImportName: "クラス", classImportFolder: "フォルダー", classImportCount: "{count} 枚", classImportNone: "画像なし", classImportChecking: "確認中…",
  classImportAdd: "クラスを追加", classImportParent: "親フォルダーから設定…", classImportParentHelp: "親フォルダーを選ぶと、サブフォルダーがそれぞれ 1 つのクラスになります。",
  classImportStart: "クラス付きで取り込む", classImportStartCount: "{count} 枚を取り込む", classImportWorking: "画像をコピー中…",
  classImportMissing: "1 つ以上のクラスにフォルダーを指定してください。", classImportNameMissing: "選択したすべてのフォルダーにクラス名を入力してください。",
  classImportNoSub: "画像を含むサブフォルダーがありません。",
  classImportDone: "{count} 枚を追加しました", classImportAssigned: "取り込み済みの {count} 枚にクラスを付けました",
  classImportSkipped: "重複した {count} 枚は省略しました", classImportConflicts: "{count} 枚が複数のクラスのフォルダーにあります。クラスを選んでください",
  classPlainTitle: "まだ分類していない画像", classPlainHelp: "クラスなしで画像をコピーします。次の手順で 1 枚ずつクラスを選びます。",
  classProjectImages: "プロジェクトの元画像を使う",
  classOrganize: "分類画像を出力", classOrganizeHelp: "完了したすべての結果から、割り当て済み画像をクラス別フォルダーに出力します。未割り当て・除外画像は含まず、元画像は変更しません。",
  classOrganizedDestination: "分類画像の出力先（任意）", classDefaultOrganized: "空欄の場合、現在の作業領域の classification\\organized に新規フォルダーを作成します。",
  classPrepare: "分類データセットの準備", classPrepareHelp: "分類画像の出力先、またはクラス別サブフォルダーを含むフォルダーを選択します。同じ元画像の切り出しは同じ分割に入ります。",
  classPrepareSource: "分類済み画像フォルダー", classPrepareDestination: "データセット出力先（任意）",
  classDefaultDataset: "空欄の場合、現在の作業領域の classification\\datasets に新規フォルダーを作成します。",
  classSplitHelp: "0% 以外の各分割にはクラスごとに異なる元画像が必要です。割合の合計は 100% にしてください。",
  classExported: "枚の画像を出力", classExcluded: "枚の未割り当て画像を除外", classPrepared: "データセットを作成しました"
});

if (typeof document !== "undefined" && typeof IntersectionObserver !== "undefined") (() => {
  const L = classReviewLogic, PAGE = 240;
  const fill = (key, values = {}) => Object.entries(values).reduce((result, [name, value]) => result.replaceAll(`{${name}}`, value), t(key));
  const make = (tag, className = "", content = "") => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== "") node.textContent = content;
    if (tag === "button") node.type = "button";
    return node;
  };
  const basename = path => String(path || "").split(/[\\/]/).filter(Boolean).pop() || "";

  // ---- Review page -------------------------------------------------------------------------
  let entries = [], list = [], shown = [], scope = "", view = "all", batchFilter = "", limit = PAGE;
  let selected = new Set(), focus = null, anchor = null, full = false, changesMade = [], queue = Promise.resolve();
  let previewRequest = 0, previewTimer = 0, generation = 0;
  const thumbnails = new Map(), nodes = new Map();

  const extraKey = () => `aikensa-classes:${scope}`;
  function extraClasses() {
    try {
      const saved = JSON.parse(localStorage.getItem(extraKey()) || "[]");
      return Array.isArray(saved) ? saved.filter(name => L.NAME.test(name)) : [];
    } catch { return []; }
  }
  const classes = () => L.classNames(list, extraClasses());
  const tone = name => ({OK: "ok", NG: "ng"})[name.toUpperCase()] || "other";
  const labelText = label => label === L.DISCARD ? t("classDiscarded") : label || t("classUnassigned");
  const labelTone = label => !label ? "none" : label === L.DISCARD ? "discard" : tone(label);
  const byKey = key => list.find(entry => entry.key === key);

  const observer = new IntersectionObserver(records => {
    for (const record of records) {
      if (!record.isIntersecting) continue;
      observer.unobserve(record.target);
      loadThumbnail(record.target);
    }
  }, {rootMargin: "300px"});

  function loadThumbnail(image) {
    const requestScope = scope, current = generation, key = image.dataset.key, entry = byKey(key);
    if (!entry) return;
    api("/crops/thumbnail", {project: requestScope, batch: entry.batch, item: entry.index}).then(result => {
      if (scope !== requestScope) return;
      thumbnails.set(key, result.image);
      if (current === generation) image.src = result.image;
      else if (nodes.has(key)) nodes.get(key).querySelector("img").src = result.image;
    }).catch(error => toast(`${t("error")}: ${error.message}`));
  }

  function itemButton(entry) {
    const button = make("button", "class-item"), image = make("img"), caption = make("small");
    caption.append(make("span", `class-badge tone-${labelTone(entry.item.label)}`, labelText(entry.item.label)), entry.name);
    image.alt = entry.name; image.dataset.key = entry.key;
    // Long parts get wide thumbnails and a preview across the whole page.
    image.onload = () => { if (image.naturalWidth > image.naturalHeight * 3) $("classReview").classList.add("wide"); };
    button.title = entry.item.source;
    button.append(image, caption);
    button.onclick = event => pick(entry.key, event);
    if (thumbnails.has(entry.key)) image.src = thumbnails.get(entry.key); else observer.observe(image);
    return button;
  }

  function pick(key, event) {
    const keys = shown.map(entry => entry.key);
    if (event.shiftKey && keys.includes(anchor)) {
      const [from, to] = [keys.indexOf(anchor), keys.indexOf(key)].sort((a, b) => a - b);
      selected = new Set(keys.slice(from, to + 1));
    } else if (event.ctrlKey || event.metaKey) {
      if (selected.has(key) && selected.size > 1) selected.delete(key); else selected.add(key);
      anchor = key;
    } else { selected = new Set([key]); anchor = key; }
    focus = key;
    paint();
  }

  function renderTabs() {
    // Tab counts follow the chosen import; whether training can start depends on all of them.
    const summary = L.summarize(batchFilter ? list.filter(entry => entry.batch === batchFilter) : list), total = L.summarize(list);
    const count = name => (summary.classes.find(entry => entry.label === name) || {images: 0}).images;
    const tabs = [["all", t("classAll"), list.filter(entry => !batchFilter || entry.batch === batchFilter).length, ""],
      ...classes().map(name => [`class:${name}`, name, count(name), tone(name)]),
      ["none", t("classUnassigned"), summary.unassigned, "none"]];
    if (summary.discarded || view === "discard") tabs.push(["discard", t("classDiscarded"), summary.discarded, "discard"]);
    $("classTabs").replaceChildren(...tabs.map(([value, name, number, color]) => {
      const chip = make("button", "chip class-tab");
      if (color) chip.append(make("span", `class-dot tone-${color}`));
      chip.append(name, make("span", "class-tab-count", String(number)));
      chip.setAttribute("aria-pressed", String(view === value));
      chip.onclick = () => { view = value; limit = PAGE; selected = new Set(); focus = null; render(); };
      return chip;
    }));
    const state = L.readiness(total);
    const lines = [...state.problems, ...state.warnings].map(entry => fill(entry.key, entry.values));
    if (!state.problems.length) lines.unshift(`${t("classReady")}: ${total.classes.map(entry => `${entry.label} ${entry.images}`).join(" · ")}.`);
    if (total.unassigned) lines.push(fill("classLeftOut", {count: total.unassigned}));
    $("classReadiness").textContent = lines.join(" ");
    $("classReadiness").className = `small class-readiness ${state.problems.length || state.warnings.length ? "warn" : "ok"}`;
  }

  function renderActions() {
    const action = (label, name, key, color) => {
      const button = make("button", `btn class-action tone-${color}`);
      if (key) button.append(make("kbd", "", key));
      button.append(name);
      button.disabled = !selected.size;
      button.onclick = () => assign(label);
      return button;
    };
    $("classActions").replaceChildren(
      ...classes().map((name, at) => action(name, name, at < 9 ? String(at + 1) : "", tone(name))),
      action(null, t("classUnassigned"), "0", "none"), action(L.DISCARD, t("classDiscard"), "X", "discard"));
    $("classSelectedCount").textContent = fill("classSelected", {count: selected.size});
    $("classUndo").disabled = !changesMade.length;
    $("classSelectAll").disabled = !shown.length;
  }

  // A new selection only repaints; the gallery is rebuilt when its contents change.
  function paint() {
    for (const [key, button] of nodes) {
      button.setAttribute("aria-pressed", String(selected.has(key)));
      button.classList.toggle("current", key === focus);
    }
    const node = nodes.get(focus), gallery = $("classImages");
    if (node) {
      const top = node.offsetTop - gallery.offsetTop, bottom = top + node.offsetHeight;
      if (top < gallery.scrollTop) gallery.scrollTop = top;
      else if (bottom > gallery.scrollTop + gallery.clientHeight) gallery.scrollTop = bottom - gallery.clientHeight;
    }
    renderActions();
    renderPreview();
  }

  function renderPreview() {
    const entry = focus && byKey(focus), image = $("classPreview"), name = $("classPreviewName"), request = ++previewRequest;
    clearTimeout(previewTimer);
    $("classPreviewStage").classList.toggle("full", full);
    $("classFullSize").setAttribute("aria-pressed", String(full));
    image.classList.toggle("hidden", !entry);
    name.replaceChildren();
    if (!entry) { image.removeAttribute("src"); image.dataset.key = ""; return; }
    name.append(make("span", `class-badge tone-${labelTone(entry.item.label)}`, labelText(entry.item.label)), entry.name);
    name.title = entry.item.source;
    const wanted = `${entry.key}|${full}`;
    if (image.dataset.key === wanted) return;
    image.alt = entry.name; image.dataset.key = "";
    if (thumbnails.has(entry.key)) image.src = thumbnails.get(entry.key); else image.removeAttribute("src");
    const requestScope = scope;
    previewTimer = setTimeout(async () => {
      try {
        const result = await api(full ? "/crops/image" : "/crops/preview", {project: requestScope, batch: entry.batch, item: entry.index});
        if (request !== previewRequest || scope !== requestScope) return;
        image.src = full ? `data:image/png;base64,${result.image}` : result.image;
        image.dataset.key = wanted;
      } catch (error) { if (request === previewRequest) toast(`${t("error")}: ${error.message}`); }
    }, 60);
  }

  function refilter() {
    const query = $("classSearch").value.trim();
    shown = list.filter(entry => L.matches(entry, view, batchFilter, query));
  }

  function render() {
    generation++;
    list = L.flatten(entries);
    refilter();
    const keys = new Set(shown.map(entry => entry.key));
    selected = new Set([...selected].filter(key => keys.has(key)));
    if (!keys.has(focus)) focus = shown.length ? shown[0].key : null;
    if (!selected.size && focus) { selected.add(focus); anchor = focus; }
    const at = shown.findIndex(entry => entry.key === focus);
    while (at >= limit) limit += PAGE;
    observer.disconnect(); nodes.clear();
    const gallery = $("classImages"), top = gallery.scrollTop;
    const items = shown.slice(0, limit).map(entry => {
      const button = itemButton(entry);
      nodes.set(entry.key, button);
      return button;
    });
    if (shown.length > limit) {
      const more = make("button", "btn class-more", fill("classShowMore", {count: shown.length - limit}));
      more.onclick = () => { limit += PAGE; render(); };
      items.push(more);
    }
    if (!shown.length) {
      const done = view === "none" && list.some(entry => !batchFilter || entry.batch === batchFilter) && !$("classSearch").value.trim();
      items.push(make("p", "small class-nothing", t(done ? "classAllDone" : "classNothing")));
    }
    gallery.replaceChildren(...items);
    gallery.scrollTop = top;
    $("classEmptyCard").classList.toggle("hidden", entries.length > 0);
    $("classReview").classList.toggle("hidden", !entries.length);
    $("classBatchInfo").textContent = entries.filter(batch => batch.status !== "completed" && (!batchFilter || batch.id === batchFilter))
      .map(batch => batch.status === "failed" ? `${t("batchFailed")}${batch.error ? `: ${batch.error}` : ""}` : t("working")).join(" · ");
    renderTabs();
    paint();
  }

  async function refresh(preferred = "") {
    requireProject();
    await queue;
    const requested = project, result = await api("/crops/list", {project: requested});
    if (project !== requested) return;
    if (scope !== requested) enter(requested);
    entries = result.batches;
    if (preferred) { look("none"); batchFilter = preferred; }
    const all = make("option", "", t("classAllBatches"));
    all.value = "";
    $("classBatch").replaceChildren(all, ...entries.map(batch => {
      const name = batch.method === "import" ? String(batch.source || "").split(" + ").map(basename).join(" + ") : t("generate");
      const option = make("option", "", `${name} · ${batch.items.length} · ${batch.id.slice(0, 4)}`);
      option.value = batch.id;
      return option;
    }));
    if (!entries.some(batch => batch.id === batchFilter)) batchFilter = "";
    $("classBatch").value = batchFilter;
    $("classBatchField").classList.toggle("hidden", entries.length < 2);
    render();
  }

  // Changes show at once and are saved one after another. A failed save reloads what is really stored.
  function send(changes) {
    const requested = scope;
    queue = queue.then(() => api("/classification/assign", {project: requested, changes})).catch(async error => {
      toast(`${t("error")}: ${error.message}`);
      if (project !== requested) return;
      const result = await api("/crops/list", {project: requested});
      if (scope === requested) { changesMade = []; entries = result.batches; render(); }
    }).catch(error => toast(`${t("error")}: ${error.message}`));
  }

  function apply(changes) {
    for (const change of changes) entries.find(batch => batch.id === change.batch).items[change.item].label = change.label;
    send(changes);
  }

  function assign(label) {
    if (scope !== project || !selected.size) return;
    const targets = shown.filter(entry => selected.has(entry.key));
    const changed = targets.filter(entry => (entry.item.label || null) !== label);
    const before = shown.map(entry => entry.key), keys = new Set(targets.map(entry => entry.key));
    if (changed.length) {
      changesMade.push(changed.map(entry => ({batch: entry.batch, item: entry.index, label: entry.item.label || null})));
      if (changesMade.length > 50) changesMade.shift();
      apply(changed.map(entry => ({batch: entry.batch, item: entry.index, label})));
    }
    refilter();
    focus = L.nextFocus(before, keys, shown.map(entry => entry.key));
    selected = new Set(focus ? [focus] : []); anchor = focus;
    render();
  }

  function undo() {
    const changes = changesMade.pop();
    if (!changes || scope !== project) return;
    apply(changes);
    refilter();
    const keys = changes.map(change => `${change.batch}:${change.item}`);
    if (!shown.some(entry => entry.key === keys[0])) { look("all"); $("classBatch").value = ""; }
    selected = new Set(keys); focus = anchor = keys[0];
    render();
  }

  function move(step) {
    if (!shown.length) return;
    const at = shown.findIndex(entry => entry.key === focus), next = Math.max(0, Math.min(shown.length - 1, at + step));
    focus = anchor = shown[next].key; selected = new Set([focus]);
    if (next >= limit) render(); else paint();
  }

  function selectAll() { selected = new Set(shown.map(entry => entry.key)); paint(); }

  document.addEventListener("keydown", event => {
    if ($("classifyImages").classList.contains("hidden") || !entries.length || scopeBusy || event.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName) || document.querySelector("dialog[open]")) return;
    const key = event.key, columns = () => getComputedStyle($("classImages")).gridTemplateColumns.split(" ").length;
    if (event.ctrlKey || event.metaKey) {
      if (key.toLowerCase() === "a") selectAll();
      else if (key.toLowerCase() === "z") undo();
      else return;
    } else if (key === "ArrowRight") move(1);
    else if (key === "ArrowLeft") move(-1);
    else if (key === "ArrowDown") move(columns());
    else if (key === "ArrowUp") move(-columns());
    else {
      const label = L.labelForKey(key, classes());
      if (label === undefined) return;
      if (!event.repeat) assign(label);
    }
    event.preventDefault();
  });

  $("classBatch").onchange = () => { batchFilter = $("classBatch").value; limit = PAGE; render(); };
  $("classSearch").oninput = () => { limit = PAGE; render(); };
  $("classUndo").onclick = undo;
  $("classSelectAll").onclick = selectAll;
  $("classFullSize").onclick = $("classPreview").onclick = () => { full = !full; renderPreview(); };
  function addClass() {
    const name = $("classNewName").value.trim(), existing = classes();
    if (!L.NAME.test(name)) { toast(t("classInvalidName")); return; }
    if (!existing.some(entry => entry.toLowerCase() === name.toLowerCase())) {
      localStorage.setItem(extraKey(), JSON.stringify([...existing, name]));
    }
    $("classNewName").value = "";
    render();
  }
  $("classAdd").onclick = addClass;
  $("classNewName").onkeydown = event => { if (event.key === "Enter") { event.preventDefault(); addClass(); } };

  $("classExportOrganized").onclick = () => perform(async () => {
    requireProject();
    await queue;
    const requested = project, result = await api("/classification/export", {project: requested, destination: $("classOrganizedDestination").value});
    if (project !== requested) return;
    $("classPrepareSource").value = result.destination;
    $("classExportStatus").textContent = `${result.destination} · ${result.count} ${t("classExported")} · ${result.unreviewed} ${t("classExcluded")}`;
    toast($("classExportStatus").textContent);
  });
  $("classPrepareForm").onsubmit = event => {
    event.preventDefault();
    perform(async () => {
      requireProject();
      const requested = project, result = await api("/classification/prepare", {
        project: requested, source: $("classPrepareSource").value, destination: $("classPrepareDestination").value,
        train_percent: $("classTrainPercent").value, val_percent: $("classValPercent").value, test_percent: $("classTestPercent").value
      });
      if (project !== requested) return;
      if (currentWorkflow && currentWorkflow.task !== "classify") {
        toast(`${t("workflowExportElsewhere")} ${result.destination}`);
        return;
      }
      $("trainTask").value = "classify"; updateTask();
      $("trainSourceMode").value = "prepared"; updateSourceMode();
      $("trainDataset").value = result.destination;
      toast(`${t("classPrepared")}: ${result.destination}`);
      await navigateTo("training");
    });
  };

  // ---- Class folders on the Images page -----------------------------------------------------
  let rows = [], importing = false;
  const blankRows = names => names.map(label => ({label, folder: "", count: null}));

  function renderImportState() {
    for (const row of rows) {
      const note = row.node.querySelector(".class-import-count");
      note.textContent = row.checking ? t("classImportChecking") : row.error || (row.count === null ? "" :
        row.count ? fill("classImportCount", {count: row.count}) : t("classImportNone"));
      note.classList.toggle("bad", !!row.error || row.count === 0);
      row.node.querySelectorAll("input,button").forEach(control => { control.disabled = importing; });
      row.node.querySelector(".class-import-remove").disabled = importing || rows.length < 2;
    }
    const total = rows.reduce((sum, row) => sum + (row.count || 0), 0);
    $("classImportStart").textContent = total ? fill("classImportStartCount", {count: total}) : t("classImportStart");
    $("classImportStart").disabled = importing || rows.some(row => row.checking);
    $("classImportAdd").disabled = $("classImportParent").disabled = importing;
  }

  async function countImages(row) {
    const request = row.request = (row.request || 0) + 1;
    Object.assign(row, {count: null, error: "", checking: !!row.folder});
    renderImportState();
    if (!row.folder) return;
    let found = null, error = "";
    try { found = (await api("/classification/scan", {folder: row.folder})).folders[0]; } catch (failure) { error = failure.message; }
    if (request !== row.request) return;
    Object.assign(row, {checking: false, error, count: found ? found.count : null});
    if (found && !row.label.trim()) { row.label = found.label; row.node.querySelector("input").value = found.label; }
    renderImportState();
  }

  function renderRows() {
    $("classImportRows").replaceChildren(...rows.map((row, at) => {
      const node = row.node = make("div", "class-import-row"), name = make("input"), folder = make("input");
      const browse = make("button", "btn", t("browse")), remove = make("button", "btn class-import-remove", t("removeClassFolder"));
      name.value = row.label; name.maxLength = 60; name.placeholder = t("classImportName");
      name.setAttribute("aria-label", `${t("classImportName")} ${at + 1}`);
      folder.value = row.folder; folder.placeholder = `C:\\Images\\${row.label || "OK"}`;
      folder.setAttribute("aria-label", `${t("classImportFolder")} ${at + 1}`);
      name.oninput = () => { row.label = name.value; };
      folder.onchange = () => { row.folder = folder.value.trim(); countImages(row); };
      browse.onclick = () => perform(async () => {
        const picked = await api("/browse", {kind: "folder"});
        if (!picked.path || !rows.includes(row)) return;
        row.folder = picked.path; row.node.querySelectorAll("input")[1].value = picked.path;
        await countImages(row);
      });
      remove.onclick = () => { rows = rows.filter(entry => entry !== row); renderRows(); };
      node.append(name, folder, browse, remove, make("span", "small class-import-count"));
      return node;
    }));
    renderImportState();
  }

  $("classImportAdd").onclick = () => {
    rows.push(...blankRows([""])); renderRows();
    rows[rows.length - 1].node.querySelector("input").focus();
  };
  $("classImportParent").onclick = () => perform(async () => {
    const picked = await api("/browse", {kind: "folder"});
    if (!picked.path) return;
    const found = (await api("/classification/scan", {folder: picked.path, parent: true})).folders;
    if (!found.length) throw Error(t("classImportNoSub"));
    rows = [...rows.filter(row => row.folder && !found.some(entry => entry.folder.toLowerCase() === row.folder.toLowerCase())), ...found];
    renderRows();
  });
  $("classImportStart").onclick = () => perform(async () => {
    requireProject();
    if (scopeBusy || importing) return;
    const status = $("classImportStatus"), chosen = rows.filter(row => row.folder);
    const problem = !chosen.length ? "classImportMissing" : chosen.some(row => !row.label.trim()) ? "classImportNameMissing"
      : chosen.some(row => !L.NAME.test(row.label.trim())) ? "classInvalidName" : "";
    if (problem) { status.textContent = t(problem); throw Error(t(problem)); }
    let result;
    scopeBusy = importing = true; renderImportState(); status.textContent = t("classImportWorking");
    try {
      result = await api("/classification/import-folders", {project,
        folders: chosen.map(row => ({label: row.label.trim(), folder: row.folder}))});
      status.textContent = [["classImportDone", result.count], ["classImportAssigned", result.assigned],
        ["classImportSkipped", result.skipped], ["classImportConflicts", result.conflicts]]
        .filter(([key, count]) => count || key === "classImportDone").map(([key, count]) => fill(key, {count})).join(" · ");
      toast(status.textContent);
      rows = blankRows(rows.map(row => row.label).filter(Boolean));
    } catch (error) {
      status.textContent = `${t("error")}: ${error.message}`;
      throw error;
    } finally { scopeBusy = importing = false; renderRows(); }
    if (scope !== project) enter(project);
    look(result.conflicts ? "none" : "all");
    await navigateTo("review");
  });
  $("classProjectImages").onclick = () => {
    $("importSource").value = rootProject.replace(/[\\/]+$/, "") + "\\images";
    $("importSource").onchange();
  };

  function look(nextView) {
    view = nextView; batchFilter = ""; $("classSearch").value = "";
    selected = new Set(); focus = anchor = null; limit = PAGE;
  }
  function enter(nextScope) {
    scope = nextScope; entries = []; list = []; changesMade = []; full = false;
    thumbnails.clear(); look("all");
    $("classBatch").replaceChildren(); $("classReview").classList.remove("wide");
  }
  function reset() {
    enter("");
    rows = blankRows(["OK", "NG"]); $("classImportStatus").textContent = "";
    renderRows();
    render();
  }
  window.classificationReview = {refresh, reset, saved: () => queue, render() { renderRows(); render(); }};
  let polling = false;
  setInterval(async () => {
    if (polling || scopeBusy || scope !== project || $("classifyImages").classList.contains("hidden") ||
        !entries.some(batch => ["starting", "running"].includes(batch.status))) return;
    polling = true;
    try { await perform(() => refresh()); } finally { polling = false; }
  }, 3000);
  reset();
  translate();
})();
