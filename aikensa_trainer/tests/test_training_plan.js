const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

function setup() {
  const elements = {}, storage = new Map(), calls = {api: [], navigation: [], scopes: [], sourceModes: [], scans: 0, imports: 0, opened: [], toasts: [], batches: []};
  const element = id => elements[id] ||= {
    value: "", textContent: "", disabled: false, checked: false, attributes: {}, focused: false,
    classList: {values: new Set(), contains(name) {return this.values.has(name);},
      toggle(name, on) {if (on) this.values.add(name); else this.values.delete(name);}},
    setAttribute(name, value) {this.attributes[name] = value;},
    focus() {this.focused = true;}
  };
  const state = {navigateResult: true, canLeave: true, switchResult: true, failure: null, sizes: {}};
  element("trainSourceMode").value = "labeled";
  element("workflowName").value = "  Inspection  ";
  element("workflowTask").value = "detect";
  element("importTileWidth").valueAsNumber = 1024;
  element("importTileHeight").valueAsNumber = 1024;
  element("importTileOverlap").valueAsNumber = 20;
  element("importImages").onclick = async () => {calls.imports++;};
  for (const id of ["openProject", "createProject"]) element(id).onclick = async () => {calls.opened.push(id);};
  const context = {
    text: {en: {}, ja: {}}, $: element, t: key => key,
    rootProject: "C:\\project", currentWorkflow: null, workflows: [], scopeReady: true, scopeBusy: false,
    project: "C:\\project", preferences: {project_parent: "C:\\projects"},
    localStorage: {getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value)},
    requireProject() {if (!context.scopeReady) throw Error("needProject");},
    updateSourceMode() {calls.sourceModes.push(element("trainSourceMode").value);},
    translate() {}, perform: async action => action(), toast: message => calls.toasts.push(message),
    async api(path, data) {
      calls.api.push({path, data});
      if (path === "/projects/image-size") {
        if (state.sizes[data.source] instanceof Error) throw state.sizes[data.source];
        return state.sizes[data.source];
      }
      if (state.failure) throw state.failure;
      if (path === "/projects/import") return {count: 12};
      if (path === "/classification/import") return {count: 12, id: "tile-batch"};
      return path === "/workflows/list" ? {workflows: [{name: "Inspection"}]} : {name: "Inspection", task: data.task, path: "C:\\project\\workflows\\Inspection"};
    },
    async switchScope(...args) {calls.scopes.push(args); if (state.switchResult) context.currentWorkflow = args[1]; return state.switchResult;},
    window: {
      labelEditor: {canLeave: () => state.canLeave},
      classificationReview: {async refresh(id) {calls.batches.push(id);}},
      workflowUI: {
        render() {},
        async navigate(target) {
          calls.navigation.push(target);
          if (state.navigationError) throw state.navigationError;
          if (target === "training" && element("trainSourceMode").value === "labeled") calls.scans++;
          return state.navigateResult;
        }
      }
    }
  };
  context.navigateTo = target => context.window.workflowUI.navigate(target);
  vm.runInNewContext(readFileSync(join(__dirname, "..", "training-plan.js"), "utf8"), context);
  return {element, storage, calls, context, state};
}

test("handoff goes straight to prepared training without scanning project annotations", async () => {
  const s = setup();
  await s.element("handoffButton").onclick();
  assert.equal(s.element("trainSourceMode").value, "prepared");
  assert.deepEqual(s.calls.navigation, ["training"]);
  assert.equal(s.calls.scans, 0);
  assert.equal(s.element("trainDataset").focused, true);
});

test("cancelled and failed handoff restore the prior dataset source", async () => {
  for (const fail of [false, true]) {
    const s = setup();
    s.element("trainSourceMode").value = "reviewed";
    s.state.navigateResult = false;
    if (fail) s.state.navigationError = Error("unsaved labels");
    if (fail) await assert.rejects(s.element("handoffButton").onclick(), /unsaved labels/);
    else await s.element("handoffButton").onclick();
    assert.equal(s.element("trainSourceMode").value, "reviewed");
    assert.deepEqual(s.calls.sourceModes, ["prepared", "reviewed"]);
    assert.equal(s.element("trainDataset").focused, false);
  }
});

test("model tasks reuse project images and keypoints default to both ends", async () => {
  for (const task of ["detect", "pose", "classify"]) {
    const s = setup();
    s.element("workflowTask").value = task;
    await s.element("createWorkflow").onclick();
    const request = s.calls.api[0];
    assert.equal(request.path, "/workflows/create");
    assert.equal(request.data.task, task);
    // Classification starts empty: its images and classes come from the folders chosen next.
    assert.equal(request.data.source, task === "classify" ? "" : "C:\\project\\images");
    assert.equal(request.data.name, "Inspection");
    assert.deepEqual(s.calls.navigation, [task === "classify" ? "images" : "review"]);
    assert.equal(s.context.scopeBusy, false);
    if (task === "pose") assert.equal(s.element("trainKeypoints").value, "2");
  }
});

test("part classification starts with crops rather than importing whole images", async () => {
  const s = setup();
  s.element("workflowTask").value = "crops";
  await s.element("createWorkflow").onclick();
  assert.equal(s.calls.api[0].data.task, "classify");
  assert.equal(s.calls.api[0].data.source, "");
  assert.equal(s.element("cropSource").value, "C:\\project\\images");
  assert.deepEqual(s.calls.navigation, ["crops"]);
});

test("failed task creation releases busy state and preserves the task name", async () => {
  const s = setup();
  s.state.failure = Error("No supported images");
  await assert.rejects(s.element("createWorkflow").onclick(), /No supported images/);
  assert.equal(s.context.scopeBusy, false);
  assert.equal(s.element("createWorkflow").disabled, false);
  assert.equal(s.element("workflowName").value, "  Inspection  ");
  assert.equal(s.calls.scopes.length, 0);
});

test("source image action switches out of a task and respects cancelled scope changes", async () => {
  for (const allow of [true, false]) {
    const s = setup();
    s.context.currentWorkflow = {task: "pose"};
    s.state.switchResult = allow;
    await s.element("sharedImagesButton").onclick();
    assert.equal(s.calls.scopes[0][0], "C:\\project");
    assert.equal(s.calls.scopes[0][1], null);
    assert.deepEqual(s.calls.navigation, allow ? ["images"] : []);
  }
});

test("workflow mode is saved per project and only exposes the relevant setup", () => {
  const s = setup();
  s.element("singleMode").onclick();
  assert.equal(s.storage.get("aikensa-training-mode:C:\\project"), "single");
  assert.equal(s.element("singleMode").attributes["aria-pressed"], "true");
  assert.equal(s.element("multiTaskSetup").classList.contains("hidden"), true);
  assert.equal(s.element("singleOverview").classList.contains("hidden"), false);
  s.context.rootProject = "C:\\another";
  s.context.window.workflowUI.render();
  assert.equal(s.element("multiMode").attributes["aria-pressed"], "true");
  s.context.rootProject = "C:\\project";
  s.context.window.workflowUI.render();
  assert.equal(s.element("singleMode").attributes["aria-pressed"], "true");
});

test("shared root import always imports source images even when the root task is classification", async () => {
  const s = setup();
  s.element("trainTask").value = "classify";
  s.element("importSource").value = "C:\\incoming";
  await s.element("importImages").onclick();
  assert.equal(s.calls.imports, 0);
  assert.equal(s.calls.api[0].path, "/projects/import");
  assert.equal(s.calls.api[0].data.project, "C:\\project");
  assert.equal(s.calls.api[0].data.source, "C:\\incoming");
  assert.deepEqual(s.calls.navigation, ["dashboard"]);
  assert.equal(s.context.scopeBusy, false);
  assert.equal(s.element("importImages").disabled, false);
});

test("task imports and single-mode imports retain their existing import handler", async () => {
  for (const single of [true, false]) {
    const s = setup();
    if (single) s.element("singleMode").onclick();
    else s.context.currentWorkflow = {task: "classify"};
    await s.element("importImages").onclick();
    assert.equal(s.calls.imports, 1);
    assert.equal(s.calls.api.length, 0);
    assert.deepEqual(s.calls.navigation, []);
  }
});

test("opening and creating a project return to training setup after the existing action", async () => {
  for (const id of ["openProject", "createProject"]) {
    const s = setup();
    await s.element(id).onclick();
    assert.deepEqual(s.calls.opened, [id]);
    assert.deepEqual(s.calls.navigation, ["dashboard"]);
  }
});

test("Single selected before opening a project stays selected through the new-project fallback", async () => {
  const s = setup();
  s.context.rootProject = "";
  s.context.scopeReady = false;
  s.element("singleMode").onclick();
  assert.equal(s.storage.get("aikensa-training-mode:new"), "single");
  s.context.rootProject = "C:\\newly-opened";
  s.context.scopeReady = true;
  await s.element("openProject").onclick();
  assert.equal(s.element("singleMode").attributes["aria-pressed"], "true");
  assert.equal(s.element("singleOverview").classList.contains("hidden"), false);
  assert.equal(s.element("multiTaskSetup").classList.contains("hidden"), true);
});

test("project choices expose only the selected form and focus its input", () => {
  const s = setup();
  assert.equal(s.element("createProjectLocation").textContent, "C:\\projects");
  for (const choice of ["Open", "Create"]) {
    s.element(`choose${choice}Project`).onclick();
    for (const other of ["Open", "Create"]) {
      assert.equal(s.element(`choose${other}Project`).attributes["aria-pressed"], String(choice === other));
      assert.equal(s.element(`${other.toLowerCase()}ProjectPanel`).classList.contains("hidden"), choice !== other);
    }
    assert.equal(s.element(choice === "Create" ? "projectName" : "project").focused, true);
  }
});

test("an open project collapses the chooser until the user asks to switch", async () => {
  const s = setup();
  s.element("openProjectPanel").classList.toggle("hidden", true);
  s.context.window.workflowUI.render();
  assert.equal(s.element("projectCurrent").classList.contains("hidden"), false);
  assert.equal(s.element("projectChooser").classList.contains("hidden"), true);
  assert.equal(s.element("projectCurrentName").textContent, "project");
  s.element("projectSwitch").onclick();
  assert.equal(s.element("projectChooser").classList.contains("hidden"), false);
  assert.equal(s.element("projectChooserClose").classList.contains("hidden"), false);
  assert.equal(s.element("chooseCreateProject").focused, true);
  assert.equal(s.element("multiTaskSetup").classList.contains("hidden"), true);
  await s.element("openProject").onclick();
  assert.equal(s.element("multiTaskSetup").classList.contains("hidden"), false);
  assert.equal(s.element("projectChooser").classList.contains("hidden"), true);
  s.context.scopeReady = false;
  s.context.window.workflowUI.render();
  assert.equal(s.element("projectChooser").classList.contains("hidden"), false);
  assert.equal(s.element("projectCurrent").classList.contains("hidden"), true);
});

test("tiling settings are optional and the import action reflects the selection", () => {
  const s = setup();
  for (const enabled of [false, true, false]) {
    s.element("importTileEnabled").checked = enabled;
    s.element("importTileEnabled").onchange();
    assert.equal(s.element("importTileOptions").classList.contains("hidden"), !enabled);
    assert.equal(s.element("importTileOptions").disabled, !enabled);
    assert.equal(s.element("importTileEnabled").attributes["aria-expanded"], String(enabled));
    assert.equal(s.element("importImages").textContent, enabled ? "importTiles" : "importImages");
  }
});

test("tile width and height follow the largest image in the import source", async () => {
  const s = setup();
  const width = s.element("importTileWidth"), height = s.element("importTileHeight");
  s.state.sizes = {
    "C:\\wide": {count: 3, width: 1600, height: 600},
    "C:\\large": {count: 2, width: 4000, height: 3000},
    "C:\\small": {count: 1, width: 800, height: 500},
    "C:\\empty": {count: 0, width: 0, height: 0},
    "C:\\missing": Error("Choose an existing folder")
  };
  s.element("importSource").value = "C:\\wide";
  s.element("importTileEnabled").checked = true;
  await s.element("importTileEnabled").onchange();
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
  width.valueAsNumber = 300; width.onchange();
  s.element("importSource").value = "C:\\wide";
  await s.element("importSource").onchange();
  assert.deepEqual([width.valueAsNumber, height.valueAsNumber], [300, 600]);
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
  s.element("importTileEnabled").checked = false;
  const before = s.calls.api.length;
  await s.element("importTileEnabled").onchange();
  assert.equal(s.calls.api.length, before);
  assert.equal(s.element("importTileLimit").textContent, "");
});

test("a slow image size check never overrides a newer source", async () => {
  const s = setup();
  let release;
  s.state.sizes = {"C:\\slow": new Promise(resolve => { release = resolve; }), "C:\\fast": {count: 1, width: 640, height: 480}};
  s.element("importTileEnabled").checked = true;
  s.element("importSource").value = "C:\\slow";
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
    const s = setup();
    s.element("importTileEnabled").checked = true;
    s.element(`importTile${field}`).valueAsNumber = value;
    await assert.rejects(s.element("importImages").onclick(), /invalidImportTiles/);
    assert.equal(s.calls.api.length, 0);
    assert.equal(s.context.scopeBusy, false);
    assert.equal(s.element("imageImportStatus").textContent, "invalidImportTiles");
  }
});

test("shared tiled import sends settings to the current project then returns to setup", async () => {
  const s = setup();
  s.element("importTileEnabled").checked = true;
  s.element("importSource").value = "C:\\large-images";
  s.element("importTileWidth").valueAsNumber = 2048;
  s.element("importTileOverlap").valueAsNumber = 0;
  await s.element("importImages").onclick();
  assert.equal(s.calls.api[0].path, "/projects/import");
  assert.equal(s.calls.api[0].data.project, "C:\\project");
  assert.equal(s.calls.api[0].data.source, "C:\\large-images");
  assert.deepEqual(JSON.parse(JSON.stringify(s.calls.api[0].data.tiling)), {width: 2048, height: 1024, overlap_percent: 0});
  assert.deepEqual(s.calls.navigation, ["dashboard"]);
  assert.equal(s.element("imageImportStatus").textContent, "12 importedImages");
});

test("classification tiles import into the active task and open their review batch", async () => {
  const s = setup();
  s.context.currentWorkflow = {task: "classify"};
  s.context.project = "C:\\project\\workflows\\classifier";
  s.element("trainTask").value = "classify";
  s.element("importTileEnabled").checked = true;
  await s.element("importImages").onclick();
  assert.equal(s.calls.api[0].path, "/classification/import");
  assert.equal(s.calls.api[0].data.project, "C:\\project\\workflows\\classifier");
  assert.equal(s.calls.api[0].data.tiling.width, 1024);
  assert.deepEqual(s.calls.batches, ["tile-batch"]);
  assert.deepEqual(s.calls.navigation, ["review"]);
  assert.equal(s.calls.imports, 0);
});

test("failed tile imports leave settings available for retry and show an inline error", async () => {
  const s = setup();
  s.element("importTileEnabled").checked = true;
  s.state.failure = Error("Unreadable image");
  await assert.rejects(s.element("importImages").onclick(), /Unreadable image/);
  assert.equal(s.context.scopeBusy, false);
  assert.equal(s.element("importImages").disabled, false);
  assert.equal(s.element("importTileEnabled").disabled, false);
  assert.equal(s.element("importTileOptions").disabled, false);
  assert.equal(s.element("imageImportStatus").textContent, "error: Unreadable image");
  assert.deepEqual(s.calls.navigation, []);
});

test("pose workspaces can crop left and right ends; the right range follows the widest image", async () => {
  const s = setup();
  s.context.currentWorkflow = {task: "pose"};
  s.element("trainTask").value = "pose";
  s.state.sizes = {"C:\\ends": {count: 4, width: 840, height: 300}};
  s.element("importSource").value = "C:\\ends";
  s.element("importTileEnabled").checked = true;
  await s.element("importTileEnabled").onchange();
  assert.equal(s.element("importTileModeRow").classList.contains("hidden"), false);
  assert.equal(s.element("importTileEnds").classList.contains("hidden"), true);
  s.element("importTileModeEnds").checked = true;
  s.element("importTileModeEnds").onchange();
  assert.equal(s.element("importTileEnds").classList.contains("hidden"), false);
  assert.equal(s.element("importTileGrid").classList.contains("hidden"), true);
  assert.equal(s.element("importImages").textContent, "importEnds");
  assert.equal(s.element("importTileLimit").textContent, "endLimit");
  const values = ["LeftFrom", "LeftTo", "RightFrom", "RightTo"].map(id => s.element("importEnd" + id).valueAsNumber);
  assert.deepEqual(values, [0, 512, 328, 840]);
  await s.element("importImages").onclick();
  const call = s.calls.api.find(item => item.path === "/projects/import");
  assert.deepEqual(JSON.parse(JSON.stringify(call.data.tiling)), {mode: "ends", left: [0, 512], right: [328, 840]});
  assert.equal(s.element("imageImportStatus").textContent, "12 importedImages");
  assert.deepEqual(JSON.parse(s.storage.get("aikensa-end-crop")), {left: [0, 512], right: [328, 840]});
  // Edited ranges are kept when another folder is checked.
  s.element("importEndRightFrom").valueAsNumber = 300; s.element("importEndRightFrom").onchange();
  s.state.sizes["C:\\other"] = {count: 1, width: 1200, height: 300};
  s.element("importSource").value = "C:\\other";
  await s.element("importSource").onchange();
  assert.equal(s.element("importEndRightFrom").valueAsNumber, 300);
});

test("end crops are not offered in detection workspaces and invalid ranges do not import", async () => {
  const s = setup();
  s.context.currentWorkflow = {task: "detect"};
  s.element("trainTask").value = "detect";
  s.element("importTileEnabled").checked = true;
  s.element("importTileModeEnds").checked = true;
  await s.element("importTileEnabled").onchange();
  assert.equal(s.element("importTileModeRow").classList.contains("hidden"), true);
  assert.equal(s.element("importTileModeEnds").checked, false);
  await s.element("importImages").onclick();
  assert.deepEqual(JSON.parse(JSON.stringify(s.calls.api.at(-1).data.tiling)), {width: 1024, height: 1024, overlap_percent: 20});
  for (const [from, to] of [[-1, 10], [10, 10], [1.5, 10], [0, NaN]]) {
    const p = setup();
    p.context.currentWorkflow = {task: "pose"};
    p.element("trainTask").value = "pose";
    p.element("importTileEnabled").checked = true;
    p.element("importTileModeEnds").checked = true;
    for (const [id, value] of [["LeftFrom", from], ["LeftTo", to], ["RightFrom", 0], ["RightTo", 10]]) p.element("importEnd" + id).valueAsNumber = value;
    await assert.rejects(p.element("importImages").onclick(), /invalidImportEnds/);
    assert.equal(p.calls.api.filter(item => item.path === "/projects/import").length, 0);
    assert.equal(p.context.scopeBusy, false);
  }
});
