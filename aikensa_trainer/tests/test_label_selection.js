const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {test} = require("node:test");
const L = require("../label-selection.js");

const box = (x1, y1, x2, y2) => ({shape_type: "rectangle", points: [[x1, y1], [x2, y2]]});

test("labels have different colours, the same as in Results", () => {
  const labels = ["CLIPBROWN", "CLIPWHITE", "PART"];
  assert.equal(new Set(labels.map(label => L.colorOf(label, labels))).size, 3);
  assert.equal(L.colorOf("CLIPWHITE", labels), L.colorOf("CLIPWHITE", labels));
  assert.equal(new Set(L.COLORS).size, L.COLORS.length);
  const results = readFileSync(join(__dirname, "..", "run-results.js"), "utf8").match(/COLORS = (\[[^\]]+\])/)[1];
  assert.deepEqual(L.COLORS, JSON.parse(results));
});

test("a selection box takes every shape it touches, whichever way it is dragged", () => {
  const shapes = [box(10, 10, 20, 20), box(40, 20, 30, 10), box(100, 100, 120, 120),
    {shape_type: "circle", points: [[60, 15], [65, 15]]}, {shape_type: "point", points: [[12, 40]]}];
  assert.deepEqual(L.inBox(shapes, [15, 5], [56, 30]), [0, 1, 3]);
  assert.deepEqual(L.inBox(shapes, [56, 30], [15, 5]), [0, 1, 3]);
  assert.deepEqual(L.inBox(shapes, [11, 35], [13, 45]), [4]);
  assert.deepEqual(L.inBox(shapes, [200, 200], [210, 210]), []);
});

test("shapes moved together stop at the image edge without changing their distance", () => {
  const shapes = [box(10, 10, 20, 20), box(80, 50, 90, 60)];
  assert.deepEqual(L.limitMove(shapes, 5, -5, 100, 100), [5, -5]);
  assert.deepEqual(L.limitMove(shapes, 50, -50, 100, 100), [9, -10]);
});

test("the remaining selection follows its shapes when others are deleted", () => {
  assert.deepEqual(L.afterRemoval([0, 3, 5], [1, 3]), [0, 3]);
  assert.deepEqual(L.afterRemoval([1, 2], [1, 2]), []);
});

test("a box has a handle at all four corners, each moving one x and one y", () => {
  const shape = box(100, 200, 300, 400);
  assert.deepEqual(L.handles(shape).map(handle => handle.point), [[100, 200], [300, 200], [300, 400], [100, 400]]);
  const {x, y} = L.handleAt(shape, [303, 198], 8);
  assert.deepEqual([x, y], [1, 0]);
  assert.equal(L.handleAt(shape, [200, 300], 8), null);
  const line = {shape_type: "line", points: [[0, 0], [50, 50]]};
  assert.deepEqual(L.handleAt(line, [48, 50], 8), {x: 1, y: 1, point: [50, 50]});
});

test("a small box can still be grabbed in the middle, and the nearest corner is taken", () => {
  assert.equal(L.handleAt(box(0, 0, 12, 12), [6, 6], 8), null);
  assert.deepEqual(L.handleAt(box(0, 0, 12, 12), [11, 1], 8).point, [12, 0]);
});
