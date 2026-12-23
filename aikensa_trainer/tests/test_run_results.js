const assert = require("node:assert/strict");
const {test} = require("node:test");
const L = require("../run-results.js");

const history = {
  columns: ["epoch", "train/box_loss", "metrics/precision(B)", "metrics/recall(B)", "metrics/mAP50(B)", "metrics/mAP50-95(B)", "lr/pg0", "time"],
  rows: [[1, 1.5, 0.4, 0.3, 0.5, 0.30, 0.01, 3], [2, 1.1, 0.6, 0.5, 0.7, 0.55, 0.01, 6], [3, 0.9, 0.7, 0.6, 0.72, 0.50, 0.01, 9]]
};

test("headline metrics give the final value and the best epoch", () => {
  const cards = L.headline("detect", history, {});
  assert.deepEqual(cards.map(card => card.label), ["metricPrecision", "metricRecall", "metricMap50", "metricMap5095"]);
  const map = cards.find(card => card.name === "metrics/mAP50-95(B)");
  assert.deepEqual([map.value, map.best, map.bestEpoch], [0.5, 0.55, 2]);
  // Without a per-epoch history (imported runs), the last-row metrics are used.
  const fallback = L.headline("classify", null, {"metrics/accuracy_top1": "0.93"});
  assert.deepEqual(fallback.map(card => [card.label, card.value, card.best]), [["metricTop1", 0.93, null]]);
  assert.deepEqual(L.headline("pose", null, {}), []);
});

test("chart columns put metrics first and leave out learning rates and timings", () => {
  assert.deepEqual(L.chartColumns(history), ["metrics/precision(B)", "metrics/recall(B)", "metrics/mAP50(B)", "metrics/mAP50-95(B)", "train/box_loss"]);
  assert.deepEqual(L.series(history, "metrics/mAP50(B)"), [{x: 1, y: 0.5}, {x: 2, y: 0.7}, {x: 3, y: 0.72}]);
  assert.deepEqual(L.series({columns: ["epoch", "x"], rows: [[1, null], [2, 0.4]]}, "x"), [{x: 2, y: 0.4}]);
});

test("detections match ground truth by class and IoU in confidence order", () => {
  const truth = [{cls: 0, box: [0, 0, 10, 10]}, {cls: 1, box: [20, 20, 30, 30]}];
  const predicted = [
    {cls: 0, conf: 0.6, box: [1, 1, 10, 10]},
    {cls: 0, conf: 0.9, box: [0, 0, 10, 10]},   // best match takes the target first
    {cls: 0, conf: 0.8, box: [20, 20, 30, 30]}  // right place, wrong class
  ];
  const result = L.match(predicted, truth);
  assert.deepEqual([result.tp, result.fp, result.fn], [1, 2, 1]);
  assert.ok(result.matched.has(1));
  assert.equal(L.iou([0, 0, 10, 10], [5, 0, 15, 10]), 50 / 150);
});

test("the confidence threshold changes counts, precision and recall without new predictions", () => {
  const items = [
    {index: 0, boxes: [{cls: 0, conf: 0.9, box: [0, 0, 10, 10]}, {cls: 0, conf: 0.2, box: [50, 50, 60, 60]}], truth: {boxes: [{cls: 0, box: [0, 0, 10, 10]}]}},
    {index: 1, boxes: [{cls: 1, conf: 0.3, box: [0, 0, 5, 5]}], truth: {boxes: [{cls: 1, box: [0, 0, 5, 5]}]}},
    {index: 2, boxes: [], truth: {boxes: []}},
    {index: 3, error: "OSError: broken"}
  ];
  const low = L.summarize(items, "detect", 0.1, ["part", "scratch"]);
  assert.deepEqual([low.images, low.errors, low.hits, low.count, low.tp, low.fp, low.fn], [4, 1, 2, 3, 2, 1, 0]);
  assert.equal(low.precision, 2 / 3);
  const high = L.summarize(items, "detect", 0.5, ["part", "scratch"]);
  assert.deepEqual([high.count, high.tp, high.fp, high.fn, high.recall], [1, 1, 0, 1, 0.5]);
  assert.deepEqual(L.filterItems(items, "mismatch", "detect", 0.5, []).map(item => item.index), [1]);
  assert.deepEqual(L.filterItems(items, "empty", "detect", 0.5, []).map(item => item.index), [1, 2]);
  assert.deepEqual(L.filterItems(items, "hits", "detect", 0.5, []).map(item => item.index), [0]);
  assert.deepEqual(L.filterItems(items, "errors", "detect", 0.5, []).map(item => item.index), [3]);
  // Without ground truth, nothing is judged.
  assert.equal(L.itemStatus({boxes: []}, "detect", 0.5, []).mismatch, null);
});

test("classification accuracy uses the top label; low confidence is counted separately", () => {
  const classes = ["NG", "OK"];
  const items = [
    {index: 0, top: [{cls: 1, conf: 0.95}, {cls: 0, conf: 0.05}], truth: {label: "OK"}},
    {index: 1, top: [{cls: 1, conf: 0.55}], truth: {label: "NG"}},
    {index: 2, top: [{cls: 0, conf: 0.4}]}
  ];
  const summary = L.summarize(items, "classify", 0.5, classes);
  assert.deepEqual([summary.correct, summary.total, summary.accuracy, summary.uncertain], [1, 2, 0.5, 1]);
  assert.deepEqual(L.itemStatus(items[1], "classify", 0.5, classes), {label: "OK", conf: 0.55, count: 1, uncertain: false, mismatch: true});
  assert.deepEqual(L.filterItems(items, "mismatch", "classify", 0.5, classes).map(item => item.index), [1]);
});

test("English and Japanese text have the same keys", () => {
  const {runResultsText} = require("vm").runInNewContext(require("fs").readFileSync(require("path").join(__dirname, "..", "run-results.js"), "utf8") + ";({runResultsText})", {});
  assert.deepEqual(Object.keys(runResultsText.en).sort(), Object.keys(runResultsText.ja).sort());
  assert.equal(L.fill("{a} and {b}", {a: 1}), "1 and {b}");
});

test("live refresh runs only for active runs and reports epoch progress", () => {
  assert.deepEqual(["starting", "preparing", "running", "completed", "failed", undefined].map(L.isLive),
    [true, true, true, false, false, false]);
  assert.equal(L.LIVE_SECONDS, 30);
  assert.deepEqual(L.progress(history, 50), {epoch: 3, epochs: 50});
  assert.deepEqual(L.progress({columns: [], rows: []}, "10"), {epoch: 0, epochs: 10});
  assert.deepEqual(L.progress(null, undefined), {epoch: 0, epochs: null});
  assert.deepEqual(L.progress({columns: ["x"], rows: [[1], [2]]}, 5), {epoch: 2, epochs: 5});
});

test("zoom keeps the point under the cursor and the image covering the view", () => {
  const start = {zoom: 1, x: 0, y: 0};
  const zoomed = L.zoomAt(start, 2, 100, 50, 400, 200);
  assert.deepEqual(zoomed, {zoom: 2, x: -100, y: -50});
  // Image point under the cursor stays put: (100 - x) / zoom is unchanged.
  assert.equal((100 - zoomed.x) / zoomed.zoom, 100);
  assert.deepEqual(L.zoomAt(zoomed, 0.1, 0, 0, 400, 200), {zoom: 1, x: 0, y: 0});
  assert.equal(L.zoomAt(start, 100, 0, 0, 400, 200).zoom, L.ZOOM_MAX);
  // Panning is clamped so no empty space shows past the image edges.
  assert.deepEqual(L.clampPan(2, 50, -500, 400, 200), {zoom: 2, x: 0, y: -200});
  assert.deepEqual(L.clampPan(1, -30, 20, 400, 200), {zoom: 1, x: 0, y: 0});
});

test("misses are listed per class, the weakest first", () => {
  const box = (cls, x, conf) => ({cls, conf, box: [x, 0, x + 10, 10]});
  const items = [{boxes: [box(0, 0, 0.9), box(0, 50, 0.1)], truth: {boxes: [box(0, 0), box(0, 50), box(1, 100)]}}, {error: "x"}, {boxes: []}];
  assert.deepEqual(L.perClass(items, "detect", 0.25, ["CLIP", "HOLE"]), [{label: "HOLE", right: 0, total: 1}, {label: "CLIP", right: 1, total: 2}]);
  const photo = (label, cls) => ({truth: {label}, top: [{cls, conf: 0.9}]});
  assert.deepEqual(L.perClass([photo("OK", 0), photo("NG", 0), photo("OK", 0)], "classify", 0.25, ["OK", "NG"]),
    [{label: "NG", right: 0, total: 1}, {label: "OK", right: 2, total: 2}]);
});

test("keypoints report their distance from the labels, and two swapped ends", () => {
  const object = keypoints => ({cls: 0, conf: 0.9, box: [0, 0, 100, 10], keypoints});
  const status = (found, wanted) => L.itemStatus({boxes: [object(found)], truth: {boxes: [object(wanted)]}}, "pose", 0.25, ["PART"]).points;
  assert.deepEqual(status([[5, 5], [98, 5]], [[2, 1, 2], [98, 5, 2]]), {worst: 5, swapped: false});
  assert.equal(status([[98, 5], [2, 5]], [[2, 5, 2], [98, 5, 2]]).swapped, true);
  assert.equal(status([[5, 5], [60, 5]], [[5, 5, 2], [98, 5, 0]]).worst, 0);  // A hidden point is not judged.
  assert.equal(status([], [[2, 5, 2]]), null);
});
