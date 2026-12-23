const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const logic = require("../training-form.js");

const t = key => ({metricPrecision: "Precision", metricRecall: "Recall", metricTop1: "Top-1", metricPose: "Pose"})[key] || key;

test("split accepts totals of 100% with positive train and validation only", () => {
  assert.equal(logic.split("80", "20", "0").valid, true);
  assert.equal(logic.split(70, 20, 10).valid, true);
  assert.equal(logic.split(33.33, 33.33, 33.34).valid, true);
  const over = logic.split(80, 30, 0);
  assert.equal(over.valid, false);
  assert.equal(over.total, 110);
  assert.equal(logic.split(100, 0, 0).valid, false);
  assert.equal(logic.split(85, 20, -5).valid, false);
  assert.equal(logic.split("", "20", "0").valid, false);
});

test("epoch presets match only their exact values", () => {
  assert.equal(logic.preset("10"), "presetQuick");
  assert.equal(logic.preset(50), "presetStandard");
  assert.equal(logic.preset(150), "presetThorough");
  assert.equal(logic.preset(49), null);
});

test("progress is shown only for active runs and never exceeds the planned epochs", () => {
  assert.deepEqual(logic.runProgress({status: "running", epochs: 50, metrics: {epoch: "12"}}), {done: 12, total: 50});
  assert.deepEqual(logic.runProgress({status: "preparing", epochs: 50}), {done: 0, total: 50});
  assert.deepEqual(logic.runProgress({status: "running", epochs: 5, metrics: {epoch: "7"}}), {done: 5, total: 5});
  assert.equal(logic.runProgress({status: "completed", epochs: 50, metrics: {epoch: "50"}}), null);
  assert.equal(logic.runProgress({status: "imported"}), null);
  assert.equal(logic.runProgress({status: "running", epochs: "x"}), null);
});

test("metrics use readable names, keep unknown metrics and skip losses", () => {
  const entries = logic.metricEntries({
    "epoch": "3", "train/box_loss": "1.2", "metrics/precision(B)": "0.91234", "metrics/recall(P)": "0.5",
    "metrics/mAP50-95(B)": "0.6", "metrics/accuracy_top1": "0.875", "metrics/custom": "n/a"
  }, t);
  assert.deepEqual(entries, [["Precision", "0.912"], ["Pose Recall", "0.500"], ["mAP50-95", "0.600"],
    ["Top-1", "0.875"], ["custom", "n/a"]]);
  assert.deepEqual(logic.metricEntries(undefined, t), []);
});

test("blockers stop only clearly invalid starts", () => {
  const ok = {scopeReady: true, mode: "labeled", split: logic.split(80, 20, 0), device: "0", gpu: {available: true}};
  assert.deepEqual(logic.blockers(ok), []);
  assert.deepEqual(logic.blockers({...ok, scopeReady: false}), ["needProject"]);
  assert.deepEqual(logic.blockers({...ok, split: logic.split(80, 30, 0)}), ["blockSplit"]);
  assert.deepEqual(logic.blockers({...ok, mode: "prepared", split: logic.split(1, 1, 1), dataset: " "}), ["blockNeedDataset"]);
  assert.deepEqual(logic.blockers({...ok, labels: {images: 0}}), ["blockNoLabels"]);
  // Unchecked folders and missing GPU details are not treated as failures.
  assert.deepEqual(logic.blockers({...ok, labels: undefined, gpu: null}), []);
  assert.deepEqual(logic.blockers({...ok, mode: "reviewed", classProblems: true}), ["blockClasses"]);
  assert.deepEqual(logic.blockers({...ok, mode: "reviewed", classProblems: undefined}), []);
  // GPU failures are reported instead of falling back to CPU.
  assert.deepEqual(logic.blockers({...ok, gpu: {available: false}}), ["blockGpu"]);
  assert.deepEqual(logic.blockers({...ok, device: "cpu", gpu: {available: false}}), []);
});

test("a task goes on with the settings of its newest own training", () => {
  const labeled = {source: "C:\\x\\images", classes: ["A"], validation_fraction: .2, test_fraction: .1, tile_size: 640, overlap: .25, keypoints: 2};
  const run = {id: "b", created: "2026-12-20T00:00:00+00:00", task: "pose", model: "C:\\app\\yolo11m-pose.pt", epochs: 150, imgsz: 1280, batch: 4, device: "cpu", labeled};
  const runs = [{id: "import-1", status: "imported", task: "pose"}, {...run, task: "detect"}, run, {...run, id: "a", epochs: 1}];
  assert.equal(logic.newestRun(runs, "pose"), run);
  assert.equal(logic.newestRun(runs, "classify"), null);
  assert.deepEqual(logic.runSettings(run, "pose"), {modelVersion: "yolo11", modelSize: "m", epochs: "150", imgsz: "1280", batch: "4", device: "cpu",
    trainPercent: "70", valPercent: "20", testPercent: "10", trainTile: "640", trainOverlap: "0.25", trainKeypoints: "2"});
  // Own weights say nothing about a version and size; classification runs and damaged records leave the defaults.
  const own = logic.runSettings({...run, model: "D:\\best.pt", labeled: {tile_size: null}}, "detect");
  assert.deepEqual([own.modelVersion, own.modelSize, own.trainPercent, own.trainTile, own.trainOverlap, own.trainKeypoints], ["yolo26", "n", "80", "", ".2", "1"]);
  assert.deepEqual(logic.runSettings(null, "detect"), logic.DEFAULTS);
  assert.equal(logic.runSettings(null, "pose").trainKeypoints, "2");
  // The defaults are the ones the page starts with.
  const page = readFileSync(join(__dirname, "..", "index.html"), "utf8");
  for (const [id, value] of Object.entries(logic.DEFAULTS)) {
    const field = page.match(new RegExp(`<(?:input|select) id="${id}"[^>]*>(?:.*?</select>)?`))[0];
    const first = field.startsWith("<input") ? (field.match(/ value="([^"]*)"/) || ["", ""])[1]
      : (field.match(/<option value="([^"]*)" selected/) || field.match(/<option value="([^"]*)"/))[1];
    assert.equal(first, value, id);
  }
});

test("a typed class order stays when the labels are counted again", () => {
  const found = ["BROWN", "HOLE", "WHITE"];
  assert.deepEqual(logic.classList("", null, found), found);
  assert.deepEqual(logic.classList("BROWN, WHITE", ["BROWN", "WHITE"], found), found);  // Not edited.
  assert.deepEqual(logic.classList("WHITE, HOLE , BROWN", found, found), ["WHITE", "HOLE", "BROWN"]);
  // New labels go to the end, renamed ones disappear, names typed without any label stay.
  assert.deepEqual(logic.classList("WHITE, item, SPARE", ["WHITE", "item"], ["HOLE", "WHITE"]), ["WHITE", "SPARE", "HOLE"]);
  assert.deepEqual(logic.classList("WHITE, BROWN", null, found), found);  // Find classes, or another folder.
});

test("keypoint counts and the origin of weights are read", () => {
  assert.deepEqual(logic.pointCounts({keypoints: {1: 3, 2: 28}}), [[2, 28], [1, 3]]);
  assert.deepEqual([logic.pointCounts({}), logic.pointCounts(null)], [[], []]);
  assert.deepEqual(logic.weightsOrigin("C:\\P\\Parts\\workflows\\Clips\\.aikensa\\runs\\r1\\output\\weights\\best.pt"), {run: "r1", place: "Parts / Clips"});
  assert.deepEqual(logic.weightsOrigin("/home/me/Parts/.aikensa/runs/r2/output/weights/last.pt"), {run: "r2", place: "Parts"});
  assert.equal(logic.weightsOrigin("yolo26n.pt"), null);
});

test("template filling leaves unknown placeholders visible", () => {
  assert.equal(logic.fill("{images} images, {missing}", {images: 6}), "6 images, {missing}");
});

test("English and Japanese training text define the same keys", () => {
  const source = readFileSync(join(__dirname, "..", "training-form.js"), "utf8");
  const vm = require("node:vm"), context = {};
  vm.runInNewContext(source, context);
  assert.deepEqual(Object.keys(context.trainingFormText.ja).sort(), Object.keys(context.trainingFormText.en).sort());
});
