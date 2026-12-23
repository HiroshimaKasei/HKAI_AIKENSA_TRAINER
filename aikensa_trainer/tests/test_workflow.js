const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

function workspace(task = "detect") {
  function element(id, value = "") {
    const classes = new Set();
    return {id, value, dataset: {}, disabled: false, textContent: "", attributes: {},
      classList: {
        contains: name => classes.has(name),
        toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
        add(name) { classes.add(name); }, remove(name) { classes.delete(name); },
        [Symbol.iterator]() { return classes.values(); }
      },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; },
      click() {}
    };
  }
  const ids = ["trainTask", "cropInputOption", "classFolderOption", "detectionExport", "classificationPrepare", "task",
    "workflowPath", "workflowHint", "labelFolder", "trainSourceMode", "trainClasses",
    "reviewStepLabel", "plainImportTitle", "plainImportHelp",
    "ctxProjects", "ctxProject", "ctxSepProject", "ctxSepTask", "workflowSelect"];
  const elements = Object.fromEntries(ids.map(id => [id, element(id)]));
  elements.trainTask.value = task;
  elements.trainSourceMode.value = task === "classify" ? "reviewed" : "labeled";
  const sections = ["home", "dashboard", "images", "labeling", "classifyImages", "training", "results", "settings"].map(element);
  const stepBar = element("workflowSteps");
  const steps = ["images", "review", "training", "results"].map(id => {
    const button = element(id); button.dataset.page = id; return button;
  });
  const tools = Object.fromEntries(["select", "rectangle", "point", "line", "linestrip"].map(id => [id, element(id)]));
  const calls = {refresh: 0, scan: 0, folder: "", runs: 0, resize: 0, flush: 0, scrolls: []};
  let dirty = false, canLeave = true, autoSaves = false;
  const context = {
    text: {en: {}, ja: {}}, $: id => elements[id], t: key => key,
    project: "C:\\project\\workflows\\task", rootProject: "C:\\project", scopeReady: true, scopeBusy: false, currentWorkflow: {task},
    joinPath: (base, name) => base.replace(/[\\/]+$/, "") + (base.startsWith("/") ? "/" : "\\") + name,
    requireProject() { if (!context.scopeReady) throw Error("needProject"); },
    updateTask() {}, translate() {},
    scanLabels: async () => { calls.scan++; },
    refreshRuns: async () => { calls.runs++; },
    document: {
      body: element("body"),
      querySelectorAll(selector) {
        if (selector === "main>section") return sections;
        if (selector === "[data-page]" || selector === ".workflow-steps button") return steps;
        if (selector === "#projectList button") return [];
        throw Error(`Unexpected selector: ${selector}`);
      },
      querySelector(selector) {
        if (selector === ".workflow-steps") return stepBar;
        return tools[selector.match(/data-tool="([^"]+)"/)[1]];
      }
    },
    window: {
      scrollY: 0,
      scrollTo(x, y) { calls.scrolls.push(y); context.window.scrollY = y; },
      labelEditor: {
        hasUnsaved: () => dirty, canLeave: () => canLeave, mayLeave: async () => canLeave,
        async flushAutoSave() { calls.flush++; if (autoSaves) dirty = false; return autoSaves; },
        async openFolder(folder) { calls.folder = folder; elements.labelFolder.value = folder; return true; },
        resize() { calls.resize++; },
        reset() { dirty = false; elements.labelFolder.value = ""; return true; }
      },
      classificationReview: {async refresh() { calls.refresh++; }}
    }
  };
  vm.runInNewContext(readFileSync(join(__dirname, "..", "workflow.js"), "utf8"), context);
  return {context, elements, sections, steps, stepBar, calls, tools, ui: context.window.workflowUI,
    unsaved(allowLeave, autoSave = false) { dirty = true; canLeave = allowLeave; autoSaves = autoSave; }};
}

test("one review step routes classification to its shared batch explorer", async () => {
  const state = workspace("classify");
  await state.ui.navigate("review");
  assert.equal(state.context.document.body.classList.contains("annotating"), false);
  assert.equal(state.calls.refresh, 1);
  assert.equal(state.calls.folder, "");
  assert.equal(state.sections.find(section => section.id === "classifyImages").classList.contains("hidden"), false);
  assert.equal(state.steps.find(step => step.id === "review").attributes["aria-current"], "step");
  assert.equal(state.elements.reviewStepLabel.textContent, "stepReviewClass");
  assert.equal(state.elements.workflowHint.textContent, "hintReviewClass");
});

test("classification training shows current class counts; other tasks keep their wording", async () => {
  const state = workspace("classify");
  let loaded = 0;
  state.context.window.trainingForm = {async loadClasses() { loaded++; }};
  await state.ui.navigate("training");
  assert.equal(loaded, 1);
  const detect = workspace();
  await detect.ui.navigate("review");
  assert.equal(detect.elements.reviewStepLabel.textContent, "stepReview");
  assert.equal(detect.elements.workflowHint.textContent, "hintReview");
});

test("detection review opens workspace images and training discovers saved classes", async () => {
  const state = workspace();
  await state.ui.navigate("review");
  assert.equal(state.context.document.body.classList.contains("annotating"), true);
  assert.equal(state.calls.folder, "C:\\project\\workflows\\task\\images");
  assert.equal(state.calls.resize, 1);
  await state.ui.navigate("training");
  assert.equal(state.context.document.body.classList.contains("annotating"), false);
  assert.equal(state.calls.scan, 1);
  state.elements.trainClasses.value = "old-class";
  await state.ui.navigate("review");
  await state.ui.navigate("training");
  assert.equal(state.calls.scan, 2, "returning from review must discover newly saved classes");
  state.elements.trainSourceMode.value = "prepared";
  await state.ui.navigate("training");
  assert.equal(state.calls.scan, 2, "prepared datasets must not scan unrelated labels");
});

test("unsaved annotations block training and cancelled navigation preserves the review", async () => {
  const state = workspace();
  await state.ui.navigate("review");
  state.unsaved(false);
  await assert.rejects(state.ui.navigate("training"), /saveBeforeTrain/);
  assert.equal(await state.ui.navigate("images"), false);
  assert.equal(state.calls.scan, 0);
  assert.equal(state.sections.find(section => section.id === "labeling").classList.contains("hidden"), false);
});

test("leaving review finishes a pending auto-save before checking for unsaved labels", async () => {
  const state = workspace();
  await state.ui.navigate("review");
  state.unsaved(false, true);
  assert.equal(await state.ui.navigate("training"), true);
  assert.equal(state.calls.flush, 1);
  assert.equal(state.calls.scan, 1);
  // Staying on the editor does not save on the user's behalf.
  await state.ui.navigate("review");
  assert.equal(state.calls.flush, 1);
});

test("closed projects and active operations cannot enter another workflow stage", async () => {
  const state = workspace("pose");
  state.context.scopeReady = false;
  await assert.rejects(state.ui.navigate("review"), /needProject/);
  state.context.scopeReady = true;
  state.context.scopeBusy = true;
  assert.equal(await state.ui.navigate("results"), false);
  assert.equal(state.calls.runs, 0);
});

test("confirmed discard clears unsaved labels before leaving review", async () => {
  const state = workspace();
  await state.ui.navigate("review");
  state.unsaved(true);
  assert.equal(await state.ui.navigate("images"), true);
  assert.equal(state.context.window.labelEditor.hasUnsaved(), false);
  await state.ui.navigate("training");
  assert.equal(state.calls.scan, 1);
});

test("another step can be opened while a page still loads its data, and the newest choice stays", async () => {
  const state = workspace();
  let counted;
  state.context.scanLabels = () => new Promise((resolve, reject) => { state.calls.scan++; counted = {resolve, reject}; });
  const training = state.ui.navigate("training");
  await new Promise(resolve => setTimeout(resolve));
  assert.equal(state.ui.page, "training");
  assert.equal(await state.ui.navigate("results"), true);
  assert.deepEqual([state.ui.page, state.calls.runs], ["results", 1]);
  counted.reject(Error("Unreadable label file"));  // The page it belongs to is closed.
  assert.equal(await training, false);
  assert.equal(state.ui.page, "results");
  // Two clicks while an auto-save is still running: the second one counts.
  await state.ui.navigate("review");
  let saved;
  state.context.window.labelEditor.flushAutoSave = () => new Promise(resolve => { saved = [...saved || [], resolve]; });
  const clicks = [state.ui.navigate("images"), state.ui.navigate("results")];
  saved.forEach(resolve => resolve(true));
  assert.deepEqual(await Promise.all(clicks), [false, true]);
  assert.equal(state.ui.page, "results");
});

test("a page opens again where it was left, and another task starts at the top", async () => {
  const state = workspace();
  await state.ui.navigate("training");
  state.context.window.scrollY = 1400;
  await state.ui.navigate("results");
  state.context.window.scrollY = 300;
  await state.ui.navigate("training");
  assert.deepEqual(state.calls.scrolls, [0, 0, 1400]);
  state.context.project = "C:\\project\\workflows\\other";
  await state.ui.navigate("training");
  await state.ui.navigate("results");
  assert.deepEqual(state.calls.scrolls.slice(3), [0, 0]);
});

test("every page belongs to a step that another task can be opened at", async () => {
  const state = workspace("classify"), steps = {};
  for (const page of ["home", "images", "review", "training", "results"]) { await state.ui.navigate(page); steps[page] = state.ui.step; }
  assert.deepEqual(steps, {home: "images", images: "images", review: "review", training: "training", results: "results"});
  const detect = workspace();
  await detect.ui.navigate("review");
  assert.deepEqual([detect.ui.page, detect.ui.step], ["labeling", "review"]);
});

test("an unreadable initial image leaves the explorer accessible for recovery", async () => {
  const state = workspace();
  state.context.window.labelEditor.openFolder = async () => { throw Error("Image could not be opened"); };
  await assert.rejects(state.ui.navigate("review"), /Image could not be opened/);
  assert.equal(state.context.document.body.classList.contains("annotating"), true);
  assert.equal(state.sections.find(section => section.id === "labeling").classList.contains("hidden"), false);
  await state.ui.navigate("images");
  assert.equal(state.context.document.body.classList.contains("annotating"), false);
});

test("projects, the project page and settings have no step bar; task pages do", async () => {
  const state = workspace();
  for (const [page, bar] of [["home", false], ["dashboard", false], ["settings", false], ["images", true], ["results", true]]) {
    await state.ui.navigate(page);
    assert.equal(state.stepBar.classList.contains("hidden"), !bar, page);
    assert.equal(state.context.document.body.classList.contains(`page-${page}`), true);
  }
  // Settings and the projects list stay reachable without an open project.
  state.context.scopeReady = false;
  assert.equal(await state.ui.navigate("home"), true);
  assert.equal(await state.ui.navigate("settings"), true);
  await assert.rejects(state.ui.navigate("dashboard"), /needProject/);
});

test("the header names the project and offers the task type only for the project's own images", async () => {
  const state = workspace();
  await state.ui.navigate("dashboard");
  assert.equal(state.elements.ctxProject.textContent, "project");
  assert.equal(state.elements.ctxProject.classList.contains("active"), true);
  assert.equal(state.elements.workflowSelect.classList.contains("hidden"), false);
  assert.equal(state.elements.trainTask.classList.contains("hidden"), true);
  state.context.currentWorkflow = null;
  await state.ui.navigate("images");
  assert.equal(state.elements.trainTask.classList.contains("hidden"), false);
  state.context.scopeReady = false;
  await state.ui.navigate("home");
  assert.equal(state.elements.ctxProject.classList.contains("hidden"), true);
  assert.equal(state.elements.ctxProjects.classList.contains("active"), true);
});
