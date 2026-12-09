Object.assign(text.en, {
  classifyImages: "Classify images", classWorkspaceHelp: "Select images from a crop batch or import a folder, then assign classes. Assignments are saved immediately in the active workspace.",
  classExplorer: "Image explorer", classImportSource: "Import image folder", classImport: "Import",
  classBatch: "Image / crop batch", classResults: "Classified results",
  classResultsHelp: "Select an image on either side, enter a class such as OK, NG or CLIPHANIRE, and assign it. Select a result to reassign or remove it.",
  classAssign: "Assign", classUnassign: "Unassign", classDiscard: "Discard",
  classOrganize: "Export classified images", classOrganizeHelp: "Exports assigned images from all completed batches into class folders. Unassigned and discarded images are excluded; originals stay unchanged.",
  classOrganizedDestination: "Class folder output (optional)", classDefaultOrganized: "Leave blank to create a new folder under the active workspace's classification\\organized.",
  classPrepare: "Prepare classification dataset", classPrepareHelp: "Use an organized export or a folder containing one subfolder per class. Crops from the same source remain in the same split.",
  classPrepareSource: "Classified images folder", classPrepareDestination: "Dataset output folder (optional)",
  classDefaultDataset: "Leave blank to create a new folder under the active workspace's classification\\datasets.",
  classSplitHelp: "Every class needs a distinct source image in each nonzero split. Percentages must total 100%.",
  classSelectImage: "Select an image first.", classNone: "No classified images yet.", classUnassigned: "Unassigned", classDiscarded: "Discarded",
  classExported: "Images exported", classExcluded: "unassigned images excluded", classPrepared: "Dataset prepared"
});
Object.assign(text.ja, {
  classifyImages: "画像の分類", classWorkspaceHelp: "切り出し結果を選ぶか画像フォルダーを取り込み、クラスを割り当てます。変更は現在の作業領域に即時保存されます。",
  classExplorer: "画像エクスプローラー", classImportSource: "取り込む画像フォルダー", classImport: "取り込む",
  classBatch: "画像・切り出し結果", classResults: "分類結果",
  classResultsHelp: "左右どちらかの画像を選び、OK・NG・CLIPHANIRE などのクラスを入力して割り当てます。結果を選択して変更・解除できます。",
  classAssign: "割り当て", classUnassign: "割り当て解除", classDiscard: "除外",
  classOrganize: "分類画像を出力", classOrganizeHelp: "完了したすべての結果から、割り当て済み画像をクラス別フォルダーに出力します。未割り当て・除外画像は含まず、元画像は変更しません。",
  classOrganizedDestination: "分類画像の出力先（任意）", classDefaultOrganized: "空欄の場合、現在の作業領域の classification\\organized に新規フォルダーを作成します。",
  classPrepare: "分類データセットの準備", classPrepareHelp: "分類画像の出力先、またはクラス別サブフォルダーを含むフォルダーを選択します。同じ元画像の切り出しは同じ分割に入ります。",
  classPrepareSource: "分類済み画像フォルダー", classPrepareDestination: "データセット出力先（任意）",
  classDefaultDataset: "空欄の場合、現在の作業領域の classification\\datasets に新規フォルダーを作成します。",
  classSplitHelp: "0% 以外の各分割にはクラスごとに異なる元画像が必要です。割合の合計は 100% にしてください。",
  classSelectImage: "先に画像を選択してください。", classNone: "分類済み画像はありません。", classUnassigned: "未割り当て", classDiscarded: "除外",
  classExported: "枚の画像を出力", classExcluded: "枚の未割り当て画像を除外", classPrepared: "データセットを作成しました"
});

(() => {
  let entries = [], selected = null, scope = "", thumbnailGeneration = 0;
  const thumbnails = new Map();
  const observer = new IntersectionObserver(records => {
    for (const record of records) {
      if (!record.isIntersecting) continue;
      observer.unobserve(record.target);
      const image = record.target, requestScope = scope, generation = thumbnailGeneration;
      const key = `${requestScope}\n${image.dataset.batch}\n${image.dataset.item}`;
      const load = thumbnails.has(key) ? Promise.resolve(thumbnails.get(key)) :
        api("/crops/thumbnail", {project: requestScope, batch: image.dataset.batch, item: Number(image.dataset.item)})
          .then(result => { thumbnails.set(key, result.image); return result.image; });
      load.then(src => { if (scope === requestScope && generation === thumbnailGeneration) image.src = src; })
        .catch(error => toast(`${t("error")}: ${error.message}`));
    }
  }, {rootMargin: "200px"});

  function itemButton(batch, item, index) {
    const button = document.createElement("button"), image = document.createElement("img"), caption = document.createElement("small");
    const name = batch.method === "import" ? item.source.split(/[\\\/]/).pop() : item.file;
    button.type = "button"; button.className = "class-item";
    button.setAttribute("aria-pressed", String(!!selected && selected.batch === batch.id && selected.item === index));
    image.alt = name; image.dataset.batch = batch.id; image.dataset.item = index;
    caption.textContent = `${name} · ${item.label === "__discard__" ? t("classDiscarded") : item.label || t("classUnassigned")}`;
    button.title = `${item.source}\n${caption.textContent}`;
    button.append(image, caption);
    button.onclick = () => { selected = {batch: batch.id, item: index}; $("classBatch").value = batch.id; render(); };
    observer.observe(image);
    return button;
  }

  function render() {
    thumbnailGeneration++;
    observer.disconnect();
    const gallery = $("classImages"), groups = $("classGroups");
    gallery.replaceChildren(); groups.replaceChildren();
    const batch = entries.find(entry => entry.id === $("classBatch").value);
    $("classBatchInfo").textContent = batch ? `${batch.status} · ${batch.items.filter(item => item.label).length} / ${batch.items.length}${batch.error ? " · " + batch.error : ""}` : t("emptyBatches");
    const query = $("classSearch").value.trim().toLocaleLowerCase(), filter = $("classFilter").value;
    if (batch && batch.status === "completed") batch.items.forEach((item, index) => {
      if (query && !`${item.source} ${item.label || ""}`.toLocaleLowerCase().includes(query)) return;
      if (filter === "unassigned" && item.label) return;
      gallery.append(itemButton(batch, item, index));
    });
    const classified = new Map();
    for (const entry of entries) if (entry.status === "completed") entry.items.forEach((item, index) => {
      if (!item.label || item.label === "__discard__") return;
      if (!classified.has(item.label)) classified.set(item.label, []);
      classified.get(item.label).push({batch: entry, item, index});
    });
    for (const [label, items] of [...classified].sort((a, b) => a[0].localeCompare(b[0]))) {
      const group = document.createElement("div"), heading = document.createElement("h3"), grid = document.createElement("div");
      group.className = "class-group"; grid.className = "class-gallery";
      heading.textContent = `${label} (${items.length})`;
      group.append(heading, grid); groups.append(group);
      items.forEach(value => grid.append(itemButton(value.batch, value.item, value.index)));
    }
    if (!classified.size) groups.textContent = t("emptyAssignments");
    const selectionBatch = selected && entries.find(entry => entry.id === selected.batch);
    const item = selectionBatch && selectionBatch.items[selected.item];
    $("classSelection").textContent = item ? `${item.source} · ${item.file} · ${item.label || t("classUnassigned")}` : t("classSelectImage");
    ["classAssign", "classUnassign", "classDiscard"].forEach(id => $(id).disabled = !item);
  }

  async function refresh(preferred = "") {
    requireProject();
    const requested = project, result = await api("/crops/list", {project: requested});
    if (project !== requested) return;
    if (scope !== requested) { selected = null; thumbnails.clear(); scope = requested; }
    entries = result.batches;
    const select = $("classBatch"), current = preferred || select.value;
    select.replaceChildren();
    for (const batch of entries) {
      const option = document.createElement("option");
      option.value = batch.id;
      option.textContent = `${batch.method || "yolo"} · ${batch.id.slice(0, 8)} · ${batch.status} · ${batch.items.length}`;
      select.append(option);
    }
    if (entries.some(batch => batch.id === current)) select.value = current;
    if (selected && !entries.some(batch => batch.id === selected.batch && batch.items[selected.item])) selected = null;
    render();
  }

  async function assign(label) {
    if (scope !== project) throw Error(t("classSelectImage"));
    if (!selected) throw Error(t("classSelectImage"));
    const requested = project, selection = {...selected};
    const buttons = ["classAssign", "classUnassign", "classDiscard"].map($);
    buttons.forEach(button => button.disabled = true);
    try {
      await api("/classification/assign", {project: requested, ...selection, label});
      if (project !== requested) return;
      const batch = entries.find(entry => entry.id === selection.batch);
      batch.items[selection.item].label = label;
      render();
    } finally {
      buttons.forEach(button => button.disabled = false);
    }
  }

  $("classBatch").onchange = render;
  $("classSearch").oninput = render;
  $("classFilter").onchange = render;
  $("classRefresh").onclick = () => perform(() => refresh());
  $("classAssign").onclick = () => perform(() => assign($("classAssignName").value.trim()));
  $("classUnassign").onclick = () => perform(() => assign(null));
  $("classDiscard").onclick = () => perform(() => assign("__discard__"));
  $("classExportOrganized").onclick = () => perform(async () => {
    requireProject();
    const requested = project, result = await api("/classification/export", {project: requested, destination: $("classOrganizedDestination").value});
    if (project !== requested) return;
    $("classPrepareSource").value = result.destination;
    $("classExportStatus").textContent = `${result.destination} · ${result.count} ${t("classExported")} · ${result.unreviewed} ${t("classExcluded")}`;
    toast($("classExportStatus").textContent);
    await navigateTo("dataset");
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
  function reset() {
    entries = []; selected = null; scope = ""; thumbnails.clear();
    $("classBatch").replaceChildren(); $("classSearch").value = ""; $("classFilter").value = "all";
    render();
  }
  window.classificationReview = {refresh, render, reset};
  let polling = false;
  setInterval(async () => {
    if (polling || scopeBusy || scope !== project || $("classifyImages").classList.contains("hidden") ||
        !entries.some(batch => ["starting", "running"].includes(batch.status))) return;
    polling = true;
    try { await perform(() => refresh()); } finally { polling = false; }
  }, 3000);
  translate();
})();
