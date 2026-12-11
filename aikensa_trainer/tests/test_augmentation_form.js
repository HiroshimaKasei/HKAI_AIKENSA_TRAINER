const assert = require("node:assert/strict");
const {test} = require("node:test");
const {augmentationLogic: L, augmentationText} = require("../augmentation-form.js");

const t = key => augmentationText.en[key] || key;

test("presets match themselves and edits become custom", () => {
  for (const task of ["detect", "classify"]) {
    for (const preset of L.PRESETS) assert.equal(L.matchPreset(task, L.presetState(preset)), preset, `${task} ${preset}`);
  }
  const state = L.presetState("standard");
  state.builtin.rotation = "5";
  assert.equal(L.matchPreset("detect", state), "custom");
  // Classification ignores detection built-ins; only its own fields and the effects count.
  assert.equal(L.matchPreset("classify", state), "standard");
  state.effects.find(item => item.name === "grayscale").chance = 3;
  assert.equal(L.matchPreset("classify", state), "custom");
  // Strength of an effect that is off does not matter.
  const off = L.presetState("light");
  off.effects.find(item => item.name === "shadow").strength = 99;
  assert.equal(L.matchPreset("detect", off), "light");
});

test("standard detection preset equals the Ultralytics defaults", () => {
  assert.deepEqual(L.BUILTIN_PRESETS.standard, {hue: 1.5, saturation: 70, brightness: 40, rotation: 0, translate: 10,
    scale: 50, horizontal: 50, vertical: 0, mosaic: 100, mixup: 0});
  assert.deepEqual(Object.keys(L.BUILTIN_PRESETS.off), L.BUILTIN.map(field => field.key));
  for (const preset of L.PRESETS) {
    for (const name of Object.keys(L.EFFECT_PRESETS[preset])) assert.ok(L.EFFECTS.includes(name), name);
  }
});

test("payload sends only active effects and validates numbers", () => {
  const state = L.presetState("light");
  const detect = L.payload("detect", state);
  assert.equal(detect.augmentation_preset, "light");
  assert.deepEqual(detect.effects.map(item => item.name), ["blur", "gauss_noise", "jpeg", "brightness_contrast"]);
  assert.deepEqual(detect.augmentation, L.BUILTIN_PRESETS.light);
  const classify = L.payload("classify", state);
  assert.equal("augmentation" in classify, false);
  state.effects[0].strength = 250;
  assert.equal(L.payload("detect", state).effects[0].strength, 100);
  state.builtin.rotation = "200";
  assert.throws(() => L.payload("detect", state));
  state.builtin.rotation = "";
  assert.throws(() => L.payload("detect", state));
  assert.deepEqual(L.payload("detect", L.presetState("off")).effects, []);
});

test("summaries describe the level and active effects", () => {
  assert.equal(L.describe("detect", L.presetState("off"), t), "No augmentation");
  assert.equal(L.describe("detect", L.presetState("standard"), t), "Standard: 9 effects");
  const none = L.presetState("standard");
  none.effects.forEach(item => { item.chance = 0; });
  assert.equal(L.describe("detect", none, t), "Custom: no robustness effects");
  assert.equal(L.describeRun({augmentation_preset: "strong", effects: [{name: "blur", chance: 20, strength: 60}]}, t),
    "Strong (robustness) · Blur 20%");
  assert.equal(L.describeRun({}, t), "");
});

test("English and Japanese text have the same keys, including every effect", () => {
  assert.deepEqual(Object.keys(augmentationText.ja).sort(), Object.keys(augmentationText.en).sort());
  for (const name of L.EFFECTS) {
    assert.ok(augmentationText.en[`augEffect_${name}`] && augmentationText.en[`augEffectHint_${name}`], name);
  }
  for (const field of L.BUILTIN) assert.ok(augmentationText.en[`aug_${field.key}`], field.key);
});
