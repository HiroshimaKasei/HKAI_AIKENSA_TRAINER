const assert = require("node:assert/strict");
const {test} = require("node:test");
const L = require("../training-progress.js");

const run = (progress, status = "running") => ({status, progress});

test("the bars show the whole training and the current epoch", () => {
  assert.deepEqual(L.bars(run(null)), {total: null, step: null});
  assert.deepEqual(L.bars(run({phase: "training", epoch: 3, epochs: 10, batch: 30, batches: 60})), {total: 0.25, step: 0.5});
  // Validation belongs to the epoch that was just trained; the bar never goes back.
  assert.deepEqual(L.bars(run({phase: "validating", epoch: 3, epochs: 10, batch: 1, batches: 4})), {total: 0.3, step: 0.25});
  assert.equal(L.bars(run({phase: "training", epoch: 4, epochs: 10, batch: 0, batches: 60})).total, 0.3);
  assert.deepEqual(L.bars(run({phase: "finishing", epoch: 10, epochs: 10, batch: 0, batches: 0})), {total: 1, step: null});
});

test("the time left comes from the last epoch and is not guessed before the first one ends", () => {
  assert.equal(L.remaining({phase: "training", epoch: 1, epochs: 10, batch: 5, batches: 10}), null);
  assert.equal(L.remaining({phase: "training", epoch: 6, epochs: 10, batch: 5, batches: 10, epoch_seconds: 20}), 90);
  assert.equal(L.remaining({phase: "validating", epoch: 10, epochs: 10, batch: 1, batches: 2, epoch_seconds: 20}), null);
  assert.deepEqual([L.duration(0), L.duration(42), L.duration(300), L.duration(3600 * 2 + 300)],
    [{key: "liveSeconds", n: 1}, {key: "liveSeconds", n: 42}, {key: "liveMinutes", n: 5}, {key: "liveHours", h: 2, n: 5}]);
});

test("known failures get advice with the batch that was really used", () => {
  const failed = {status: "failed", imgsz: 1280, batch: 8};
  assert.deepEqual(L.failure({...failed, error_code: "gpu_oom"}), {key: "failGpuMemory", imgsz: 1280, batch: 8, used: undefined});
  assert.equal(L.failure({...failed, error_code: "gpu_oom", progress: {batch_used: 2}}).used, 2);
  assert.equal(L.failure({...failed, error_code: "gpu_oom", batch_used: 1}).key, "failGpuMemoryReduced");
  assert.equal(L.failure({...failed, error_code: "ram_oom"}).key, "failPcMemory");
  assert.equal(L.failure({...failed, error_code: "interrupted"}).key, "failInterrupted");
  assert.equal(L.failure({...failed, error: "ValueError: x"}), null);
});

test("phases before the first batch have their own text, and the main score is chosen by task", () => {
  assert.equal(L.phase(run(null, "preparing")), "preparing");
  assert.equal(L.phase(run(null)), "loading");
  assert.equal(L.phase(run({phase: "validating", epoch: 1})), "validating");
  assert.equal(L.score({metrics: {"metrics/mAP50(B)": 0.9, "metrics/mAP50(P)": 0.7}}).value, 0.7);
  assert.deepEqual(L.score({metrics: {"metrics/accuracy_top1": 0.8}}), {name: "Top-1", value: 0.8});
  assert.equal(L.score({}), null);
});
