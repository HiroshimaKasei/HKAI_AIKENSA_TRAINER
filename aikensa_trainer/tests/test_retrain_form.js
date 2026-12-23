const assert = require("node:assert/strict");
const {test} = require("node:test");
const L = require("../retrain-form.js");

const OLD = ["WHITECLIP", "BROWNCLIP", "YELLOWCLIP", "ORANGECLIP", "HOLE"];

test("old classes keep their ids, whatever the labels are, and new ones follow", () => {
  const plan = L.plan(OLD, {BROWNCLIP: 12, ORANGECLIP: 3, WHITECLIP: 20, YELLOWCLIP: 4, GREENCLIP: 2}, {GREENCLIP: "+"});
  assert.deepEqual(plan.rows.map(row => [row.id, row.name, row.old, row.annotations]), [[0, "WHITECLIP", true, 20], [1, "BROWNCLIP", true, 12],
    [2, "YELLOWCLIP", true, 4], [3, "ORANGECLIP", true, 3], [4, "HOLE", true, 0], [5, "GREENCLIP", false, 2]]);
  assert.deepEqual(plan.missing, ["HOLE"]);
  assert.deepEqual([plan.added, plan.pending, plan.rename], [["GREENCLIP"], [], {}]);
});

test("an unknown label waits for a decision and can stand for an old class", () => {
  const labels = {CLIPWHITE: 7, WHITECLIP: 1, Hole: 2};
  assert.deepEqual(L.plan(OLD, labels, {}).pending, ["CLIPWHITE", "Hole"]);
  const plan = L.plan(OLD, labels, {CLIPWHITE: "=WHITECLIP", Hole: "=HOLE"});
  assert.deepEqual(plan.rename, {CLIPWHITE: "WHITECLIP", Hole: "HOLE"});
  assert.deepEqual([plan.rows[0].annotations, plan.rows[4].annotations, plan.rows.length], [8, 2, 5]);
  // A choice made for another model does not count when its class is not there.
  assert.deepEqual(L.plan(["A"], {CLIPWHITE: 1}, {CLIPWHITE: "=WHITECLIP"}).pending, ["CLIPWHITE"]);
});

test("similar names are suggested, different ones are not", () => {
  for (const [label, name] of [["whiteclip", "WHITECLIP"], ["White Clip", "WHITECLIP"], ["CLIPWHITE", "WHITECLIP"], ["CLIP_BROWN", "BROWNCLIP"],
    ["HOLES", "HOLE"], ["ORANGCLIP", "ORANGECLIP"], ["\uff28\uff2f\uff2c\uff25", "HOLE"]]) assert.equal(L.similar(label, OLD), name, label);
  for (const label of ["GREENCLIP", "PART", "CLIP"]) assert.equal(L.similar(label, OLD), null, label);
  assert.equal(L.similar("OK", ["NG"]), null);
});

test("spellings of one class are found, ordinary part names are not", () => {
  const twins = (...names) => L.twins(Object.fromEntries(names.map((name, at) => [name, at + 1])));
  assert.deepEqual(L.twins({CLIPWHITE: 40, HOLE: 25, Hole: 2, WHITECLIP: 3, "\uff28\uff2f\uff2c\uff25": 1, PART: 9}),
    [["CLIPWHITE", "WHITECLIP"], ["HOLE", "Hole", "\uff28\uff2f\uff2c\uff25"]]);
  assert.deepEqual(twins("CLIP_LEFT1", "LEFT CLIP 1", "CLIP_LEFT2"), [["LEFT CLIP 1", "CLIP_LEFT1"]]);
  for (const pair of [["CLIP12", "CLIP21"], ["A1B2", "A2B1"], ["PIN01", "PIN10"], ["L_R", "R_L"], ["CLIP1", "CLIP2"], ["HOLE", "HOLES"], ["OK", "NG"]]) {
    assert.deepEqual(twins(...pair), [], pair.join());
  }
});

test("the finished model is compared with the planned classes", () => {
  const plan = {names: ["A", "B"], added: ["C"]};
  assert.equal(L.check({...plan, result: ["A", "B", "C"]}), true);
  assert.equal(L.check({...plan, result: ["B", "A", "C"]}), false);
  assert.equal(L.check({...plan, result: ["A", "B"]}), false);
  assert.equal(L.check(plan), null);
});
