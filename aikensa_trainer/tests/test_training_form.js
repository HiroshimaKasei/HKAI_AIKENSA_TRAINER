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

test("template filling leaves unknown placeholders visible", () => {
  assert.equal(logic.fill("{images} images, {missing}", {images: 6}), "6 images, {missing}");
});

test("English and Japanese training text define the same keys", () => {
  const source = readFileSync(join(__dirname, "..", "training-form.js"), "utf8");
  const vm = require("node:vm"), context = {};
  vm.runInNewContext(source, context);
  assert.deepEqual(Object.keys(context.trainingFormText.ja).sort(), Object.keys(context.trainingFormText.en).sort());
});
