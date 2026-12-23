const assert = require("node:assert/strict");
const {test} = require("node:test");
const L = require("../run-groups.js");
const plain = value => JSON.parse(JSON.stringify(value));

const run = (id, extra = {}) => ({id, task: "detect", status: "completed", created: id, ...extra});

test("every run lands in exactly one sub-project; old runs go to Default", () => {
  const runs = [run("3", {experiment: "baseline"}), run("2"), run("1", {experiment: "Margin"})];
  const groups = L.groups(runs, [{name: "Baseline"}, {name: "Empty"}]);
  assert.deepEqual(plain(groups.map(group => [group.name, group.runs.map(item => item.id)])),
    [["Baseline", ["3"]], ["Empty", []], ["Default", ["2"]], ["Margin", ["1"]]]);
  assert.deepEqual(plain(L.groups([], [])), [{name: "Default", runs: []}]);
});

test("start times come from the job or its id, and only finished models can be exported", () => {
  assert.equal(L.startTime(run("20261211-030000-cc", {created: undefined})), Date.UTC(2026, 11, 11, 3));
  assert.equal(L.startTime(run("import-ab", {created: undefined})), null);
  assert.deepEqual([L.exportable(run("1", {last: "a/last.pt"})), L.exportable(run("1", {status: "running", last: "a/last.pt"})), L.exportable(run("1"))], [true, false, false]);
  assert.deepEqual([L.viewable(run("1", {status: "failed"})), L.viewable(run("1", {status: "running"}))], [false, true]);
});

test("metric columns follow the runs' tasks, and the best finished value is marked", () => {
  assert.deepEqual(plain(L.columns([run("1", {task: "pose"})], "detect").map(([key]) => key)),
    ["metrics/mAP50(P)", "metrics/mAP50-95(P)", "metrics/mAP50(B)", "metrics/mAP50-95(B)"]);
  assert.deepEqual(plain(L.columns([], "classify").map(([key]) => key)), ["metrics/accuracy_top1", "metrics/accuracy_top5"]);
  const runs = [
    run("1", {metrics: {"metrics/mAP50(B)": "0.7", "metrics/recall(B)": "0.5"}}),
    run("2", {metrics: {"metrics/mAP50(B)": "0.8", "metrics/recall(B)": "0.5"}}),
    run("3", {status: "running", metrics: {"metrics/mAP50(B)": "0.9"}}),
    run("4", {metrics: {"metrics/mAP50(B)": ""}})
  ];
  const best = L.best(runs, L.columns(runs, "detect"));
  assert.equal(best["metrics/mAP50(B)"], 0.8);
  assert.equal(best["metrics/recall(B)"], 0.5);
  assert.equal(best["metrics/precision(B)"], null);
  assert.equal(L.value(runs[3], "metrics/mAP50(B)"), null);
  assert.deepEqual(plain(L.defaultSelection(runs, 2)), ["1", "2"]);
  assert.deepEqual(plain(L.defaultSelection([run("5"), run("6", {metrics: {epoch: "1"}})])), []);
});

test("chart series use the epoch column and the extent pads the y range", () => {
  const history = {columns: ["epoch", "metrics/mAP50(B)"], rows: [[1, 0.5], [2, null], [3, 0.7]]};
  assert.deepEqual(plain(L.series(history, "metrics/mAP50(B)")), [{x: 1, y: 0.5}, {x: 3, y: 0.7}]);
  assert.deepEqual(plain(L.series(history, "missing")), []);
  assert.deepEqual(plain(L.series(null, "x")), []);
  const box = L.extent([{points: [{x: 1, y: 0.5}, {x: 3, y: 0.7}]}, {points: [{x: 2, y: 0.6}]}]);
  assert.equal(box.x0, 1); assert.equal(box.x1, 3);
  assert.ok(box.y0 < 0.5 && box.y1 > 0.7);
  const flat = L.extent([{points: [{x: 1, y: 0.4}]}]);
  assert.ok(flat.y0 < 0.4 && flat.y1 > 0.4);
  const edge = L.extent([{points: [{x: 1, y: 0}, {x: 2, y: 1}]}]);
  assert.deepEqual([edge.y0, edge.y1], [0, 1]);
  assert.equal(L.extent([{points: []}]), null);
});

test("settings summarise the run's key choices", () => {
  const t = key => ({groupEpochs: "{value} ep", groupSize: "{value} px", groupBatch: "b{value}", groupMargin: "m{value}%",
    groupAug: "aug {value}", augPreset_standard: "Standard"})[key] || key;
  assert.equal(L.settings(run("1", {task: "pose", epochs: 50, imgsz: 640, batch: 8, labeled: {box_padding: 0.08},
    augmentation_preset: "standard"}), t), "50 ep · 640 px · b8 · m8% · aug Standard");
  assert.equal(L.settings(run("2", {labeled: {box_padding: 0.08}}), t), "");
});

test("redraws stop asking for data once nothing is missing", () => {
  assert.equal(L.needsExperiments(false, "", null), false);
  assert.equal(L.needsExperiments(true, "", null), false);
  assert.equal(L.needsExperiments(true, "C:/a", null), true);
  assert.equal(L.needsExperiments(true, "C:/a", "C:/a"), false);
  const active = run("1", {status: "running"}), done = run("2");
  assert.equal(L.needsHistory(active, undefined, 1000), true);
  assert.equal(L.needsHistory(active, {at: 1000}, 2000), false);
  assert.equal(L.needsHistory(active, {at: 1000}, 17000), true);
  assert.equal(L.needsHistory(done, {at: 1000, live: false}, 1e9), false);
  assert.equal(L.needsHistory(done, {at: 1000, live: true}, 1001), true);  // its last epochs are still missing
});

test("English and Japanese texts have the same keys", () => {
  const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "run-groups.js"), "utf8");
  const texts = require("node:vm").runInNewContext(source + "\nrunGroupsText");
  assert.deepEqual(Object.keys(texts.en).sort(), Object.keys(texts.ja).sort());
});
