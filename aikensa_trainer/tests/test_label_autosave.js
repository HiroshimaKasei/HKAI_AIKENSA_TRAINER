const assert = require("node:assert/strict");
const {test} = require("node:test");
const labelAutoSaver = require("../label-autosave.js");

function fakeTimers() {
  let now = 0, next = 1;
  const pending = new Map();
  return {
    setTimeout(callback, delay) { const id = next++; pending.set(id, {at: now + delay, callback}); return id; },
    clearTimeout(id) { pending.delete(id); },
    async advance(ms) {
      now += ms;
      for (const [id, timer] of [...pending].sort((a, b) => a[1].at - b[1].at)) {
        if (timer.at > now || !pending.has(id)) continue;
        pending.delete(id);
        timer.callback();
      }
      await new Promise(resolve => setImmediate(resolve));
    },
    get count() { return pending.size; }
  };
}

function setup(ready = true) {
  const timers = fakeTimers(), saves = [], errors = [];
  const state = {ready, fail: null};
  const controller = labelAutoSaver.create({
    timers, delay: 1000, ready: () => state.ready,
    async save() { saves.push(timers.count); if (state.fail) throw state.fail; state.ready = false; return true; },
    onError: error => errors.push(error.message)
  });
  return {timers, saves, errors, state, controller};
}

test("an edit saves once after the delay", async () => {
  const s = setup();
  assert.equal(s.controller.schedule("a"), true);
  await s.timers.advance(999);
  assert.equal(s.saves.length, 0);
  await s.timers.advance(1);
  assert.equal(s.saves.length, 1);
  assert.equal(s.controller.pending, false);
});

test("new edits restart the delay but repeated renders of the same content do not", async () => {
  const s = setup();
  s.controller.schedule("a");
  await s.timers.advance(600);
  s.controller.schedule("a");
  await s.timers.advance(400);
  assert.equal(s.saves.length, 1, "same content keeps the original deadline");
  s.state.ready = true;
  s.controller.schedule("b");
  await s.timers.advance(600);
  s.controller.schedule("c");
  await s.timers.advance(600);
  assert.equal(s.saves.length, 1, "a new edit restarts the delay");
  await s.timers.advance(400);
  assert.equal(s.saves.length, 2);
});

test("nothing is scheduled or saved while saving is not allowed", async () => {
  const s = setup(false);
  assert.equal(s.controller.schedule("empty"), false);
  assert.equal(s.timers.count, 0);
  assert.equal(await s.controller.flush(), false);
  // Content that becomes unsaveable before the deadline (for example, all shapes deleted) is skipped.
  s.state.ready = true;
  s.controller.schedule("a");
  s.state.ready = false;
  s.controller.schedule("");
  await s.timers.advance(2000);
  assert.equal(s.saves.length, 0);
});

test("flush saves immediately and cancels the timer", async () => {
  const s = setup();
  s.controller.schedule("a");
  assert.equal(await s.controller.flush(), true);
  assert.deepEqual(s.saves, [0]);
  await s.timers.advance(2000);
  assert.equal(s.saves.length, 1);
});

test("failures are reported and do not throw", async () => {
  const s = setup();
  s.state.fail = Error("changed on disk");
  assert.equal(await s.controller.flush(), false);
  assert.deepEqual(s.errors, ["changed on disk"]);
  s.controller.schedule("a");
  s.controller.cancel();
  await s.timers.advance(2000);
  assert.equal(s.saves.length, 1);
});

test("one save runs at a time, and what changes meanwhile is saved by the next one", async () => {
  const timers = fakeTimers(), saved = [], changes = [];
  let content = "a", stored = "", release;
  const controller = labelAutoSaver.create({
    timers, delay: 1000, ready: () => content !== stored, onChange: () => changes.push(!!controller.running),
    async save() {
      const copy = content;
      saved.push(copy);
      await new Promise(resolve => { release = resolve; });
      stored = copy;
      return true;
    }
  });
  const first = controller.flush();
  await timers.advance(0);
  content = "b";
  const second = controller.flush();
  await timers.advance(0);
  assert.deepEqual(saved, ["a"], "the second save waits");
  release();
  assert.equal(await first, true);
  await timers.advance(0);
  assert.deepEqual(saved, ["a", "b"]);
  release();
  assert.equal(await second, true);
  assert.equal(controller.running, null);
  assert.deepEqual(changes, [true, false, true, false]);
  assert.equal(await controller.flush(), false);
});
