const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

function load() {
  const context = {text: {en: {}, ja: {}}};
  const source = readFileSync(join(__dirname, "..", "classification.js"), "utf8");
  const logic = vm.runInNewContext(`${source}\nclassReviewLogic`, context);
  return {logic, text: context.text};
}
const plain = value => JSON.parse(JSON.stringify(value));
const batch = (id, labels, extra = {}) => ({id, method: "import", status: "completed",
  items: labels.map((label, i) => ({file: `image_${i}.png`, source: `C:\\in\\${id}-${i}.png`, label})), ...extra});

test("English and Japanese classification texts have the same keys", () => {
  const {text} = load();
  assert.deepEqual(Object.keys(text.en).sort(), Object.keys(text.ja).sort());
});

test("OK and NG come first and are offered until other classes are used", () => {
  const {logic} = load();
  assert.deepEqual(plain(logic.classNames([])), ["OK", "NG"]);
  assert.deepEqual(plain(logic.classNames(logic.flatten([batch("a", ["NG"])]))), ["OK", "NG"]);
  assert.deepEqual(plain(logic.classNames(logic.flatten([batch("a", ["ORANGE", "NG", "BROWN", "__discard__"])]))), ["NG", "BROWN", "ORANGE"]);
  assert.deepEqual(plain(logic.classNames([], ["ORANGE"])), ["ORANGE"]);
  assert.deepEqual(plain(logic.classNames([], ["ok"])), ["ok", "NG"]);
});

test("images can be narrowed by class, import and file name; unfinished batches are left out", () => {
  const {logic} = load();
  const list = logic.flatten([batch("a", ["OK", null, "__discard__"]), batch("b", ["NG"]), batch("c", [null], {status: "running"})]);
  const keys = (...args) => plain(list.filter(entry => logic.matches(entry, ...args)).map(entry => entry.key));
  assert.deepEqual(keys("all", "", ""), ["a:0", "a:1", "a:2", "b:0"]);
  assert.deepEqual(keys("none", "", ""), ["a:1"]);
  assert.deepEqual(keys("discard", "", ""), ["a:2"]);
  assert.deepEqual(keys("class:NG", "", ""), ["b:0"]);
  assert.deepEqual(keys("all", "b", ""), ["b:0"]);
  assert.deepEqual(keys("all", "", "A-1.PNG"), ["a:1"]);
});

test("readiness reports missing classes, too few sources and strong imbalance", () => {
  const {logic} = load();
  const check = (labels, splits) => plain(logic.readiness(logic.summarize(logic.flatten([batch("a", labels)])), splits));
  assert.deepEqual(check(["OK", "OK", null]).problems.map(entry => entry.key), ["classNeedTwo"]);
  assert.deepEqual(check(["OK", "OK", "NG"]).problems, [{key: "classNeedMore", values: {label: "NG", count: 1, need: 2}}]);
  assert.deepEqual(check(["OK", "OK", "NG", "NG"]), {problems: [], warnings: []});
  assert.equal(check(["OK", "OK", "NG", "NG"], 3).problems.length, 2);
  const uneven = check([...Array(20).fill("OK"), "NG", "NG"]);
  assert.deepEqual(uneven.warnings, [{key: "classImbalance", values: {large: "OK", small: "NG", ratio: 10}}]);
  // Crops of one photo are one source image.
  const crops = {...batch("a", ["OK", "OK", "NG", "NG"])};
  crops.items.forEach(item => { item.source = "photo.png"; });
  assert.equal(logic.readiness(logic.summarize(logic.flatten([crops]))).problems.length, 2);
});

test("number keys pick classes and the focus moves on after a change", () => {
  const {logic} = load();
  assert.equal(logic.labelForKey("1", ["OK", "NG"]), "OK");
  assert.equal(logic.labelForKey("2", ["OK", "NG"]), "NG");
  assert.equal(logic.labelForKey("3", ["OK", "NG"]), undefined);
  assert.equal(logic.labelForKey("0", ["OK"]), null);
  assert.equal(logic.labelForKey("x", ["OK"]), "__discard__");
  assert.equal(logic.labelForKey("a", ["OK"]), undefined);
  const before = ["a", "b", "c", "d"];
  assert.equal(logic.nextFocus(before, new Set(["b"]), before), "c");
  assert.equal(logic.nextFocus(before, new Set(["b", "c"]), ["a", "d"]), "d");
  assert.equal(logic.nextFocus(before, new Set(["d"]), ["a", "b", "c"]), "c");
  assert.equal(logic.nextFocus(["a"], new Set(["a"]), []), null);
});
