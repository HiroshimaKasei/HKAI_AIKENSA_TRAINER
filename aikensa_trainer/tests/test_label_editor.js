// Runs label-selection.js, label-autosave.js, label-replace.js and labeling.js together in a small fake page with a server in memory.
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

const TASK = "C:\\project\\workflows\\clips", OTHER = "C:\\project\\workflows\\holes";
// Fit leaves 10 pixels around the image, so it shows these images at 100%.
const SIZE = [1000, 600], CANVAS = [1020, 620], MARGIN = 10;
const box = (label, x1, y1, x2, y2) => ({label, points: [[x1, y1], [x2, y2]], group_id: null, description: "",
  shape_type: "rectangle", flags: {}, mask: null});

function editor({tasks, storage = {}, confirm = () => true, prompt = () => ""}) {
  const elements = {}, documentListeners = [], windowListeners = [], timers = new Map(), pictures = [];
  let now = 0, nextTimer = 1, active = null;

  class Element {
    constructor(tag, id = "") {
      Object.assign(this, {tagName: tag.toUpperCase(), id, childNodes: [], parent: null, dataset: {}, attributes: {}, type: "",
        value: "", checked: false, disabled: false, inert: false, open: false, scrollTop: 0, listeners: [], text: "", title: ""});
      const classes = new Set();
      this.classes = classes;
      this.classList = {contains: name => classes.has(name), add: name => classes.add(name), remove: name => classes.delete(name),
        toggle(name, on = !classes.has(name)) { if (on) classes.add(name); else classes.delete(name); return on; }};
      this.style = {setProperty() {}};
    }
    get className() { return [...this.classes].join(" "); }
    set className(value) { this.classes.clear(); value.split(" ").filter(Boolean).forEach(name => this.classes.add(name)); }
    get children() { return this.childNodes; }
    get firstElementChild() { return this.childNodes[0] || null; }
    get lastElementChild() { return this.childNodes[this.childNodes.length - 1] || null; }
    get parentElement() { return this.parent; }
    get textContent() { return this.childNodes.length ? this.childNodes.map(node => node.textContent).join("") : this.text; }
    set textContent(value) { this.replaceChildren(); this.text = String(value); }
    get selectedOptions() { return [{textContent: this.value}]; }
    get isContentEditable() { return false; }
    append(...nodes) { for (const node of nodes) { if (node.parent) node.remove(); node.parent = this; this.childNodes.push(node); } }
    remove() { this.parent.childNodes = this.parent.childNodes.filter(node => node !== this); this.parent = null; }
    replaceChildren(...nodes) { for (const node of [...this.childNodes]) node.remove(); this.text = ""; this.append(...nodes); }
    contains(node) { for (; node; node = node.parent) if (node === this) return true; return false; }
    querySelectorAll(selector) {
      const matches = node => selector.startsWith(".") ? node.classes.has(selector.slice(1)) : node.tagName === selector.toUpperCase();
      return this.childNodes.flatMap(node => node.tagName ? [...(matches(node) ? [node] : []), ...node.querySelectorAll(selector)] : []);
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(type, listener) { this.listeners.push([type, listener]); }
    click() { if (!this.disabled && this.onclick) this.onclick({}); }
    replaceWith(node) { this.parent.childNodes[this.parent.childNodes.indexOf(this)] = node; node.parent = this.parent; this.parent = null; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    focus() { active = this; }
    blur() { if (active === this) active = null; }
    setPointerCapture() {}
    getBoundingClientRect() {
      if (this.parent === elements.labelFiles) {
        const top = this.parent.childNodes.indexOf(this) * 50 - this.parent.scrollTop;
        return {top, bottom: top + 50};
      }
      const hidden = elements.labeling.classList.contains("hidden") || (this === elements.labelFiles && elements.labeling.classList.contains("explorer-collapsed"));
      if (hidden) return {left: 0, top: 0, bottom: 0, width: 0, height: 0};
      return this.id === "labelCanvas" ? {left: 0, top: 0, width: CANVAS[0], height: CANVAS[1]} : {left: 0, top: 0, bottom: 300, width: 100, height: 300};
    }
    getContext() { return new Proxy({}, {get: (_, name) => name === "measureText" ? () => ({width: 10}) : () => {}, set: () => true}); }
  }
  const make = (id, tag = "div", values = {}) => elements[id] = Object.assign(new Element(tag, id), values);
  const $ = id => elements[id] || make(id);
  for (const id of ["labelClass", "labelSearch", "labelGroup", "autoModel", "autoConfidence", "autoPrompt"]) make(id, "input");
  $("labelClass").value = "item";  // As in index.html.
  make("labelAutoSave", "input", {type: "checkbox"});
  make("autoAllUnlabeled", "input", {type: "radio", checked: true});
  for (const [id, value] of Object.entries({labelFilter: "all", autoMode: "detect", visualBackend: "yoloe", autoDevice: "cpu"})) make(id, "select", {value});
  for (const id of ["labelMenu", "autoAssist", "labelSelection"]) $(id).classList.add("hidden");
  for (const id of ["autoAccept", "autoDiscard", "autoPredict"]) $("autoAssist").append(make(id, "button"));
  $("autoAssist").append($("autoSuggestions"));
  const inspector = new Element("div");
  inspector.className = "label-inspector-scroll";
  $("labelObjectsPane").append(inspector);
  const tools = ["select", "rectangle", "point", "line", "polygon", "pan", "sam", "sam-refine", "reference"].map(name => {
    const button = new Element("button");
    button.dataset.tool = name; button.className = "label-tool"; button.append(new Element("span"));
    return button;
  });

  // Images per task folder: {name, size, shapes (null: no label file), model, broken}.
  const folders = Object.fromEntries(Object.entries(tasks).map(([task, images]) => [`${task}\\images`, images]));
  const server = {calls: [], gates: {}, folders, job: null, refuse: null};
  const find = path => folders[path.slice(0, path.lastIndexOf("\\"))].find(image => path.endsWith(`\\${image.name}`));
  const revision = image => image.shapes ? `r${image.revision || 0}` : null;
  const answers = {
    "/labels/folder": ({folder}) => ({folder, parent: null, entries: folders[folder].map(image => ({name: image.name,
      path: `${folder}\\${image.name}`, directory: false, labeled: !!image.shapes, unchecked: !!image.model, overlap: false}))}),
    "/labels/summary": ({folder}) => ({classes: [...new Set(folders[folder].flatMap(image => (image.shapes || []).map(shape => shape.label)))].sort()}),
    "/labels/images": ({folder}) => ({folder, total: folders[folder].length, labeled: folders[folder].filter(image => image.shapes).length}),
    "/labels/open": ({path}) => {
      const image = find(path);
      if (image.broken) throw Error("Normalize the image EXIF orientation before labeling");
      return {path, width: (image.size || SIZE)[0], height: (image.size || SIZE)[1], image: "data:", shapes: image.shapes || [], revision: revision(image)};
    },
    "/labels/save": ({path, shapes, revision: known}) => {
      const image = find(path);
      if (known !== revision(image)) throw Error("Annotation changed on disk; reload before saving");
      Object.assign(image, {shapes, model: false, revision: (image.revision || 0) + 1});
      return {revision: revision(image)};
    },
    "/labels/usage": ({folder}) => ({unreadable: [], last: server.last || null, files: folders[folder].filter(image => image.shapes?.length).map(image => {
      const labels = {};
      for (const {label} of image.shapes) { const counts = labels[label] ||= [0, 0]; counts[0]++; if (image.model) counts[1]++; }
      return {path: `${folder}\\${image.name}`, name: image.name, labels};
    })}),
    "/labels/replace": ({folder, changes, only_model, images: chosen}) => {
      let count = 0;
      const changed = new Set();
      server.before = JSON.stringify(folders[folder].map(image => image.shapes));
      for (const image of folders[folder]) if (chosen.includes(`${folder}\\${image.name}`)) for (const shape of image.shapes || []) if (changes[shape.label] && (image.model || !only_model)) {
        shape.label = changes[shape.label]; count++; changed.add(image); image.revision = (image.revision || 0) + 1;
      }
      return server.last = {id: "c1", time: "2026-12-24T01:00:00+00:00", changes, count, images: changed.size};
    },
    "/labels/preview": ({path}) => ({image: "data:preview", width: SIZE[0], height: SIZE[1], shapes: find(path).shapes}),
    "/labels/replace-undo": () => {
      JSON.parse(server.before).forEach((shapes, at) => Object.assign(folders[`${TASK}\\images`][at], {shapes, revision: 90 + at}));
      const {count, images, changes} = server.last;
      server.last = null;
      return {count, images, changes, kept: 0};
    },
    "/labels/thumbnail": () => ({image: "data:thumbnail"}),
    "/labels/predict": () => ({id: "1"}), "/labels/apply-all": () => ({id: "1"}), "/labels/prediction": () => server.job()
  };
  const page = {toasts: [], confirms: [], prompts: []};
  const context = {
    text: {en: {}, ja: {}}, $, t: key => context.text.en[key] || key, translate() {}, console,
    project: TASK, currentWorkflow: null, joinPath: (base, name) => `${base}\\${name}`, requireProject() {},
    toast(message, action) { page.toasts.push(message); page.action = action; }, queueMicrotask,
    async perform(action) { try { await action(); } catch (error) { page.toasts.push(error.message); } },
    async api(path, data) {
      const copy = JSON.parse(JSON.stringify(data));
      server.calls.push([path, copy]);
      await server.gates[path];
      if (server.refuse?.[0] === path) throw server.refuse[1];
      return JSON.parse(JSON.stringify(answers[path](copy)));
    },
    confirm: message => { page.confirms.push(message); return confirm(message); },
    prompt: message => { page.prompts.push(message); return prompt(message); },
    // Like the real one, it lists its keys but not its functions.
    localStorage: new Proxy(storage, {get: (_, name) => ({getItem: key => storage[key] ?? null, setItem(key, value) { storage[key] = value; },
      removeItem(key) { delete storage[key]; }})[name]}),
    document: {
      get activeElement() { return active; },
      createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
      createTextNode: value => ({textContent: value, parent: null, remove() { this.parent.childNodes = this.parent.childNodes.filter(node => node !== this); this.parent = null; }}),
      querySelectorAll: selector => selector === "#labelTools [data-tool]" || selector === ".label-tool" ? tools : [],
      querySelector: selector => tools.find(button => selector.includes(`"${button.dataset.tool}"`)) || null,
      addEventListener: (type, listener) => documentListeners.push([type, listener])
    },
    Image: class { set src(_) { setImmediate(() => this.onload()); } },
    IntersectionObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target) { pictures.push({target, show: () => this.callback([{target, isIntersecting: true}])}); }
      unobserve() {} disconnect() { pictures.length = 0; }
    },
    ResizeObserver: class { observe() {} }, matchMedia: () => ({matches: false, addEventListener() {}}),
    addEventListener: (type, listener) => windowListeners.push([type, listener]), innerWidth: CANVAS[0], innerHeight: CANVAS[1],
    setTimeout(callback, delay) { timers.set(nextTimer, {at: now + delay, callback}); return nextTimer++; },
    clearTimeout: id => timers.delete(id)
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ["label-selection.js", "label-autosave.js", "label-replace.js", "labeling.js"])
    vm.runInContext(readFileSync(join(__dirname, "..", file), "utf8"), context, {filename: file});

  const settle = async () => { for (let i = 0; i < 15; i++) await new Promise(resolve => setImmediate(resolve)); };
  const dispatch = (listeners, type, event) => { for (const [name, listener] of listeners) if (name === type) listener(event); };
  const event = (type, values) => ({type, button: 0, pointerId: 1, preventDefault() {}, stopPropagation() {}, ...values});
  return Object.defineProperties(page, Object.getOwnPropertyDescriptors({
    $, server, context, storage, settle, labelEditor: context.labelEditor,
    async advance(ms) {
      const until = now + ms;
      for (;;) {
        const [id, timer] = [...timers].filter(([, item]) => item.at <= until).sort((a, b) => a[1].at - b[1].at)[0] || [];
        if (!timer) break;
        now = timer.at; timers.delete(id); timer.callback(); await settle();
      }
      now = until;
    },
    async open(task = TASK) { context.project = task; await context.labelEditor.openFolder(`${task}\\images`); await settle(); },
    // Positions are image pixels; by: moves the pointer by screen pixels.
    pointer(type, [x, y], by = [0, 0], extra = {}) {
      const canvas = $("labelCanvas");
      const pointer = event(type, {target: canvas, clientX: MARGIN + x + by[0], clientY: MARGIN + y + by[1], ...extra});
      dispatch(documentListeners, type, pointer);
      dispatch(canvas.listeners, type, pointer);
    },
    drag(from, to, by) { this.pointer("pointerdown", from); this.pointer("pointermove", to, by); this.pointer("pointerup", to, by); },
    key(key, extra = {}) { dispatch(windowListeners, "keydown", event("keydown", {key, target: active || new Element("body"), ...extra})); },
    tool(name) { tools.find(button => button.dataset.tool === name).click(); },
    choose(id, value) { $(id).focus(); $(id).value = value; $(id).onchange(); },
    // The next request to this path waits until the returned function is called.
    hold(path) { let release; server.gates[path] = new Promise(resolve => { release = () => { delete server.gates[path]; resolve(); }; }); return release; },
    async showPictures() { for (const picture of [...pictures]) picture.show(); await settle(); },
    count: path => server.calls.filter(call => call[0] === path).length,
    get focused() { return active; },
    get rows() { return $("labelShapes").children.length; },
    get labels() { return $("labelShapes").children.map(row => row.children[1].value); },
    get selected() { return $("labelShapes").children.findIndex(row => row.classList.contains("selected")); },
    get at() { return $("labelImageInfo").textContent.split(" ")[0]; },
    get zoom() { return $("labelImageInfo").textContent.split(" · ")[2]; },
    get listed() { return $("labelFiles").children.map(row => row.textContent.split("  ")[1]); },
    get last() { return page.toasts[page.toasts.length - 1]; }
  }));
}
const images = (count, values = () => ({})) => Array.from({length: count}, (_, i) => ({name: `p${i}.png`, shapes: null, ...values(i)}));
const labeled = () => ({shapes: [box("CLIP", 400, 200, 600, 400)]});
async function opened(list = images(5), options = {}) {
  const page = editor({tasks: {[TASK]: list, [OTHER]: images(3, () => ({shapes: [box("SCREW", 10, 10, 60, 60)]}))}, storage: {}, ...options});
  await page.open();
  return page;
}
async function drawing(list, options) {
  const page = await opened(list, options);
  page.$("labelClass").value = "CLIP";
  page.tool("rectangle");
  return page;
}

test("a box and a key during an auto-save are kept", async () => {
  const list = images(5), page = await drawing(list);
  page.drag([100, 100], [200, 200]);
  const release = page.hold("/labels/save");
  await page.advance(1500);
  assert.equal(page.$("labelState").textContent, "Saving…");
  assert.equal(page.labelEditor.isSaving(), true);
  assert.equal(page.$("labelShapes").inert, false);
  page.drag([300, 100], [400, 200]);
  page.key("d"); await page.settle();
  assert.equal(page.rows, 2);
  assert.equal(page.at, "p0.png", "the next image waits for the save");
  release(); await page.settle();
  assert.equal(page.at, "p1.png");
  assert.equal(list[0].shapes.length, 2, "the box drawn meanwhile is saved before leaving");
  assert.deepEqual([page.confirms, page.toasts], [[], []]);
});

test("a drag that is under way when an auto-save ends is kept", async () => {
  const list = images(1), page = await drawing(list);
  page.drag([100, 100], [200, 200]);
  const release = page.hold("/labels/save");
  await page.advance(1500);
  page.pointer("pointerdown", [300, 100]);
  release(); await page.settle();
  page.pointer("pointermove", [400, 200]); page.pointer("pointerup", [400, 200]);
  await page.advance(1500);
  assert.equal(list[0].shapes.length, 2);
});

test("a label chosen during an auto-save is saved by the next one", async () => {
  const list = images(2), page = await drawing(list);
  page.drag([100, 100], [200, 200]);
  const release = page.hold("/labels/save");
  await page.advance(1500);
  const picker = page.$("labelShapes").children[0].children[1];
  page.context.prompt = () => "HOLE";
  picker.value = "\u0000new"; picker.onchange();
  assert.deepEqual(page.labels, ["HOLE"]);
  release(); await page.settle();
  assert.equal(list[0].shapes[0].label, "CLIP");
  assert.equal(page.$("labelState").textContent, "Unsaved changes");
  await page.advance(1500);
  assert.equal(list[0].shapes[0].label, "HOLE");
  assert.equal(page.$("labelState").textContent, "Auto-saved");
});

test("Ctrl+S and Ctrl+Enter during an auto-save wait for it", async () => {
  const list = images(3), page = await drawing(list);
  page.drag([100, 100], [200, 200]);
  let release = page.hold("/labels/save");
  await page.advance(1500);
  page.key("s", {ctrlKey: true}); await page.settle();
  assert.equal(page.count("/labels/save"), 1);
  release(); await page.settle();
  assert.deepEqual(page.server.calls.filter(call => call[0] === "/labels/save").map(call => call[1].revision), [null, "r1"]);
  page.drag([300, 100], [400, 200]);
  release = page.hold("/labels/save");
  await page.advance(1500);
  page.key("Enter", {ctrlKey: true}); release(); await page.settle();
  assert.equal(page.at, "p1.png");
  assert.deepEqual(page.toasts, []);
});

test("another task can be opened during an auto-save without a question", async () => {
  const list = images(2), page = await drawing(list);
  page.drag([100, 100], [200, 200]);
  const release = page.hold("/labels/save");
  await page.advance(1500);
  const left = page.labelEditor.flushAutoSave();
  release(); await left;
  assert.equal(page.labelEditor.canLeave(), true);
  assert.equal(page.labelEditor.reset(true), true);
  assert.equal(list[0].shapes.length, 1);
  assert.deepEqual(page.confirms, []);
});

test("an auto-save neither lists the folder nor moves or rebuilds the image list", async () => {
  const page = await drawing(images(40)), list = page.$("labelFiles");
  await page.showPictures();
  page.$("labelAssistTab").onclick(); await page.settle();
  const rows = [...list.children], scope = page.$("autoAllScope").textContent;
  page.$("labelObjectsTab").onclick();
  page.drag([100, 100], [200, 200]);
  list.scrollTop = 1500;
  await page.advance(1500);
  assert.equal(page.count("/labels/folder"), 1);
  assert.equal(list.scrollTop, 1500);
  assert.ok(rows.every((row, index) => row === list.children[index]));
  assert.ok(list.querySelectorAll("img").every(picture => picture.src === "data:thumbnail"));
  assert.equal(list.children[0].textContent, "●  p0.png");
  assert.match(page.$("labelCount").textContent, /^1 \/ 40/);
  assert.notEqual(page.$("autoAllScope").textContent, scope);
  assert.match(page.$("autoAllScope").textContent, /1 already labeled/);
});

test("the image list follows the open image only when another one is opened or the list changes", async () => {
  const page = await opened(images(40)), list = page.$("labelFiles");
  list.scrollTop = 1500;
  page.key("d"); await page.settle();
  assert.equal(list.scrollTop, 50, "p1 is brought into view");
  list.scrollTop = 1500;
  page.$("labelRefresh").click(); await page.settle();
  assert.equal(list.scrollTop, 1500);
  page.$("labelToggleExplorer").onclick();
  page.key("d"); await page.settle();
  assert.equal(list.scrollTop, 1500, "nothing to follow while the list is hidden");
  page.$("labelToggleExplorer").onclick();
  assert.equal(list.scrollTop, 100);
  page.$("labeling").classList.add("hidden");
  list.scrollTop = 1500;
  page.key("d"); await page.settle();
  page.$("labelNext").click(); await page.settle();
  page.$("labeling").classList.remove("hidden");
  page.labelEditor.resize();
  assert.equal(list.scrollTop, 150, "opened while another page was shown");
});

test("the label starts with the last one of the task, or the first of the folder, never with item", async () => {
  const storage = {[`aikensa-label:${TASK}`]: "WHITE"};
  let page = await opened(images(3, () => labeled()), {storage});
  assert.equal(page.$("labelClass").value, "WHITE");
  page = await opened(images(3, i => ({shapes: i ? [box(["", "HOLE", "CLIP"][i], 10, 10, 90, 90)] : null})));
  assert.equal(page.$("labelClass").value, "CLIP");
  page.$("labelClass").value = "HOLE";
  page.tool("rectangle"); page.drag([100, 100], [200, 200]);
  assert.equal(page.storage[`aikensa-label:${TASK}`], "HOLE");
  page = await opened();
  assert.equal(page.$("labelClass").value, "");
});

test("changing task leaves no label, filter or finished run of the old task", async () => {
  const page = await opened(images(3, labeled));
  page.choose("labelFilter", "unchecked");
  page.$("labelSearch").value = "p1"; page.$("labelGroup").value = "7";
  assert.equal(page.labelEditor.reset(true), true);
  await page.open(OTHER);
  assert.deepEqual(["labelClass", "labelSearch", "labelGroup", "labelFilter"].map(id => page.$(id).value), ["SCREW", "", "", "all"]);
  assert.equal(page.listed.length, 3);
  assert.equal(page.labelEditor.reset(true), true);
  await page.open(TASK);
  assert.equal(page.$("labelClass").value, "CLIP");
});

test("text typed while the labels of the folder are read is not replaced", async () => {
  const page = editor({tasks: {[TASK]: images(2, labeled)}});
  const release = page.hold("/labels/summary");
  await page.open();
  page.$("labelClass").value = "NEW";
  release(); await page.settle();
  assert.equal(page.$("labelClass").value, "NEW");
});

test("a box drawn without a label asks for its name instead of being lost", async () => {
  let answer = "BOLT";
  const page = await opened(images(2), {prompt: () => answer});
  page.tool("rectangle"); page.drag([100, 100], [200, 200]);
  assert.deepEqual([page.labels, page.$("labelClass").value], [["BOLT"], "BOLT"]);
  page.drag([300, 100], [400, 200]);
  assert.equal(page.prompts.length, 1);
  page.$("labelClass").value = ""; answer = null;
  page.drag([500, 100], [600, 200]);
  assert.equal(page.rows, 2);
  assert.match(page.last, /Labels cannot be empty/);
  page.tool("sam-refine"); page.drag([500, 100], [600, 200]);
  assert.match(page.last, /Enter a label first/, "a model needs the label before it runs");
});

test("Next, Previous and Save & next follow the filter, also when saving takes the image out of the list", async () => {
  const list = images(10, i => ({...labeled(), model: [1, 5, 8].includes(i)})), page = await opened(list);
  assert.equal(page.at, "p1.png");
  page.choose("labelFilter", "unchecked");
  assert.deepEqual(page.listed, ["p1.png", "p5.png", "p8.png"]);
  assert.equal(page.focused, null, "the shortcuts work at once");
  assert.equal(page.$("labelPrevious").disabled, true);
  page.key("Enter", {ctrlKey: true}); await page.settle();
  assert.equal(page.at, "p5.png");
  assert.deepEqual(page.listed, ["p5.png", "p8.png"]);
  page.key("d"); await page.settle();
  assert.equal(page.at, "p8.png");
  assert.equal(page.$("labelNext").disabled, true);
  page.key("Enter", {ctrlKey: true}); await page.settle();
  assert.equal(page.last, "Saved. No more images after this one match the filter.");
  page.$("labelSearch").value = "p2"; page.choose("labelFilter", "all");
  page.key("a"); await page.settle();
  assert.equal(page.at, "p2.png");
});

test("an image that cannot be opened is skipped and named", async () => {
  const page = await opened(images(5, i => ({broken: [0, 2, 3].includes(i)})));
  assert.equal(page.at, "p1.png", "the first image cannot be opened");
  assert.match(page.last, /p0\.png\nNormalize/);
  page.key("d"); await page.settle();
  assert.equal(page.at, "p4.png");
  assert.match(page.last, /p2\.png, p3\.png/);
  page.server.refuse = ["/labels/open", vm.runInContext('TypeError("Failed to fetch")', page.context)];
  page.server.calls.length = 0;
  page.key("a"); await page.settle();
  assert.deepEqual([page.at, page.last, page.count("/labels/open")], ["p4.png", "Failed to fetch", 1]);
});

test("a click with a drawing tool selects instead of saving a tiny box", async () => {
  const page = await drawing(images(1, labeled));
  page.drag([500, 300], [500, 300], [2, 2]);
  assert.deepEqual([page.rows, page.selected], [1, 0]);
  page.drag([50, 50], [50, 50], [1, 1]);
  assert.deepEqual([page.rows, page.selected], [1, -1]);
  page.drag([50, 50], [50, 50], [5, 5]);
  assert.equal(page.rows, 2);
  page.tool("reference"); page.drag([500, 300], [500, 300], [2, 2]);
  assert.equal(page.$("autoAssist").classList.contains("hidden"), false, "the Assist panel stays open");
});

test("a slip on another part with a drawing tool does not change the label of the next box", async () => {
  const list = images(1, () => ({shapes: [{...box("HOLE", 400, 200, 600, 400), group_id: 7}]})), page = await drawing(list);
  page.drag([500, 300], [500, 300], [2, 2]);
  assert.deepEqual([page.selected, page.$("labelClass").value, page.$("labelGroup").value], [0, "CLIP", ""]);
  page.drag([50, 50], [150, 150]);
  await page.advance(1500);
  assert.deepEqual(list[0].shapes.map(shape => [shape.label, shape.group_id]), [["HOLE", 7], ["CLIP", null]]);
  assert.equal(page.storage[`aikensa-label:${TASK}`], "CLIP");
});

test("a box that is being drawn when the next image could open is not dropped", async () => {
  const list = images(2), page = await drawing(list);
  page.drag([100, 100], [200, 200]);
  const release = page.hold("/labels/save");
  page.key("d"); await page.settle();
  page.pointer("pointerdown", [300, 100]); page.pointer("pointermove", [350, 150]);
  release(); await page.settle();
  assert.equal(page.at, "p0.png");
  page.pointer("pointermove", [400, 200]); page.pointer("pointerup", [400, 200]);
  page.key("d"); await page.settle();
  assert.deepEqual([page.at, list[0].shapes.length, page.confirms, page.toasts], ["p1.png", 2, [], []]);
});

test("Ctrl+S waits for every auto-save before it", async () => {
  const list = images(1), page = await drawing(list);
  page.drag([100, 100], [200, 200]);
  const first = page.hold("/labels/save");
  await page.advance(1500);
  page.drag([300, 100], [400, 200]);
  await page.advance(1500);  // The second auto-save waits behind the first one.
  page.key("s", {ctrlKey: true}); await page.settle();
  first(); await page.settle();
  assert.deepEqual(page.server.calls.filter(call => call[0] === "/labels/save").map(call => call[1].revision), [null, "r1", "r2"]);
  assert.deepEqual([page.toasts, list[0].shapes.length], [[], 2]);
});

test("a new project does not start with the label of a deleted one of the same name", async () => {
  const other = "aikensa-label:C:\\project2", storage = {[`aikensa-label:${TASK}`]: "OLD", "aikensa-label:C:\\project": "OLD", [other]: "KEEP", "aikensa-theme": "dark"};
  const page = await opened(images(1), {storage});
  page.labelEditor.forgetLabels(path => path === "C:\\project" || path.startsWith("C:\\project\\"));
  assert.deepEqual(Object.keys(storage).sort(), [other, "aikensa-theme"].sort());
});

test("a box can start beside the image and begins at its edge", async () => {
  const page = await drawing(images(1));
  page.pointer("pointerdown", [0, 100], [-6, 0]); page.pointer("pointermove", [80, 200]); page.pointer("pointerup", [80, 200]);
  await page.advance(1500);
  assert.deepEqual(page.server.folders[`${TASK}\\images`][0].shapes[0].points, [[0, 100], [80, 200]]);
  page.tool("point"); page.pointer("pointerdown", [0, 100], [-6, 0]);
  assert.equal(page.rows, 1);
});

test("the click that closes the label menu does not place a point", async () => {
  const page = await opened(images(1, labeled));
  page.tool("point");
  page.pointer("contextmenu", [500, 300]);
  assert.equal(page.$("labelMenu").classList.contains("hidden"), false);
  page.pointer("pointerdown", [100, 100]);
  assert.deepEqual([page.rows, page.$("labelMenu").classList.contains("hidden")], [1, true]);
  page.pointer("pointerdown", [100, 100]);
  assert.equal(page.rows, 2);
});

test("all four corners of a box resize it", async () => {
  const list = images(1, labeled), page = await opened(list);
  page.tool("select");
  page.drag([500, 300], [500, 300]);
  page.drag([600, 200], [700, 100]);  // Top right.
  await page.advance(1500);
  assert.deepEqual(list[0].shapes[0].points, [[400, 100], [700, 400]]);
  page.drag([400, 400], [300, 500]);  // Bottom left.
  await page.advance(1500);
  assert.deepEqual(list[0].shapes[0].points, [[300, 100], [700, 500]]);
});

test("removing the only box of a file that auto-save created makes the image unlabeled again", async () => {
  const list = images(3), page = await drawing(list);
  page.drag([100, 100], [200, 200]);
  await page.advance(1500);
  assert.equal(list[0].shapes.length, 1);
  page.key("Delete");
  page.key("d"); await page.settle();
  assert.equal(page.at, "p1.png");
  assert.equal(list[0].shapes, null);
  assert.equal(page.$("labelFiles").children[0].textContent, "○  p0.png");
  assert.deepEqual(page.confirms, []);
});

test("undo after such a removal writes the box again", async () => {
  const list = images(1), page = await drawing(list);
  page.drag([100, 100], [200, 200]); await page.advance(1500);
  page.key("Delete"); await page.advance(1500);
  assert.deepEqual([list[0].shapes, page.$("labelState").textContent], [null, "Not yet saved"]);
  page.key("z", {ctrlKey: true}); await page.advance(1500);
  assert.equal(list[0].shapes.length, 1);
});

test("removing the boxes of an older file asks before saving it as having no objects", async () => {
  let answer = false;
  const list = images(3, labeled), page = await opened(list, {confirm: () => answer});
  page.key("a", {ctrlKey: true}); page.key("Delete");
  await page.advance(1500);
  assert.equal(list[0].shapes.length, 1, "never by itself");
  page.key("d"); await page.settle();
  assert.deepEqual([page.at, list[0].shapes.length, page.confirms.length], ["p0.png", 1, 1]);
  assert.match(page.confirms[0], /You removed every annotation/);
  answer = true;
  page.key("d"); await page.settle();
  assert.deepEqual([page.at, list[0].shapes, page.confirms.length], ["p1.png", [], 2]);
});

test("a file saved with Save labels is not removed by auto-save", async () => {
  const list = images(2), page = await drawing(list, {confirm: () => false});
  page.drag([100, 100], [200, 200]);
  page.key("s", {ctrlKey: true}); await page.settle();
  page.key("Delete"); await page.advance(1500);
  assert.equal(list[0].shapes.length, 1);
});

test("Enter accepts the checked suggestions and a ticked box does not stop the shortcuts", async () => {
  const page = await opened(images(3));
  page.server.job = () => ({status: "completed", suggestions: [box("CLIP", 100, 100, 200, 200), box("CLIP", 300, 100, 400, 200)], warnings: []});
  page.key("g"); await page.settle(); await page.advance(1000);
  assert.equal(page.$("autoSuggestions").children.length, 3);  // Two suggestions, below the menu for all of them.
  page.key("Enter", {ctrlKey: true}); await page.settle();
  assert.deepEqual([page.rows, page.at], [0, "p0.png"], "Ctrl+Enter never accepts");
  page.$("autoDiscard").focus(); page.key("Enter");
  assert.equal(page.rows, 0, "Enter on a button of the panel presses that button");
  const [checkbox] = page.$("autoSuggestions").querySelectorAll("input");
  checkbox.focus(); checkbox.checked = false; checkbox.onchange();
  page.key("Enter");
  assert.equal(page.rows, 1);
  page.$("labelAutoSave").focus(); page.key("d"); await page.settle();
  assert.equal(page.at, "p1.png");
  page.$("labelClass").focus(); page.key("d"); await page.settle();
  assert.equal(page.at, "p1.png", "typing a label is not a shortcut");
});

const row = (page, label) => page.$("labelReplaceRows").children.find(item => item.querySelector("strong").textContent === label);
const pick = (page, label, value) => { const select = row(page, label).children[2]; select.value = value; select.onchange(); };
const counts = page => page.$("labelReplaceRows").children.map(item => item.children[0].children.map(node => node.textContent));
const listedImages = page => page.$("labelReplaceImages").children.map(item => item.querySelector("strong").textContent);
const checkedImages = page => page.$("labelReplaceImages").children.filter(item => item.children[0].checked).map(item => item.querySelector("strong").textContent);
const check = (page, index, shiftKey = false) => { const input = page.$("labelReplaceImages").children[index].children[0]; input.checked = !input.checked; input.onclick({shiftKey}); };
const checkAll = page => { const every = page.$("labelReplaceEvery"); every.checked = !every.checked; every.onclick(); };

test("a wrong label is replaced in the checked images only, and can be taken back", async () => {
  const list = images(4, i => ({shapes: [box("CLIP", 400, 200, 600, 400), ...(i ? [box("HOLE", 10, 10, 60, 60)] : [])]})), page = await opened(list);
  page.pointer("contextmenu", [500, 300]);
  const menu = page.$("labelMenu").children;
  assert.equal(menu[menu.length - 1].textContent, "Replace in several images…");
  menu[menu.length - 1].click(); await page.settle();
  assert.deepEqual([page.$("labelReplaceDialog").open, listedImages(page), checkedImages(page)], [true, ["p0.png", "p1.png", "p2.png", "p3.png"], ["p0.png"]]);
  assert.deepEqual(counts(page), [["CLIP", "1 in 1 images"], ["HOLE", "not in the checked images"]]);
  assert.equal(page.focused, row(page, "CLIP").children[2], "the label that was clicked is ready to be changed");
  assert.equal(page.$("labelReplaceStart").disabled, true);
  page.key("d"); await page.settle();
  assert.equal(page.at, "p0.png", "the editor's shortcuts wait");
  page.context.prompt = () => " GREY ";
  pick(page, "CLIP", "\u0000new");
  const rows = page.$("labelReplaceImages").children;
  check(page, 2);
  assert.equal(page.$("labelReplaceImages").children, rows, "checking does not build the list again");
  assert.deepEqual([page.$("labelReplaceStart").textContent, row(page, "CLIP").children[2].value, page.$("labelReplaceChecked").textContent], ["Replace 2 labels in 2 images", "GREY", "2 checked"]);
  page.$("labelReplaceStart").click(); await page.settle();
  assert.deepEqual(list.map(image => image.shapes[0].label), ["GREY", "CLIP", "GREY", "CLIP"]);
  assert.deepEqual([page.$("labelReplaceDialog").open, page.at, page.labels, page.last], [false, "p0.png", ["GREY"], "2 labels replaced in 2 images."]);
  assert.equal(page.$("labelClass").value, "CLIP", "other images still use the old label");
  // The open image has the new revision: going on with it is not refused.
  page.tool("rectangle"); page.drag([50, 50], [150, 150]); await page.advance(1500);
  assert.deepEqual([list[0].shapes.length, page.$("labelState").textContent], [2, "Auto-saved"]);
  assert.equal(page.action.label, "Undo");
  page.action.run(); await page.settle();
  assert.deepEqual([page.labels, page.last], [["CLIP"], "2 labels are back as they were."]);
});

test("the check marks stay while images are looked at in the editor, until they are used", async () => {
  const page = await opened(images(5, labeled)), open = async () => { page.$("labelReplaceOpen").onclick(); await page.settle(); };
  await open();
  assert.deepEqual([checkedImages(page), page.$("labelReplaceStart").disabled], [[], true], "nothing is checked that the user did not check");
  check(page, 3);
  page.$("labelReplaceCancel").click();
  page.key("d"); await page.settle();
  await open();
  assert.deepEqual([page.at, checkedImages(page)], ["p1.png", ["p3.png"]]);
  page.$("labelReplaceCancel").click();
  page.pointer("contextmenu", [500, 300]);
  page.$("labelMenu").children[page.$("labelMenu").children.length - 1].click(); await page.settle();
  assert.deepEqual(checkedImages(page), ["p1.png", "p3.png"], "the image whose label was right-clicked is added");
  page.$("labelReplaceChecked").click();
  assert.deepEqual([listedImages(page), page.$("labelReplaceEveryText").textContent], [["p1.png", "p3.png"], "All 2 listed images"]);
  page.$("labelReplaceChecked").click();
  assert.equal(listedImages(page).length, 5);
  page.context.prompt = () => "GREY";
  pick(page, "CLIP", "\u0000new");
  page.$("labelReplaceStart").click(); await page.settle();
  await open();
  assert.deepEqual(checkedImages(page), []);
});

test("images are checked in ranges, all at once or as filtered", async () => {
  const list = images(6, i => ({shapes: [box(i % 2 ? "HOLE" : "CLIP", 400, 200, 600, 400)]})), page = await opened([...list, ...images(1).map(image => ({...image, name: "x.png"}))]);
  page.$("labelReplaceOpen").onclick(); await page.settle();
  assert.equal(listedImages(page).length, 6, "images without labels are not listed");
  check(page, 1); check(page, 4, true);
  assert.deepEqual([checkedImages(page), page.$("labelReplaceEvery").checked, page.$("labelReplaceEvery").indeterminate], [["p1.png", "p2.png", "p3.png", "p4.png"], false, true]);
  checkAll(page);
  assert.deepEqual([checkedImages(page).length, page.$("labelReplaceEvery").checked], [6, true]);
  checkAll(page);
  assert.equal(checkedImages(page).length, 0);
  page.$("labelReplaceFilter").value = "hole"; page.$("labelReplaceFilter").oninput();
  assert.deepEqual([listedImages(page), page.$("labelReplaceEveryText").textContent], [["p1.png", "p3.png", "p5.png"], "All 3 listed images"]);
  checkAll(page);
  page.$("labelReplaceFilter").value = ""; page.$("labelReplaceFilter").oninput();
  assert.deepEqual(checkedImages(page), ["p1.png", "p3.png", "p5.png"]);
  // The arrow keys go through the list, and the image is shown.
  const items = page.$("labelReplaceImages").children;
  page.$("labelReplaceImages").onkeydown({key: "ArrowDown", target: items[1].children[0], preventDefault() {}});
  assert.equal(page.focused, items[2].children[0]);
  items[2].children[0].onfocus(); await page.advance(200);
  assert.equal(page.server.calls.pop()[1].path, `${TASK}\\images\\p2.png`);
  assert.deepEqual(page.$("labelReplacePreview").children[0].children.map(node => node.tagName), ["IMG", "I"]);
});

test("two labels can be exchanged, and unsaved work comes first", async () => {
  const list = images(2, labeled), page = await drawing(list);
  page.drag([50, 50], [150, 150]);
  page.$("labelReplaceOpen").onclick(); await page.settle();
  assert.equal(list[0].shapes.length, 2, "the new box is saved and counted");
  page.$("labelReplaceCancel").click();
  list[1].shapes.push(box("HOLE", 10, 10, 60, 60));
  page.$("labelReplaceOpen").onclick(); await page.settle();
  checkAll(page);
  pick(page, "CLIP", "HOLE"); pick(page, "HOLE", "CLIP");
  page.$("labelReplaceStart").click(); await page.settle();
  assert.deepEqual(page.server.calls.find(call => call[0] === "/labels/replace")[1].changes, {CLIP: "HOLE", HOLE: "CLIP"});
  // An emptied image waits for a decision, so nothing is replaced behind it.
  page.focused.blur();
  page.key("a", {ctrlKey: true}); page.key("Delete");
  assert.equal(page.rows, 0);
  page.$("labelReplaceOpen").onclick(); await page.settle();
  assert.deepEqual([page.$("labelReplaceDialog").open, page.last], [false, "Save or discard the changes to this image first."]);
});

test("all labels can become one, or only those a model gave", async () => {
  const list = images(3, i => ({shapes: [box(["CLIP", "HOLE", "CLIP"][i], 400, 200, 600, 400)], model: i > 0})), page = await opened(list);
  page.$("autoAllReplace").onclick(); await page.settle();
  assert.equal(page.$("labelReplaceModelText").textContent, "Only model labels that are not checked yet (2)");
  page.$("labelReplaceModel").checked = true; page.$("labelReplaceModel").onchange();
  assert.deepEqual(listedImages(page), ["p1.png", "p2.png"]);
  checkAll(page);
  const all = page.$("labelReplaceAll").children[0];
  all.value = "HOLE"; all.onchange();
  assert.equal(page.$("labelReplaceStart").textContent, "Replace 1 labels in 1 images");  // HOLE itself stays.
  page.server.refuse = ["/labels/replace", Error("A training is reading these labels. Try again when its first epoch has started")];
  page.$("labelReplaceStart").click(); await page.settle();
  assert.deepEqual([page.$("labelReplaceDialog").open, page.$("labelReplaceStatus").textContent.includes("A training is reading"), page.$("labelReplaceStart").disabled], [true, true, false]);
  page.server.refuse = null;
  page.$("labelReplaceStart").click(); await page.settle();
  assert.deepEqual(list.map(image => image.shapes[0].label), ["CLIP", "HOLE", "HOLE"]);
  assert.deepEqual(page.server.calls.filter(call => call[0] === "/labels/replace").pop()[1],
    {project: TASK, folder: `${TASK}\\images`, changes: {CLIP: "HOLE"}, only_model: true, images: [`${TASK}\\images\\p2.png`]});
  // The dialog also takes back the last replacement, later on.
  page.$("labelReplaceOpen").onclick(); await page.settle();
  assert.match(page.$("labelReplaceLastText").textContent, /CLIP → HOLE\. 1 labels/);
  page.$("labelReplaceUndo").click(); await page.settle();
  assert.deepEqual(list.map(image => image.shapes[0].label), ["CLIP", "HOLE", "CLIP"]);
});

test("a label that no image has any more is not used for the next box", async () => {
  const page = await opened(images(2, labeled));
  page.$("labelClass").value = "CLIP";
  page.$("labelReplaceOpen").onclick(); await page.settle();
  checkAll(page);
  page.context.prompt = () => "GREY";
  pick(page, "CLIP", "\u0000new");
  page.$("labelReplaceStart").click(); await page.settle();
  assert.equal(page.$("labelClass").value, "GREY");
});

test("all checked suggestions get another label at once", async () => {
  const page = await opened(images(1));
  page.$("autoModel").value = "m.pt";
  page.server.job = () => ({status: "completed", suggestions: [box("CLIP", 10, 10, 60, 60), box("CLIP", 100, 10, 160, 60), box("CLIP", 200, 10, 260, 60)], warnings: []});
  page.key("g"); await page.settle(); await page.advance(1000);
  const all = () => page.$("autoSuggestions").children[0];
  assert.equal(all().children[0].textContent, "Change all 3 to…");
  const checkbox = page.$("autoSuggestions").children[2].children[0].children[0];
  checkbox.checked = false; checkbox.onchange();
  assert.equal(all().children[0].textContent, "Change all 2 to…");
  page.context.prompt = () => "HOLE";
  all().value = "\u0000new"; all().onchange();
  assert.deepEqual(page.$("autoSuggestions").children.slice(1).map(item => item.children[1].value), ["HOLE", "CLIP", "HOLE"]);
});

test("the zoom stays for images of the same size until Fit", async () => {
  const page = await opened(images(5, i => ({size: i === 3 ? [500, 300] : SIZE})));
  const fitted = page.zoom;
  page.$("labelZoomIn").onclick();
  const zoomed = page.zoom;
  assert.notEqual(zoomed, fitted);
  page.key("d"); await page.settle();
  assert.deepEqual([page.at, page.zoom], ["p1.png", zoomed]);
  page.key("f"); page.key("d"); await page.settle();
  assert.deepEqual([page.at, page.zoom], ["p2.png", fitted]);
  page.$("labelZoomIn").onclick(); page.key("d"); await page.settle();
  assert.deepEqual([page.at, page.zoom], ["p3.png", "200%"], "another size is fitted");
});

test("labels that a model run saves into the open image are shown, and a refused save can be reloaded", async () => {
  const list = images(4), page = await opened(list);
  let polls = 0;
  page.server.job = () => ({status: ++polls < 12 ? "running" : "completed", processed: polls, total: 4, saved: 1});
  page.$("labelZoomIn").onclick();
  const zoomed = page.zoom;
  page.$("labelAssistTab").onclick(); await page.settle();
  page.$("autoAllStart").click(); await page.settle();
  await page.advance(1000);
  Object.assign(list[0], {...labeled(), model: true});
  await page.advance(4000);
  assert.deepEqual([page.rows, page.zoom], [1, zoomed]);
  // The next one is labeled while the user draws on it.
  page.key("d"); await page.settle();
  Object.assign(list[1], {...labeled(), model: true});
  page.$("labelClass").value = "CLIP"; page.tool("rectangle"); page.drag([100, 100], [200, 200]);
  await page.advance(1500);
  assert.match(page.last, /Click the image in the list to reload it/);
  page.$("labelFiles").children[1].onclick(); await page.settle();
  assert.deepEqual([page.confirms.length, page.rows, page.$("labelState").textContent], [2, 1, "Saved"]);
  await page.advance(12000);
  assert.match(page.last, /Done/);
});

test("the editor texts exist in both languages", async () => {
  const {text} = (await opened()).context;
  assert.deepEqual(Object.keys(text.en).sort(), Object.keys(text.ja).sort());
});
