const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

const settle = () => new Promise(resolve => setTimeout(resolve, 0));  // Counts refresh after a page change.
const PREP = {full: "importPrepFull", grid: "importTileModeGrid", ends: "importTileModeEnds"};

// Like the browser's localStorage: the saved keys are its own properties.
const newStorage = () => Object.create({getItem(key) { return Object.hasOwn(this, key) ? this[key] : null; },
  setItem(key, value) { this[key] = String(value); }, removeItem(key) { delete this[key]; }});

function setup({workflow = null, task = "detect", workflows = [], storage = newStorage()} = {}) {
  const elements = {}, calls = {api: [], navigation: [], scopes: [], batches: [], toasts: []};
  const element = id => elements[id] ||= {
    id, value: "", textContent: "", disabled: false, checked: false, attributes: {}, dataset: {}, focused: false, children: [],
    classList: {values: new Set(), contains(name) {return this.values.has(name);},
      toggle(name, on) {if (on) this.values.add(name); else this.values.delete(name);}},
    setAttribute(name, value) {this.attributes[name] = value;}, removeAttribute(name) {delete this[name];},
    replaceChildren(...items) {this.children = items;}, append(...items) {this.children.push(...items);},
    focus() {this.focused = true;}, click() {if (this.onclick) return this.onclick();}
  };
  const state = {canLeave: true, switchResult: true, failure: null, sizes: {}, counts: {}, recipe: "detect", picked: "", timers: [], progress: {stage: null, done: 0, total: 0}};
  element("trainTask").value = task;
  element("workflowName").value = "  Inspection  ";
  element("importTileWidth").valueAsNumber = 1024;
  element("importTileHeight").valueAsNumber = 1024;
  element("importTileOverlap").valueAsNumber = 20;
  element("importShare").valueAsNumber = 100;
  element("importPrepFull").checked = true;
  element("importFromSource").checked = true;
  for (const [id, value] of [["importPrepFull", "full"], ["importTileModeGrid", "grid"], ["importTileModeEnds", "ends"],
    ["importFromSource", "source"], ["importFromFolder", "folder"]]) element(id).value = value;
  const choose = (group, id) => { for (const other of group) element(other).checked = other === id; };
  const radios = {importPrep: Object.values(PREP), importFrom: ["importFromSource", "importFromFolder"]};
  const context = {
    text: {en: {}, ja: {}}, $: element, t: key => key,
    rootProject: "C:\\project", currentWorkflow: workflow, workflows, scopeReady: true, scopeBusy: false,
    project: workflow ? workflow.path : "C:\\project", preferences: {project_parent: "C:\\projects"},
    localStorage: storage,
    joinPath: (base, name) => base.replace(/[\\/]+$/, "") + (base.startsWith("/") ? "/" : "\\") + name,
    renderWorkflows() {calls.rendered = (calls.rendered || 0) + 1;},
    requireProject() {if (!context.scopeReady) throw Error("needProject");},
    setTimeout: action => {state.timers.push(action);}, translate() {}, perform: async action => action(), toast: message => calls.toasts.push(message),
    document: {
      createElement: tag => ({tag, className: "", textContent: "", title: "", innerHTML: "", children: [],
        append(...items) {this.children.push(...items);}}),
      querySelector(selector) {
        const group = selector.match(/name="(\w+)"\]:checked/)[1];
        if (group === "workflowTask") return {value: state.recipe};
        return radios[group].map(element).find(item => item.checked);
      },
      querySelectorAll() { return [...radios.importPrep, ...radios.importFrom].map(element); }
    },
    async api(path, data) {
      calls.api.push({path, data});
      if (path === "/projects/image-size") {
        if (state.sizes[data.source] instanceof Error) throw state.sizes[data.source];
        return state.sizes[data.source];
      }
      if (path === "/projects/import-progress") return state.progress;
      if (state.importing && path.endsWith("/import")) await state.importing;
      if (path === "/browse") return {path: state.picked};
      if (path === "/datasets/export" && !state.failure) return {path: "/media/usb/Parts.aikensa.zip", images: 8, labeled: 6, size: 5 << 20};
      if (path === "/datasets/import" && !state.failure) return {name: "Clips", task: "detect", images: 8, labeled: 6};
      if (path === "/labels/images") return state.counts[data.folder] || {total: 0, labeled: 0};
      if (state.failure) throw state.failure;
      if (path === "/projects/import") return {count: 12};
      if (path === "/classification/import") return {count: 12, id: "tile-batch"};
      return path === "/workflows/list" ? {workflows: [{name: "Inspection", task: "detect", path: "C:\\project\\workflows\\Inspection"}]} : {name: "Inspection", task: data.task, path: "C:\\project\\workflows\\Inspection"};
    },
    async switchScope(...args) {
      calls.scopes.push(args);
      if (state.switchResult) { context.currentWorkflow = args[1]; context.project = args[1] ? args[1].path : args[0]; }
      return state.switchResult;
    },
    window: {
      labelEditor: {canLeave: () => state.canLeave},
      classificationReview: {async refresh(id) {calls.batches.push(id);}},
      workflowUI: {
        page: "images",
        render() {},
        async navigate(target) { calls.navigation.push(target); context.window.workflowUI.page = target; return true; }
      }
    }
  };
  context.navigateTo = target => context.window.workflowUI.navigate(target);
  vm.runInNewContext(readFileSync(join(__dirname, "..", "training-plan.js"), "utf8"), context);
  const prep = async name => { choose(radios.importPrep, PREP[name]); await element(PREP[name]).onchange(); };
  const from = async name => { choose(radios.importFrom, name === "source" ? "importFromSource" : "importFromFolder"); await element("importFromFolder").onchange(); };
  return {element, storage, calls, context, state, prep, from};
}

const TASK = {name: "Parts", task: "detect", path: "C:\\project\\workflows\\Parts"};
const POSE = {name: "Ends", task: "pose", path: "C:\\project\\workflows\\Ends"};

test("a new task starts empty and offers the project's source images on its Images page", async () => {
  for (const task of ["detect", "pose", "classify"]) {
    const s = setup();
    s.state.recipe = task;
    s.state.counts["C:\\project\\images"] = {total: 6, labeled: 0};
    await s.context.navigateTo("dashboard"); await settle();  // The project page counts the source images.
    s.calls.navigation.length = 0;
    await s.element("createWorkflow").onclick();
    const request = s.calls.api.find(call => call.path === "/workflows/create");
    assert.deepEqual(JSON.parse(JSON.stringify(request.data)), {project: "C:\\project", name: "Inspection", task});
    assert.equal(s.calls.scopes.length, 1);
    assert.deepEqual(s.calls.navigation, []);  // switchScope itself opens the task's Images page.
    assert.equal(s.context.scopeBusy, false);
    if (task !== "classify") {
      assert.equal(s.element("importFromSource").checked, true);
      assert.equal(s.element("importPrepFull").checked, true);
      assert.equal(s.element("imageImportStatus").textContent, "taskCreated");
    }
    if (task === "pose") assert.equal(s.element("trainKeypoints").value, "2");
  }
});

test("without source images a new task offers another folder instead", async () => {
  const s = setup();
  await s.element("createWorkflow").onclick();
  assert.equal(s.element("importFromSource").checked, false);
  assert.equal(s.element("importFromFolder").checked, true);
});

test("part classification starts with crops rather than importing whole images", async () => {
  const s = setup();
  s.state.recipe = "crops";
  await s.element("createWorkflow").onclick();
  const request = s.calls.api.find(call => call.path === "/workflows/create");
  assert.equal(request.data.task, "classify");
  assert.equal("source" in request.data, false);
  assert.equal(s.element("cropSource").value, "C:\\project\\images");
  assert.deepEqual(s.calls.navigation, ["crops"]);
});

test("a task needs a name, and a failed creation releases busy state and keeps the name", async () => {
  const empty = setup();
  empty.element("workflowName").value = "   ";
  await assert.rejects(empty.element("createWorkflow").onclick(), /needTaskName/);
  assert.equal(empty.calls.api.length, 0);
  const s = setup();
  s.state.failure = Error("A workspace with this name already exists");
  await assert.rejects(s.element("createWorkflow").onclick(), /already exists/);
  assert.equal(s.context.scopeBusy, false);
  assert.equal(s.element("createWorkflow").disabled, false);
  assert.equal(s.element("workflowName").value, "  Inspection  ");
  assert.equal(s.calls.scopes.length, 0);
});

test("the project page lists tasks with image counts and toggles the new task form", async () => {
  const s = setup({workflows: [TASK, {name: "Sort", task: "classify", path: "C:\\project\\workflows\\Sort"}]});
  s.state.counts["C:\\project\\workflows\\Parts\\images"] = {total: 40, labeled: 12};
  s.state.counts["C:\\project\\images"] = {total: 9, labeled: 0};
  await s.context.navigateTo("dashboard"); await settle();
  const cards = s.element("taskCards").children;
  assert.equal(cards.length, 2);
  assert.equal(cards[0].children[3].textContent, "imageLabeled");
  assert.equal(cards[1].children[3].textContent, "");  // Classification images live in class batches.
  assert.equal(s.element("sourceCount").textContent, "imageTotal");
  assert.equal(s.element("newTaskPanel").classList.contains("hidden"), true);
  s.element("newTaskOpen").onclick();
  assert.equal(s.element("newTaskPanel").classList.contains("hidden"), false);
  assert.equal(s.element("workflowName").focused, true);
  s.element("newTaskCancel").onclick();
  assert.equal(s.element("newTaskPanel").classList.contains("hidden"), true);
  const none = setup();
  await none.context.navigateTo("dashboard"); await settle();
  assert.equal(none.element("taskCards").children[0].textContent, "noTasks");
});

test("opening a task with images continues to annotation; an empty one stays on Images", async () => {
  for (const total of [5, 0]) {
    const s = setup({workflows: [TASK]});
    s.state.counts["C:\\project\\workflows\\Parts\\images"] = {total, labeled: 0};
    await s.context.navigateTo("dashboard"); await settle();
    s.calls.navigation.length = 0;
    await s.element("taskCards").children[0].onclick();
    assert.equal(s.calls.scopes[0][1], TASK);
    assert.deepEqual(s.calls.navigation, total ? ["review"] : []);
  }
});

test("source image action switches out of a task and respects cancelled scope changes", async () => {
  for (const allow of [true, false]) {
    const s = setup({workflow: POSE, task: "pose"});
    s.state.switchResult = allow;
    await s.element("sharedImagesButton").onclick();
    assert.equal(s.calls.scopes[0][0], "C:\\project");
    assert.equal(s.calls.scopes[0][1], null);
    assert.deepEqual(s.calls.navigation, allow ? ["images"] : []);
  }
});

test("source images come from a folder, stay plain images and return to the project page", async () => {
  const s = setup({task: "classify"});
  assert.equal(s.element("importFromBlock").classList.contains("hidden"), true);
  s.element("importSource").value = "C:\\incoming";
  await s.element("importImages").onclick();
  const call = s.calls.api.find(item => item.path.endsWith("/import"));
  assert.equal(call.path, "/projects/import");
  assert.deepEqual(JSON.parse(JSON.stringify(call.data)), {project: "C:\\project", source: "C:\\incoming", percent: 100});
  assert.equal(s.calls.navigation.at(-1), "dashboard");
  assert.equal(s.context.scopeBusy, false);
  assert.equal(s.element("importImages").disabled, false);
});

test("a task copies the project's source images, or a chosen folder, into the task", async () => {
  const s = setup({workflow: TASK});
  assert.equal(s.element("importFromBlock").classList.contains("hidden"), false);
  assert.equal(s.element("importFolderRow").classList.contains("hidden"), true);
  await s.element("importImages").onclick();
  let call = s.calls.api.find(item => item.path === "/projects/import");
  assert.deepEqual(JSON.parse(JSON.stringify(call.data)), {project: TASK.path, source: "C:\\project\\images", percent: 100});
  assert.equal(s.calls.navigation.at(-1), "review");
  const folder = setup({workflow: TASK});
  await folder.from("folder");
  assert.equal(folder.element("importFolderRow").classList.contains("hidden"), false);
  await assert.rejects(folder.element("importImages").onclick(), /needImportFolder/);
  folder.element("importSource").value = "C:\\more";
  await folder.element("importImages").onclick();
  call = folder.calls.api.find(item => item.path === "/projects/import");
  assert.equal(call.data.source, "C:\\more");
});

test("the preparation choice shows only its own settings and names the action", async () => {
  const s = setup({workflow: POSE, task: "pose"});
  for (const [name, hidden, button] of [["full", true, "importImages"], ["grid", false, "importTiles"], ["ends", false, "importEnds"], ["full", true, "importImages"]]) {
    await s.prep(name);
    assert.equal(s.element("importTileOptions").classList.contains("hidden"), hidden);
    assert.equal(s.element("importTileOptions").disabled, hidden);
    // Inside the shown settings, grid fields and end ranges never appear together.
    assert.equal(s.element("importTileGrid").classList.contains("hidden"), name === "ends");
    assert.equal(s.element("importTileEnds").classList.contains("hidden"), name !== "ends");
    assert.equal(s.element("importImages").textContent, button);
  }
});

test("tile width and height follow the largest image in the import source", async () => {
  const s = setup({workflow: TASK});
  const width = s.element("importTileWidth"), height = s.element("importTileHeight");
  s.state.sizes = {
    "C:\\wide": {count: 3, width: 1600, height: 600},
    "C:\\large": {count: 2, width: 4000, height: 3000},
    "C:\\small": {count: 1, width: 800, height: 500},
    "C:\\empty": {count: 0, width: 0, height: 0},
    "C:\\missing": Error("Choose an existing folder")
  };
  await s.from("folder");
  s.element("importSource").value = "C:\\wide";
  await s.prep("grid");
  assert.deepEqual([width.valueAsNumber, height.valueAsNumber, width.max, height.max], [1024, 600, "1600", "600"]);
  assert.equal(s.element("importTileLimit").textContent, "tileLimit");
  // Untouched values return to the default when larger images allow it.
  s.element("importSource").value = "C:\\large";
  await s.element("importSource").onchange();
  assert.deepEqual([width.valueAsNumber, height.valueAsNumber], [1024, 1024]);
  // A typed value is lowered to the largest image and follows it back up, never past what was typed.
  width.valueAsNumber = 900; width.onchange();
  s.element("importSource").value = "C:\\small";
  await s.element("importSource").onchange();
  assert.deepEqual([width.valueAsNumber, height.valueAsNumber], [800, 500]);
  width.valueAsNumber = 5000; width.onchange();
  assert.equal(width.valueAsNumber, 800);
  s.element("importSource").value = "C:\\large";
  await s.element("importSource").onchange();
  assert.deepEqual([width.valueAsNumber, height.valueAsNumber], [4000, 1024]);
  // An empty entry is left for import validation rather than replaced.
  height.valueAsNumber = NaN; height.onchange();
  assert.ok(Number.isNaN(height.valueAsNumber));
  height.valueAsNumber = 1024; height.onchange();
  for (const [source, message] of [["C:\\empty", "tileLimitNone"], ["C:\\missing", "error: Choose an existing folder"]]) {
    s.element("importSource").value = source;
    await s.element("importSource").onchange();
    assert.equal(s.element("importTileLimit").textContent, message);
    assert.deepEqual([width.max, height.max, height.valueAsNumber], ["", "", 1024]);
  }
});

test("tiles from the project's source images are sized from those images", async () => {
  const s = setup({workflow: TASK});
  s.state.sizes = {"C:\\project\\images": {count: 6, width: 3072, height: 512}};
  await s.prep("grid");
  assert.deepEqual([s.element("importTileWidth").valueAsNumber, s.element("importTileHeight").valueAsNumber], [1024, 512]);
});

test("a slow image size check never overrides a newer source", async () => {
  const s = setup({workflow: TASK});
  let release;
  s.state.sizes = {"C:\\slow": new Promise(resolve => { release = resolve; }), "C:\\fast": {count: 1, width: 640, height: 480}};
  await s.from("folder");
  s.element("importSource").value = "C:\\slow";
  s.element("importTileModeGrid").checked = true; s.element("importPrepFull").checked = false;
  const slow = s.element("importSource").onchange();
  assert.equal(s.element("importTileLimit").textContent, "tileLimitChecking");
  s.element("importSource").value = "C:\\fast";
  await s.element("importSource").onchange();
  release({count: 1, width: 4000, height: 3000});
  await slow;
  assert.deepEqual([s.element("importTileWidth").valueAsNumber, s.element("importTileHeight").valueAsNumber], [640, 480]);
});

test("invalid tile dimensions and overlap do not start an import", async () => {
  for (const [field, value] of [["Width", 0], ["Width", 1.5], ["Height", -1], ["Height", NaN], ["Overlap", -1], ["Overlap", 100], ["Overlap", Infinity]]) {
    const s = setup({workflow: TASK});
    await s.prep("grid");
    s.element(`importTile${field}`).valueAsNumber = value;
    const before = s.calls.api.length;
    await assert.rejects(s.element("importImages").onclick(), /invalidImportTiles/);
    assert.equal(s.calls.api.length, before);
    assert.equal(s.context.scopeBusy, false);
    assert.equal(s.element("imageImportStatus").textContent, "invalidImportTiles");
  }
});

test("grid tiles send their settings with the import", async () => {
  const s = setup({workflow: TASK});
  await s.prep("grid");
  s.element("importTileWidth").valueAsNumber = 2048;
  s.element("importTileOverlap").valueAsNumber = 0;
  await s.element("importImages").onclick();
  const call = s.calls.api.find(item => item.path === "/projects/import");
  assert.deepEqual(JSON.parse(JSON.stringify(call.data.tiling)), {width: 2048, height: 1024, overlap_percent: 0});
  assert.equal(s.element("imageImportStatus").textContent, "12 importedImages");
});

test("classification tiles import into the active task and open their review batch", async () => {
  const s = setup({workflow: {name: "Sort", task: "classify", path: "C:\\project\\workflows\\Sort"}, task: "classify"});
  await s.prep("grid");
  await s.element("importImages").onclick();
  const call = s.calls.api.find(item => item.path.endsWith("/import"));
  assert.equal(call.path, "/classification/import");
  assert.equal(call.data.project, "C:\\project\\workflows\\Sort");
  assert.equal(call.data.tiling.width, 1024);
  assert.deepEqual(s.calls.batches, ["tile-batch"]);
  assert.equal(s.calls.navigation.at(-1), "review");
});

test("failed imports leave the settings available for retry and show an inline error", async () => {
  const s = setup({workflow: TASK});
  await s.prep("grid");
  s.state.failure = Error("Unreadable image");
  const before = s.calls.navigation.length;
  await assert.rejects(s.element("importImages").onclick(), /Unreadable image/);
  assert.equal(s.context.scopeBusy, false);
  assert.equal(s.element("importImages").disabled, false);
  assert.equal(s.element("importTileOptions").disabled, false);
  assert.equal(s.element("imageImportStatus").textContent, "error: Unreadable image");
  assert.equal(s.calls.navigation.length, before);
});

test("keypoint tasks can crop left and right ends; the right range follows the widest image", async () => {
  const s = setup({workflow: POSE, task: "pose"});
  s.state.sizes = {"C:\\ends": {count: 4, width: 840, height: 300}};
  await s.from("folder");
  s.element("importSource").value = "C:\\ends";
  assert.equal(s.element("importPrepEndsLabel").classList.contains("hidden"), false);
  await s.prep("ends");
  assert.equal(s.element("importImages").textContent, "importEnds");
  assert.equal(s.element("importTileLimit").textContent, "endLimit");
  const values = ["LeftFrom", "LeftTo", "RightFrom", "RightTo"].map(id => s.element("importEnd" + id).valueAsNumber);
  assert.deepEqual(values, [0, 512, 328, 840]);
  await s.element("importImages").onclick();
  const call = s.calls.api.find(item => item.path === "/projects/import");
  assert.deepEqual(JSON.parse(JSON.stringify(call.data.tiling)), {mode: "ends", left: [0, 512], right: [328, 840]});
  assert.deepEqual(JSON.parse(s.storage[`aikensa-import:${POSE.path}`]).ends, {left: [0, 512], right: [328, 840]});
  // Edited ranges are kept when another folder is checked.
  s.element("importEndRightFrom").valueAsNumber = 300; s.element("importEndRightFrom").onchange();
  s.state.sizes["C:\\other"] = {count: 1, width: 1200, height: 300};
  s.element("importSource").value = "C:\\other";
  await s.element("importSource").onchange();
  assert.equal(s.element("importEndRightFrom").valueAsNumber, 300);
});

test("each task keeps the source and tile settings of its last import, also after a restart", async () => {
  const sizes = {"C:\\day1": {count: 35, width: 840, height: 300}, "C:\\project\\images": {count: 300, width: 5742, height: 932}};
  const card = s => [s.element("importFromSource").checked ? "source" : s.element("importSource").value,
    Object.keys(PREP).find(name => s.element(PREP[name]).checked), ...["TileWidth", "TileOverlap", "Share", "EndRightFrom", "EndRightTo"].map(id => s.element("import" + id).valueAsNumber)];
  const open = async (s, workflow) => { await s.context.switchScope("C:\\project", workflow); await s.context.navigateTo("images"); await settle(); };
  const s = setup({workflow: TASK});
  s.state.sizes = sizes;
  await open(s, TASK);
  await s.from("folder"); s.element("importSource").value = "C:\\day1"; await s.element("importSource").onchange();
  await s.prep("grid");
  s.element("importTileWidth").valueAsNumber = 640; s.element("importTileWidth").onchange();
  s.element("importTileOverlap").valueAsNumber = 30; s.element("importShare").valueAsNumber = 10;
  await s.element("importImages").onclick();
  // A second look at the same task changes nothing; another task starts with the defaults.
  await s.context.navigateTo("images"); await settle();
  assert.deepEqual(card(s).slice(0, 5), ["C:\\day1", "grid", 640, 30, 10]);
  await open(s, POSE);
  assert.deepEqual(card(s), ["source", "full", 1024, 20, 100, 5230, 5742]);
  assert.equal(s.element("importSource").value, "");
  assert.equal(s.element("imageImportStatus").textContent, "");
  await s.prep("ends");
  s.element("importEndRightFrom").valueAsNumber = 5000; s.element("importEndRightFrom").onchange();
  await s.element("importImages").onclick();
  const again = setup({workflow: TASK, storage: s.storage});  // The app was closed and started again.
  again.state.sizes = sizes;
  await open(again, POSE);
  assert.deepEqual(card(again), ["source", "ends", 1024, 20, 100, 5000, 5742]);
  await open(again, TASK);
  assert.deepEqual(card(again).slice(0, 5), ["C:\\day1", "grid", 640, 30, 100]);
  // A failed import does not count, and a deleted project leaves nothing behind.
  again.state.failure = Error("Unreadable image");
  await again.prep("full"); await assert.rejects(again.element("importImages").onclick(), /Unreadable/);
  assert.equal(JSON.parse(again.storage[`aikensa-import:${TASK.path}`]).prep, "grid");
  again.context.window.forgetImport(path => path === TASK.path);
  assert.deepEqual(Object.keys(again.storage), [`aikensa-import:${POSE.path}`]);
  await again.context.navigateTo("images");
  assert.deepEqual(card(again).slice(0, 4), ["source", "full", 1024, 20]);
});

test("detection tasks can crop left and right ends too", async () => {
  const s = setup({workflow: TASK});
  s.state.sizes = {"C:\\project\\images": {count: 6, width: 5742, height: 932}};
  s.element("labelFolder").value = "C:\\project\\workflows\\Parts\\images";
  await s.prep("ends");
  assert.equal(s.element("importPrepEndsLabel").classList.contains("hidden"), false);
  await s.element("importImages").onclick();
  const call = s.calls.api.find(item => item.path === "/projects/import");
  assert.deepEqual(JSON.parse(JSON.stringify(call.data.tiling)), {mode: "ends", left: [0, 512], right: [5230, 5742]});
  assert.equal(s.element("labelFolder").value, "");  // The editor lists the added images.
});

test("end crops are not offered in classification tasks and invalid ranges do not import", async () => {
  const s = setup({workflow: {name: "Sort", task: "classify", path: "C:\\project\\workflows\\Sort"}, task: "classify"});
  await s.prep("ends");
  assert.equal(s.element("importPrepEndsLabel").classList.contains("hidden"), true);
  assert.equal(s.element("importPrepFull").checked, true);
  for (const [from, to] of [[-1, 10], [10, 10], [1.5, 10], [0, NaN]]) {
    const p = setup({workflow: POSE, task: "pose"});
    await p.prep("ends");
    for (const [id, value] of [["LeftFrom", from], ["LeftTo", to], ["RightFrom", 0], ["RightTo", 10]]) p.element("importEnd" + id).valueAsNumber = value;
    await assert.rejects(p.element("importImages").onclick(), /invalidImportEnds/);
    assert.equal(p.calls.api.filter(item => item.path === "/projects/import").length, 0);
    assert.equal(p.context.scopeBusy, false);
  }
});

test("a share of the images can be imported and the page says how many that is", async () => {
  const s = setup({workflow: TASK});
  s.state.sizes = {"C:\\project\\images": {count: 300, width: 5742, height: 932}};
  await s.prep("full");
  const share = s.element("importShare"), hint = s.element("importShareHint");
  assert.equal(hint.textContent, "shareAll");
  s.context.t = key => key === "sharePart" ? "{count} of {total}" : key;
  for (const [value, text] of [[10, "30 of 300"], [0.1, "1 of 300"], [33.5, "101 of 300"]]) {
    share.valueAsNumber = value; share.oninput();
    assert.equal(hint.textContent, text);
  }
  share.valueAsNumber = 10;
  await s.element("importImages").onclick();
  assert.equal(s.calls.api.find(item => item.path === "/projects/import").data.percent, 10);
  const before = s.calls.api.length;
  for (const value of [0, -5, 101, NaN]) {
    share.valueAsNumber = value; share.oninput();
    assert.equal(hint.textContent, "invalidImportShare");
    await assert.rejects(s.element("importImages").onclick(), /invalidImportShare/);
  }
  assert.equal(s.calls.api.length, before);
});

test("a running import shows processed images and hides the bar when it ends or fails", async () => {
  for (const fail of [false, true]) {
    const s = setup({workflow: TASK});
    let finish;
    s.state.importing = new Promise((resolve, reject) => { finish = () => fail ? reject(Error("Disk full")) : resolve(); });
    s.state.progress = {stage: "cutting", done: 3, total: 12};
    const box = s.element("importProgress");
    const running = s.element("importImages").onclick();
    await settle();
    assert.equal(box.classList.contains("hidden"), false);
    assert.deepEqual([s.element("importProgressBar").value, s.element("importProgressBar").max], [3, 12]);
    assert.equal(s.element("importProgressText").textContent, "progressCutting (25%)");
    assert.equal(s.state.timers.length, 1);
    finish();
    if (fail) await assert.rejects(running, /Disk full/); else await running;
    assert.equal(box.classList.contains("hidden"), true);
    const before = s.calls.api.length;
    await s.state.timers[0]();  // A poll that was still waiting does nothing.
    assert.equal(s.calls.api.length, before);
  }
});

test("a dataset is exported from its task and imported as a new task of the project", async () => {
  const s = setup({workflow: TASK});
  assert.equal(s.element("exportDataset").classList.contains("hidden"), false);
  await s.element("exportDataset").onclick();  // The folder dialog was cancelled.
  assert.deepEqual(s.calls.api.map(call => call.path), ["/browse"]);
  s.state.picked = "/media/usb";
  await s.element("exportDataset").onclick();
  const call = s.calls.api.find(item => item.path === "/datasets/export");
  assert.deepEqual(JSON.parse(JSON.stringify(call.data)), {project: TASK.path, destination: "/media/usb"});
  assert.equal(s.element("datasetExportStatus").textContent, "datasetExported");
  const p = setup();
  assert.equal(p.element("exportDataset").classList.contains("hidden"), true);  // The project's own images are not a task.
  p.state.picked = "/media/usb/Parts.aikensa.zip";
  await p.element("importDataset").onclick();
  assert.deepEqual(JSON.parse(JSON.stringify(p.calls.api.find(item => item.path === "/datasets/import").data)),
    {project: "C:\\project", file: "/media/usb/Parts.aikensa.zip"});
  assert.equal(p.calls.rendered, 1);
  assert.equal(p.element("datasetImportStatus").textContent, "datasetImported");
  p.state.failure = Error("The dataset file is damaged");
  await assert.rejects(p.element("importDataset").onclick(), /damaged/);
  assert.equal(p.element("datasetImportStatus").textContent, "error: The dataset file is damaged");
  assert.equal(p.context.scopeBusy, false);
});

test("Linux projects use Linux paths", async () => {
  const s = setup({workflow: {name: "Parts", task: "detect", path: "/home/me/project/workflows/Parts"}});
  s.context.rootProject = "/home/me/project";
  await s.element("importImages").onclick();
  assert.equal(s.calls.api.find(item => item.path === "/projects/import").data.source, "/home/me/project/images");
});
