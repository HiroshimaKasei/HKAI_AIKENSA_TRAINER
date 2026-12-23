const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

// The Train page's own scripts with the page's own setScope and scanLabels, on stand-in elements and a scripted server.
const read = name => readFileSync(join(__dirname, "..", name), "utf8");
const page = read("index.html");
const source = (from, to) => page.slice(page.indexOf(from), page.indexOf(to));
const FUNCTIONS = source("function setScope(", "async function switchScope(") + source("function renderLabelSummary(", '$("scanLabels").onclick');
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)); };

function app({labels = {}, models = {}, runs = {}} = {}) {
  const elements = {}, calls = [];
  const state = {running: {trainings: [], jobs: 0}, unsaved: false};
  const make = id => {
    const classes = new Set();
    return {id, value: "", textContent: "", className: "", disabled: false, checked: false, dataset: {}, style: {}, options: [], children: [],
      classList: {contains: name => classes.has(name), add: (...names) => names.forEach(name => classes.add(name)), remove: (...names) => names.forEach(name => classes.delete(name)),
        toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }},
      setAttribute() {}, removeAttribute() {}, removeAttributeNS() {}, addEventListener() {}, contains: () => false, append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = items; }, querySelectorAll: () => [], querySelector: () => make("")};
  };
  const $ = id => elements[id] ||= make(id);
  Object.defineProperty($("trainClasses"), "parentElement", {value: make("")});
  const context = {
    text: {en: {}, ja: {}}, lang: "en", $, project: "", rootProject: "", currentWorkflow: null, workflows: [], scopeReady: false, scopeBusy: false,
    activeProjectEntry: null, labelScanResult: null, gpu: null, classReviewLogic: {}, console,
    t: key => context.text.en[key] || key,
    localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, setTimeout: () => 0, clearTimeout() {},
    joinPath: (base, name) => base + (base.startsWith("/") ? "/" : "\\") + name,
    requireProject() {}, resetClassFolders() {}, renderWorkflows() {}, renderProjectExplorer() {}, renderRuns() {}, translate() {}, updateRisk() {}, updateSourceMode() {},
    refreshGpu: async () => {}, perform: async action => action(), confirm: () => true, toast() {},
    updateTask() {
      const task = $("trainTask").value;
      $("trainModel").value = $("modelVersion").value + $("modelSize").value + (task === "pose" ? "-pose" : "") + ".pt";
      context.retrainForm.taskChanged();
    },
    document: {activeElement: null, createElement: make, querySelector: () => make(""), querySelectorAll: () => []},
    workflowUI: {page: "training", render() {}, navigate: async () => true},
    runGroups: {label: id => id === "r1" ? "Run 1 · Default" : "", trainTarget: () => "Default"},
    labelEditor: {hasUnsaved: () => state.unsaved},
    async api(path, data) {
      calls.push({path, data});
      if (path === "/labels/summary") return labels[data.folder];
      if (path === "/models/info") { if (!models[data.path]) throw Error("Choose an existing .pt model file"); return {path: data.path, ...models[data.path]}; }
      if (path === "/runs/progress") { if (!state.running) throw Error("closing"); return {run: null, running: state.running}; }
      throw Error(path);
    }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(FUNCTIONS, context);
  for (const name of ["training-form.js", "retrain-form.js", "training-progress.js"]) vm.runInContext(read(name), context);
  const root = "C:\\P\\Parts", path = name => name ? `${root}\\workflows\\${name}` : root;
  return {$, context, calls, state,
    // Chooses a task and opens Train, as the header and workflow.js do.
    async open(name, task = "detect") {
      context.setScope(root, name ? {name, task, path: path(name)} : null, [], runs[name] || [], null);
      context.retrainForm.opened();
      await context.scanLabels(); await settle();
    },
    async count() { await context.scanLabels(); }};
}
const counted = (labels, more) => ({images: 40, classes: Object.keys(labels).sort(), labels, unchecked: 0, overlapping: 0, ...more});
const IMAGES = {"C:\\P\\Parts\\workflows\\Clips\\images": counted({BROWN: 3, WHITE: 5}), "C:\\P\\Parts\\workflows\\Holes\\images": counted({HOLE: 4, Hole: 1}, {examples: {Hole: ["part_7"]}}),
  "C:\\P\\Parts\\workflows\\Ends\\images": counted({end: 30}, {keypoints: {1: 30}})};
const run = more => ({id: "r1", created: "2026-12-20T00:00:00+00:00", task: "detect", model: "yolo11s.pt", epochs: 100, imgsz: 960, batch: 4, device: "0",
  labeled: {source: "C:\\P\\Parts\\workflows\\Clips\\images", classes: ["WHITE", "BROWN"], validation_fraction: .3, test_fraction: 0, tile_size: null, overlap: .2, keypoints: 1}, ...more});

test("training settings belong to one task and come back with it", async () => {
  const a = app({labels: IMAGES});
  await a.open("Clips");
  Object.assign(a.$("epochs"), {value: "150"}); a.$("trainTile").value = "512"; a.$("modelSize").value = "m"; a.$("trainClasses").value = "WHITE, BROWN";
  assert.match(a.context.trainingForm.summary(), /batch 2 · tiles 512 px/);
  await a.count();
  assert.equal(a.$("trainClasses").value, "WHITE, BROWN");  // Opening Train again keeps the order.
  a.$("trainModel").value = "D:\\own.pt";
  await a.open("Clips");  // The same task, opened again from the project page.
  assert.deepEqual([a.$("epochs").value, a.$("trainModel").value, a.$("trainClasses").value], ["150", "D:\\own.pt", "WHITE, BROWN"]);
  await a.open("Holes");
  assert.deepEqual(["epochs", "trainTile", "modelSize", "trainModel", "trainClasses"].map(id => a.$(id).value), ["50", "", "n", "yolo26n.pt", "HOLE, Hole"]);
  assert.doesNotMatch(a.context.trainingForm.summary(), /tiles/);
  await a.open("Clips");
  assert.deepEqual(["epochs", "trainTile", "modelSize", "trainModel", "trainClasses"].map(id => a.$(id).value), ["150", "512", "m", "yolo26m.pt", "WHITE, BROWN"]);
  a.$("scanLabels").onclick(); await settle();
  assert.equal(a.$("trainClasses").value, "BROWN, WHITE");  // Find classes starts again in alphabetical order.
  a.context.trainingForm.forgetProject(path => path.startsWith("C:\\P\\Parts"));
  await a.open("Holes"); a.context.trainingForm.forgetProject(() => true); await a.open("Clips");
  assert.equal(a.$("epochs").value, "50");
});

test("after a restart a task goes on with its newest training", async () => {
  const a = app({labels: IMAGES, runs: {Clips: [{id: "import-1", task: "detect", status: "imported"}, run()]}});
  await a.open("Clips");
  assert.deepEqual(["epochs", "imgsz", "batch", "trainModel", "trainPercent", "valPercent", "trainClasses"].map(id => a.$(id).value),
    ["100", "960", "4", "yolo11s.pt", "70", "30", "WHITE, BROWN"]);
  await a.open("Holes");
  assert.deepEqual([a.$("epochs").value, a.$("trainPercent").value], ["50", "80"]);
});

test("the number of keypoints follows the labels", async () => {
  const a = app({labels: IMAGES});
  await a.open("Ends", "pose");
  assert.equal(a.$("trainKeypoints").value, 1);
  assert.match(a.context.trainingForm.summary(), /keypoints 1/);
  a.$("trainKeypoints").value = "2"; a.context.trainingForm.render();
  assert.match(a.$("readyDataHint").textContent, /have 1 keypoints per object, but the training is set to 2/);
  IMAGES["C:\\P\\Parts\\workflows\\Mixed\\images"] = counted({end: 31}, {keypoints: {2: 28, 1: 3}});
  await a.open("Mixed", "pose");
  assert.equal(a.$("trainKeypoints").value, "2");  // Nothing is decided for the user.
  assert.match(a.$("labelSummary").textContent, /2-point objects: 28 \/ 1-point objects: 3/);
  // A server that does not count keypoints leaves the field alone.
  IMAGES["C:\\P\\Parts\\workflows\\Old\\images"] = counted({end: 1});
  await a.open("Old", "pose");
  assert.deepEqual([a.$("trainKeypoints").value, a.$("labelSummary").textContent.includes("not the same")], ["2", false]);
});

test("the retraining choice does not follow into another task, but a retraining is continued", async () => {
  const model = "D:\\clips.pt", retrain = {names: ["WHITE", "HOLE"], added: ["BROWN"], rename: {}};
  const a = app({labels: IMAGES, models: {[model]: {task: "detect", names: ["WHITE", "HOLE"], imgsz: 1280, keypoints: null}},
    runs: {Clips: [], Again: [run({model, retrain})]}});
  await a.open("Clips");
  a.$("trainSourceMode").value = "prepared";
  await a.context.retrainForm.use(model);
  assert.deepEqual([a.$("trainSourceMode").value, a.context.retrainForm.active(), a.context.retrainForm.model(), a.$("imgsz").value], ["labeled", true, model, 1280]);
  await a.open("Holes");
  assert.deepEqual([a.context.retrainForm.active(), a.$("retrainModel").value, a.$("imgsz").value], [false, "", "640"]);
  IMAGES["C:\\P\\Parts\\workflows\\Again\\images"] = counted({BROWN: 3, WHITE: 5});
  const before = a.calls.filter(call => call.path === "/models/info").length;
  await a.open("Again");
  assert.equal(a.calls.filter(call => call.path === "/models/info").length, before + 1);
  assert.deepEqual([a.context.retrainForm.active(), a.$("imgsz").value], [true, "960"]);  // The size of the last training, not of the model.
  assert.deepEqual(JSON.parse(JSON.stringify(a.context.retrainForm.payload())), retrain);
  assert.equal(a.context.retrainForm.blockers().length, 0);
  a.context.retrainForm.forget("d:/other.pt");
  assert.equal(a.context.retrainForm.active(), true);
  a.context.retrainForm.forget(model);
  assert.deepEqual([a.context.retrainForm.active(), a.$("retrainModel").value], [false, ""]);
  // An error about a model of another type does not stay in the next task.
  await a.context.retrainForm.use("D:\\missing.pt");
  await a.open("Ends", "pose");
  assert.equal(a.context.retrainForm.active(), false);
});

test("a chosen retraining and its matches come back after a visit to another task", async () => {
  const model = "D:/clips.pt", trained = "D:\\clips.pt", info = {task: "detect", names: ["WHITE", "HOLE"], imgsz: 1280, keypoints: null};
  const a = app({labels: IMAGES, models: {[model]: info, [trained]: info},
    runs: {Clips: [run({model: trained, retrain: {names: ["WHITE", "HOLE"], added: ["BROWN"], rename: {}}})]}});
  await a.open("Clips");
  await a.context.retrainForm.use(model);  // The file dialog writes the path with other slashes than the last training.
  a.context.retrainForm.again({model, retrain: {added: [], rename: {BROWN: "HOLE"}}}); a.context.retrainForm.opened(); await settle();
  const chosen = JSON.stringify(a.context.retrainForm.payload());
  assert.match(chosen, /"rename":\{"BROWN":"HOLE"\}/);
  await a.open("Holes");
  assert.equal(a.context.retrainForm.active(), false);
  await a.open("Clips");
  assert.deepEqual([a.context.retrainForm.model(), JSON.stringify(a.context.retrainForm.payload())], [model, chosen]);
  // Going back to a new model is a choice too.
  a.context.retrainForm.off();
  await a.open("Holes"); await a.open("Clips");
  assert.equal(a.context.retrainForm.active(), false);
});

test("a training cannot start while the labels are still being counted", async () => {
  const a = app({labels: IMAGES}), summary = a.context.api;
  await a.open("Clips");
  assert.equal(a.$("startTraining").disabled, false);
  let answer;
  a.context.api = (path, data) => new Promise(resolve => { answer = () => resolve(summary(path, data)); });
  const count = a.context.scanLabels();
  assert.deepEqual([a.$("startTraining").disabled, a.$("trainBlocker").textContent], [true, "Counting the labels…"]);
  answer(); await count;
  assert.equal(a.$("startTraining").disabled, false);
  a.context.api = async () => { throw Error("The folder is gone"); };
  await assert.rejects(a.context.scanLabels());
  assert.equal(a.$("trainBlocker").textContent.includes("Counting"), false);  // A failed count does not block for ever.
});

test("opening the open task again keeps the chosen training data", async () => {
  const a = app({labels: IMAGES});
  await a.open("Clips");
  a.$("trainSourceMode").value = "prepared"; a.$("trainDataset").value = "D:\\d.yaml"; a.$("trainSource").value = "D:\\labels";
  a.context.setScope(a.context.rootProject, a.context.currentWorkflow, [], [], null);
  assert.deepEqual(["trainSourceMode", "trainDataset", "trainSource"].map(id => a.$(id).value), ["prepared", "D:\\d.yaml", "D:\\labels"]);
  await a.open("Holes");
  assert.deepEqual([a.$("trainSourceMode").value, a.$("trainDataset").value], ["labeled", ""]);
});

test("the start question lists class ids, the origin of weights and similar names", async () => {
  const a = app({labels: IMAGES});
  await a.open("Holes");
  assert.match(a.$("readyDataHint").textContent, /Same class\? HOLE \(4\) \/ Hole \(1: part_7\)/);
  assert.match(a.context.retrainForm.confirmText(), /Classes: 0 HOLE, 1 Hole/);
  a.$("trainModel").value = "C:\\P\\Parts\\workflows\\Holes\\.aikensa\\runs\\r1\\output\\weights\\best.pt";
  assert.match(a.context.trainingForm.summary(), /best\.pt \(Run 1 · Default\)/);
  a.$("trainModel").value = "C:\\P\\Other\\workflows\\Clips\\.aikensa\\runs\\r9\\output\\weights\\best.pt";
  assert.match(a.context.trainingForm.summary(), /best\.pt \(Other \/ Clips\)/);
});

test("a second start and closing the app name the trainings that are running", async () => {
  const a = app({labels: IMAGES}), progress = a.context.trainingProgress;
  a.context.text.en.confirmTrain = "Start this training?"; a.context.text.en.appCloseConfirm = "Close? Running jobs will stop.";
  await a.open("Holes");
  assert.equal(await progress.startQuestion(), "Start this training?");
  assert.equal(await progress.closeQuestion(), "Close AIKENSA Trainer?");
  a.state.running = {jobs: 1, trainings: [{project: "C:\\P\\Parts\\workflows\\Clips", id: "x", epoch: 41, epochs: 150}, {project: "C:\\P\\Parts", id: "y", epoch: null, epochs: 5}]};
  assert.match(await progress.startQuestion(), /still running: Parts \/ Clips, epoch 41 of 150 · Parts, starting\./);
  a.state.unsaved = true;
  assert.match(await progress.closeQuestion(), /cannot be resumed after closing: Parts \/ Clips[^]*Running jobs will stop[^]*Unsaved edits/);
  a.state.running = null;  // No answer: the window can still be closed.
  assert.equal(await progress.closeQuestion(), "Close? Running jobs will stop.");
  assert.equal(await progress.startQuestion(), "Start this training?");
});

test("English and Japanese texts of the training scripts have the same keys and placeholders", () => {
  const {en, ja} = app().context.text, holes = value => (value.match(/\{\w+\}/g) || []).sort().join();
  assert.deepEqual(Object.keys(ja).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) assert.equal(holes(ja[key]), holes(en[key]), key);
});
