/* Train page step 4: data augmentation presets, Ultralytics position/color settings, Albumentations
   robustness effects (blur, noise, compression, lighting) and a preview of augmented images.
   Effects only change pixels, so labels stay valid; validation and test images are never augmented. */
var augmentationText = {
  en: {
    augStep: "Data augmentation",
    augStepHelp: "Random changes to training images each epoch help the model cope with blur, noise, lighting and position changes. Validation and test images, and your files, are not changed.",
    augPreset: "Augmentation level", augPreset_off: "Off", augPreset_light: "Light", augPreset_standard: "Standard",
    augPreset_strong: "Strong (robustness)", augPreset_custom: "Custom",
    augPresetHelp: "Light: small changes for clean, consistent images. Standard: Ultralytics defaults plus occasional blur, noise and lighting changes. Strong: frequent, stronger effects for robustness to camera and lighting variation.",
    augCustomize: "Customize augmentation",
    augBuiltin: "Position and color (Ultralytics)",
    augBuiltinHelp: "Applied by Ultralytics; boxes and keypoints move with the image. Percentages are chances or strengths.",
    aug_hue: "Hue shift (%)", aug_saturation: "Saturation (%)", aug_brightness: "Brightness (%)",
    aug_rotation: "Rotation (degrees)", aug_translate: "Shift (%)", aug_scale: "Zoom (%)",
    aug_horizontal: "Horizontal flip chance (%)", aug_vertical: "Vertical flip chance (%)",
    aug_mosaic: "Mosaic chance (%)", aug_mixup: "MixUp chance (%)",
    augEffects: "Robustness effects (Albumentations)",
    augEffectsHelp: "Each effect is applied independently with its chance. Strength sets how far it can go. These change pixels only, so labels stay valid.",
    augEffectName: "Effect", augEffectChance: "Chance (%)", augEffectStrength: "Strength",
    augEffect_blur: "Blur", augEffectHint_blur: "Soft or slightly out-of-focus images",
    augEffect_motion_blur: "Motion blur", augEffectHint_motion_blur: "Camera or part movement",
    augEffect_defocus: "Defocus", augEffectHint_defocus: "Lens focus error",
    augEffect_gauss_noise: "Gaussian noise", augEffectHint_gauss_noise: "Sensor noise",
    augEffect_iso_noise: "ISO noise", augEffectHint_iso_noise: "High-gain camera noise",
    augEffect_jpeg: "JPEG compression", augEffectHint_jpeg: "Compression artifacts",
    augEffect_downscale: "Low resolution", augEffectHint_downscale: "Lower camera resolution",
    augEffect_brightness_contrast: "Brightness / contrast", augEffectHint_brightness_contrast: "Lighting changes",
    augEffect_gamma: "Gamma", augEffectHint_gamma: "Exposure changes",
    augEffect_clahe: "Local contrast (CLAHE)", augEffectHint_clahe: "Uneven lighting",
    augEffect_shadow: "Shadows", augEffectHint_shadow: "Shadows from fixtures or hands",
    augEffect_sharpen: "Sharpen", augEffectHint_sharpen: "Over-sharpened cameras",
    augEffect_grayscale: "Grayscale", augEffectHint_grayscale: "Monochrome cameras",
    augClassBuiltin: "Crop, flip and color (classification)",
    augPreview: "Preview", augPreviewHelp: "Shows random results of the robustness effects on one image. Position, flip and mosaic changes also apply during training but are not shown here.",
    augPreviewPath: "Image or folder", augPreviewRun: "Preview effects", augPreviewNext: "Next image",
    augPreviewPrev: "Previous image", augPreviewBrowseImage: "Browse image…", augPreviewBrowseFolder: "Browse folder…",
    augPreviewOriginal: "Original", augPreviewNone: "No effect applied", augPreviewNeedPath: "Choose an image or folder to preview.",
    augPreviewImage: "Image {index} of {total} · {name}", augPreviewEmpty: "Turn on at least one effect to preview it.",
    augSummaryOff: "No augmentation", augSummaryEffects: "{count} effects", augSummaryNoEffects: "no robustness effects",
    augSummaryBuiltin: "{level}: {effects}", augRunLabel: "Augmentation: {value}",
    augInvalid: "Augmentation values must be numbers within their ranges (0–100%, rotation 0–180 degrees)."
  },
  ja: {
    augStep: "データ拡張",
    augStepHelp: "学習画像にエポックごとにランダムな変化を加え、ぼけ・ノイズ・照明・位置の変化に強いモデルにします。検証用・テスト用の画像と元のファイルは変更しません。",
    augPreset: "拡張の強さ", augPreset_off: "オフ", augPreset_light: "弱め", augPreset_standard: "標準",
    augPreset_strong: "強め（ロバスト性重視）", augPreset_custom: "カスタム",
    augPresetHelp: "弱め: きれいで安定した画像向けの小さな変化。標準: Ultralytics の既定値に、ときどきぼかし・ノイズ・照明変化を追加。強め: カメラや照明のばらつきに強くするため、強い変化を頻繁に加えます。",
    augCustomize: "データ拡張をカスタマイズ",
    augBuiltin: "位置と色（Ultralytics）",
    augBuiltinHelp: "Ultralytics が適用します。ボックスとキーポイントも画像に合わせて移動します。% は確率または強さです。",
    aug_hue: "色相のずれ (%)", aug_saturation: "彩度 (%)", aug_brightness: "明るさ (%)",
    aug_rotation: "回転 (度)", aug_translate: "移動 (%)", aug_scale: "拡大・縮小 (%)",
    aug_horizontal: "左右反転の確率 (%)", aug_vertical: "上下反転の確率 (%)",
    aug_mosaic: "モザイクの確率 (%)", aug_mixup: "MixUp の確率 (%)",
    augEffects: "ロバスト性エフェクト（Albumentations）",
    augEffectsHelp: "各エフェクトは確率に従って個別に適用されます。強さは変化の最大量です。画素だけを変えるため、ラベルはそのまま有効です。",
    augEffectName: "エフェクト", augEffectChance: "確率 (%)", augEffectStrength: "強さ",
    augEffect_blur: "ぼかし", augEffectHint_blur: "やわらかい画像・軽いピンぼけ",
    augEffect_motion_blur: "モーションブラー", augEffectHint_motion_blur: "カメラや部品の動き",
    augEffect_defocus: "ピンぼけ", augEffectHint_defocus: "レンズのピントずれ",
    augEffect_gauss_noise: "ガウスノイズ", augEffectHint_gauss_noise: "センサーノイズ",
    augEffect_iso_noise: "ISO ノイズ", augEffectHint_iso_noise: "高感度カメラのノイズ",
    augEffect_jpeg: "JPEG 圧縮", augEffectHint_jpeg: "圧縮によるノイズ",
    augEffect_downscale: "低解像度", augEffectHint_downscale: "解像度の低いカメラ",
    augEffect_brightness_contrast: "明るさ・コントラスト", augEffectHint_brightness_contrast: "照明の変化",
    augEffect_gamma: "ガンマ", augEffectHint_gamma: "露出の変化",
    augEffect_clahe: "局所コントラスト (CLAHE)", augEffectHint_clahe: "照明のむら",
    augEffect_shadow: "影", augEffectHint_shadow: "治具や手による影",
    augEffect_sharpen: "シャープ", augEffectHint_sharpen: "シャープネスの強いカメラ",
    augEffect_grayscale: "グレースケール", augEffectHint_grayscale: "モノクロカメラ",
    augClassBuiltin: "切り抜き・反転・色（画像分類）",
    augPreview: "プレビュー", augPreviewHelp: "1 枚の画像にロバスト性エフェクトをランダムに適用した結果を表示します。位置・反転・モザイクの変化も学習時に適用されますが、ここには表示されません。",
    augPreviewPath: "画像またはフォルダー", augPreviewRun: "エフェクトをプレビュー", augPreviewNext: "次の画像",
    augPreviewPrev: "前の画像", augPreviewBrowseImage: "画像を参照…", augPreviewBrowseFolder: "フォルダーを参照…",
    augPreviewOriginal: "元画像", augPreviewNone: "エフェクトなし", augPreviewNeedPath: "プレビューする画像またはフォルダーを選択してください。",
    augPreviewImage: "{total} 枚中 {index} 枚目 · {name}", augPreviewEmpty: "プレビューするには、エフェクトを 1 つ以上オンにしてください。",
    augSummaryOff: "データ拡張なし", augSummaryEffects: "エフェクト {count} 個", augSummaryNoEffects: "ロバスト性エフェクトなし",
    augSummaryBuiltin: "{level}: {effects}", augRunLabel: "データ拡張: {value}",
    augInvalid: "データ拡張の値は範囲内の数値で入力してください（0〜100%、回転は 0〜180 度）。"
  }
};

var augmentationLogic = (() => {
  const PRESETS = ["off", "light", "standard", "strong"];
  const BUILTIN = [
    {key: "hue", max: 100, step: 0.1}, {key: "saturation", max: 100}, {key: "brightness", max: 100},
    {key: "rotation", max: 180}, {key: "translate", max: 90}, {key: "scale", max: 90},
    {key: "horizontal", max: 100}, {key: "vertical", max: 100}, {key: "mosaic", max: 100}, {key: "mixup", max: 100}
  ];
  const EFFECTS = ["blur", "motion_blur", "defocus", "gauss_noise", "iso_noise", "jpeg", "downscale",
    "brightness_contrast", "gamma", "clahe", "shadow", "sharpen", "grayscale"];
  const NO_STRENGTH = new Set(["grayscale"]);
  // Detection/pose built-ins; "standard" equals the Ultralytics defaults.
  const BUILTIN_PRESETS = {
    off: {hue: 0, saturation: 0, brightness: 0, rotation: 0, translate: 0, scale: 0, horizontal: 0, vertical: 0, mosaic: 0, mixup: 0},
    light: {hue: 1, saturation: 30, brightness: 20, rotation: 0, translate: 5, scale: 20, horizontal: 50, vertical: 0, mosaic: 50, mixup: 0},
    standard: {hue: 1.5, saturation: 70, brightness: 40, rotation: 0, translate: 10, scale: 50, horizontal: 50, vertical: 0, mosaic: 100, mixup: 0},
    strong: {hue: 2, saturation: 70, brightness: 50, rotation: 10, translate: 15, scale: 60, horizontal: 50, vertical: 0, mosaic: 100, mixup: 10}
  };
  // Classification built-ins, matching the fields of the classification augmentation fieldset.
  const CLASS_PRESETS = {
    off: {policy: "off", horizontal: 0, vertical: 0, erasing: 0, crop: 0, color: 0},
    light: {policy: "off", horizontal: 50, vertical: 0, erasing: 10, crop: 30, color: 20},
    standard: {policy: "randaugment", horizontal: 50, vertical: 0, erasing: 40, crop: 50, color: 0},
    strong: {policy: "randaugment", horizontal: 50, vertical: 0, erasing: 50, crop: 70, color: 0}
  };
  const pair = (chance, strength) => ({chance, strength});
  const EFFECT_PRESETS = {
    off: {},
    light: {blur: pair(5, 30), gauss_noise: pair(5, 30), jpeg: pair(5, 30), brightness_contrast: pair(10, 30)},
    standard: {blur: pair(10, 40), motion_blur: pair(5, 40), gauss_noise: pair(10, 40), iso_noise: pair(5, 40),
      jpeg: pair(10, 40), downscale: pair(5, 40), brightness_contrast: pair(20, 40), gamma: pair(10, 40), clahe: pair(5, 40)},
    strong: {blur: pair(20, 60), motion_blur: pair(15, 60), defocus: pair(10, 50), gauss_noise: pair(20, 60),
      iso_noise: pair(15, 60), jpeg: pair(20, 60), downscale: pair(10, 60), brightness_contrast: pair(30, 60),
      gamma: pair(20, 60), clahe: pair(10, 50), shadow: pair(10, 50), sharpen: pair(10, 50), grayscale: pair(5, 50)}
  };

  const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (match, key) => key in values ? values[key] : match);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  /** Full effect table for a preset: every effect with chance (0 = off) and strength. */
  function presetEffects(preset) {
    const chosen = EFFECT_PRESETS[preset] || {};
    return EFFECTS.map(name => ({name, chance: chosen[name] ? chosen[name].chance : 0,
      strength: chosen[name] ? chosen[name].strength : 50}));
  }

  function presetState(preset) {
    return {preset, builtin: {...BUILTIN_PRESETS[preset]}, classify: {...CLASS_PRESETS[preset]}, effects: presetEffects(preset)};
  }

  const sameEffects = (a, b) => a.length === b.length && a.every((item, i) => item.name === b[i].name &&
    Number(item.chance) === Number(b[i].chance) && (Number(item.chance) === 0 || Number(item.strength) === Number(b[i].strength)));
  const sameObject = (a, b) => Object.keys(b).every(key => String(a[key]) === String(b[key]));

  /** The named preset that matches the current values for this task, or "custom". */
  function matchPreset(task, state) {
    for (const preset of PRESETS) {
      const builtin = task === "classify" ? sameObject(state.classify, CLASS_PRESETS[preset]) : sameObject(state.builtin, BUILTIN_PRESETS[preset]);
      if (builtin && sameEffects(state.effects, presetEffects(preset))) return preset;
    }
    return "custom";
  }

  /** Validate one number field like the server does; returns a finite number or throws. */
  function number(value, max, min = 0) {
    const parsed = Number(value);
    if (value === "" || !Number.isFinite(parsed) || parsed < min || parsed > max) throw Error(`out of range ${min}-${max}`);
    return parsed;
  }

  /** Request fields for /train. Classification built-ins are sent by the existing classification fields. */
  function payload(task, state) {
    const effects = state.effects.filter(item => Number(item.chance) > 0)
      .map(item => ({name: item.name, chance: number(item.chance, 100), strength: clamp(Math.round(Number(item.strength) || 50), 1, 100)}));
    const result = {augmentation_preset: matchPreset(task, state), effects};
    if (task !== "classify") {
      result.augmentation = {};
      for (const field of BUILTIN) result.augmentation[field.key] = number(state.builtin[field.key], field.max);
    }
    return result;
  }

  /** Short description for summaries: "Standard: 9 effects" etc. */
  function describe(task, state, t) {
    const preset = matchPreset(task, state);
    const active = state.effects.filter(item => Number(item.chance) > 0).length;
    if (preset === "off") return t("augSummaryOff");
    return fill(t("augSummaryBuiltin"), {level: t(`augPreset_${preset}`),
      effects: active ? fill(t("augSummaryEffects"), {count: active}) : t("augSummaryNoEffects")});
  }

  /** Describe a run's stored settings (job.json) for the Results page. */
  function describeRun(job, t) {
    if (!job || (!job.augmentation_preset && !job.effects)) return "";
    const preset = job.augmentation_preset || "custom";
    if (preset === "off") return t("augSummaryOff");
    const effects = (job.effects || []).map(item => `${t(`augEffect_${item.name}`)} ${item.chance}%`);
    return `${t(`augPreset_${preset}`)}${effects.length ? ` · ${effects.join(", ")}` : ""}`;
  }

  return {PRESETS, BUILTIN, EFFECTS, NO_STRENGTH, BUILTIN_PRESETS, CLASS_PRESETS, EFFECT_PRESETS,
    fill, presetEffects, presetState, matchPreset, payload, describe, describeRun};
})();

if (typeof document !== "undefined" && typeof text !== "undefined") (() => {
  Object.assign(text.en, augmentationText.en);
  Object.assign(text.ja, augmentationText.ja);
  const L = augmentationLogic, fill = L.fill;
  const STORAGE = task => `aikensa-augmentation:${task === "classify" ? "classify" : "detect"}`;
  const task = () => $("trainTask").value;
  const card = $("augmentationStep");
  const CLASS_FIELDS = {policy: "classAugPolicy", horizontal: "classAugHorizontal", vertical: "classAugVertical",
    erasing: "classAugErasing", crop: "classAugCrop", color: "classAugColor"};
  let state = null, stateTask = null, preview = {index: 0, result: null, busy: false, path: ""};

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node[key] = value;
      else if (key in node && typeof value !== "string") node[key] = value;
      else node.setAttribute(key, value === true ? "" : value);
    }
    node.append(...children.flat().filter(child => child !== null && child !== undefined && child !== false));
    return node;
  }

  function load(forTask) {
    const fallback = L.presetState("standard");
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE(forTask)) || "null");
      if (!saved || typeof saved !== "object") return fallback;
      const effects = L.EFFECTS.map(name => {
        const item = (saved.effects || []).find(entry => entry && entry.name === name) || {};
        return {name, chance: Number.isFinite(Number(item.chance)) ? Number(item.chance) : 0,
          strength: Number.isFinite(Number(item.strength)) ? Number(item.strength) : 50};
      });
      return {preset: saved.preset || "custom", builtin: {...fallback.builtin, ...(saved.builtin || {})},
        classify: {...fallback.classify, ...(saved.classify || {})}, effects};
    } catch { return fallback; }
  }
  const save = () => localStorage.setItem(STORAGE(stateTask), JSON.stringify(state));

  // Classification built-ins live in the existing classification fieldset; keep both in step.
  function readClassFields() {
    for (const [key, id] of Object.entries(CLASS_FIELDS)) state.classify[key] = key === "policy" ? $(id).value : Number($(id).value);
  }
  function writeClassFields() {
    for (const [key, id] of Object.entries(CLASS_FIELDS)) $(id).value = state.classify[key];
    updateClassAugmentation();
  }

  function ensureState() {
    if (state && stateTask === (task() === "classify" ? "classify" : "detect")) return;
    stateTask = task() === "classify" ? "classify" : "detect";
    state = load(stateTask);
    if (stateTask === "classify") writeClassFields();
    build();
  }

  function applyPreset(preset) {
    state = {...L.presetState(preset), preset};
    if (stateTask === "classify") writeClassFields();
    save();
    build();
    refreshTraining();
  }

  function changed() {
    state.preset = L.matchPreset(task(), state);
    save();
    renderStatus();
    refreshTraining();
  }

  function refreshTraining() { if (window.trainingForm) window.trainingForm.render(); }

  function builtinGrid() {
    return el("div", {class: "aug-grid"}, L.BUILTIN.map(field => el("div", {},
      el("label", {for: `aug_${field.key}`, text: t(`aug_${field.key}`)}),
      el("input", {id: `aug_${field.key}`, type: "number", min: "0", max: String(field.max), step: String(field.step || 1),
        value: String(state.builtin[field.key]), required: true,
        oninput: event => { state.builtin[field.key] = event.target.value; changed(); }}))));
  }

  function effectRows() {
    return el("div", {class: "aug-effects", role: "table", "aria-label": t("augEffects")},
      el("div", {class: "aug-effect head", role: "row"},
        el("span", {role: "columnheader", text: t("augEffectName")}),
        el("span", {role: "columnheader", text: t("augEffectChance")}),
        el("span", {role: "columnheader", text: t("augEffectStrength")})),
      state.effects.map(item => {
        const strength = el("input", {type: "range", min: "1", max: "100", value: String(item.strength),
          "aria-label": `${t(`augEffect_${item.name}`)} ${t("augEffectStrength")}`,
          disabled: L.NO_STRENGTH.has(item.name) || Number(item.chance) <= 0,
          oninput: event => { item.strength = Number(event.target.value); strengthText.textContent = event.target.value; changed(); }});
        const strengthText = el("output", {class: "aug-strength-value", text: L.NO_STRENGTH.has(item.name) ? "—" : String(item.strength)});
        const row = el("div", {class: `aug-effect${Number(item.chance) > 0 ? " on" : ""}`, role: "row"},
          el("span", {class: "aug-effect-name", role: "cell"},
            el("strong", {text: t(`augEffect_${item.name}`)}), el("small", {text: t(`augEffectHint_${item.name}`)})),
          el("span", {role: "cell"}, el("input", {type: "number", min: "0", max: "100", value: String(item.chance),
            "aria-label": `${t(`augEffect_${item.name}`)} ${t("augEffectChance")}`,
            oninput: event => {
              item.chance = event.target.value;
              const on = Number(item.chance) > 0;
              row.classList.toggle("on", on);
              strength.disabled = L.NO_STRENGTH.has(item.name) || !on;
              changed();
            }})),
          el("span", {class: "aug-strength", role: "cell"}, strength, strengthText));
        return row;
      }));
  }

  function previewBlock() {
    const pathInput = el("input", {id: "augPreviewPath", value: preview.path || defaultPreviewPath(),
      oninput: event => { preview.path = event.target.value; preview.index = 0; }});
    const browse = kind => perform(async () => {
      const out = await api("/browse", {kind});
      if (out.path) { preview.path = out.path; preview.index = 0; pathInput.value = out.path; await runPreview(); }
    });
    return el("section", {class: "aug-preview"},
      el("h3", {text: t("augPreview")}), el("p", {class: "small", text: t("augPreviewHelp")}),
      el("div", {class: "row"},
        el("div", {}, el("label", {for: "augPreviewPath", text: t("augPreviewPath")}), pathInput),
        el("button", {class: "btn", type: "button", text: t("augPreviewBrowseImage"), onclick: () => browse("image")}),
        el("button", {class: "btn", type: "button", text: t("augPreviewBrowseFolder"), onclick: () => browse("folder")})),
      el("div", {class: "aug-preview-actions"},
        el("button", {class: "btn primary", type: "button", id: "augPreviewRun", text: t("augPreviewRun"), onclick: () => perform(runPreview)}),
        el("button", {class: "btn", type: "button", text: t("augPreviewPrev"), onclick: () => perform(() => { preview.index = Math.max(0, preview.index - 1); return runPreview(); })}),
        el("button", {class: "btn", type: "button", text: t("augPreviewNext"), onclick: () => perform(() => { preview.index += 1; return runPreview(); })}),
        el("span", {class: "small", id: "augPreviewStatus", role: "status"})),
      el("div", {class: "aug-preview-grid", id: "augPreviewGrid"}));
  }

  function defaultPreviewPath() {
    if ($("trainSourceMode").value === "labeled" && $("trainSource").value) return $("trainSource").value;
    const folder = document.querySelector("#classFolderRows .class-folder-path");
    if ($("trainSourceMode").value === "folders" && folder && folder.value) return folder.value;
    return project || "";
  }

  async function runPreview() {
    const status = $("augPreviewStatus"), grid = $("augPreviewGrid");
    const path = ($("augPreviewPath").value || "").trim();
    if (!path) throw Error(t("augPreviewNeedPath"));
    let effects;
    try { effects = L.payload(task(), state).effects; } catch { throw Error(t("augInvalid")); }
    if (!effects.length) { status.textContent = t("augPreviewEmpty"); grid.replaceChildren(); return; }
    preview.path = path;
    $("augPreviewRun").disabled = true;
    status.textContent = t("working");
    try {
      const result = await api("/augment/preview", {path, index: preview.index, count: 6, effects});
      preview.index = result.index;
      preview.result = result;
      status.textContent = fill(t("augPreviewImage"), {index: result.index + 1, total: result.total,
        name: result.path.split(/[\\/]/).pop()});
      grid.replaceChildren(
        el("figure", {class: "aug-variant original"}, el("img", {src: result.original, alt: t("augPreviewOriginal")}),
          el("figcaption", {text: t("augPreviewOriginal")})),
        ...result.variants.map(variant => {
          const caption = variant.applied.length ? variant.applied.map(name => t(`augEffect_${name}`)).join(", ") : t("augPreviewNone");
          return el("figure", {class: "aug-variant"}, el("img", {src: variant.image, alt: caption}), el("figcaption", {text: caption}));
        }));
    } catch (error) {
      status.textContent = `${t("error")}: ${error.message}`;
      throw error;
    } finally { $("augPreviewRun").disabled = false; }
  }

  function renderStatus() {
    const preset = state.preset = L.matchPreset(task(), state);
    card.querySelectorAll("[data-aug-preset]").forEach(chip => chip.setAttribute("aria-pressed", String(chip.dataset.augPreset === preset)));
    const summary = $("augSummary");
    if (summary) summary.textContent = L.describe(task(), state, t);
  }

  function build() {
    const open = card.querySelector("details.aug-customize") ? card.querySelector("details.aug-customize").open : false;
    const classFieldset = $("classAugmentation");
    const classify = stateTask === "classify";
    const details = el("details", {class: "aug-customize", open, ontoggle: () => {
      if (details.open && !preview.path && $("augPreviewPath")) $("augPreviewPath").value = defaultPreviewPath();
    }},
      el("summary", {text: t("augCustomize")}),
      classify ? el("section", {class: "aug-section", id: "augClassSection"}, el("h3", {text: t("augClassBuiltin")}))
        : el("section", {class: "aug-section"}, el("h3", {text: t("augBuiltin")}), el("p", {class: "small", text: t("augBuiltinHelp")}), builtinGrid()),
      el("section", {class: "aug-section"}, el("h3", {text: t("augEffects")}), el("p", {class: "small", text: t("augEffectsHelp")}), effectRows()),
      previewBlock());
    card.replaceChildren(
      el("h2", {class: "train-step-title"}, el("span", {class: "train-step-number", "aria-hidden": "true", text: "4"}),
        el("span", {id: "augStepTitle", text: t("augStep")})),
      el("p", {class: "small train-step-help", text: t("augStepHelp")}),
      el("div", {class: "split-head"},
        el("p", {class: "choice-caption", text: t("augPreset")}),
        el("div", {class: "chip-group", role: "group", "aria-label": t("augPreset")},
          L.PRESETS.map(preset => el("button", {type: "button", class: "chip", "data-aug-preset": preset,
            text: t(`augPreset_${preset}`), onclick: () => applyPreset(preset)})),
          el("span", {class: "chip static", "data-aug-preset": "custom", text: t("augPreset_custom")}))),
      el("p", {class: "small", id: "augPresetHelp", text: t("augPresetHelp")}),
      el("p", {class: "aug-summary", id: "augSummary"}),
      details);
    card.setAttribute("aria-labelledby", "augStepTitle");
    if (classify) {
      const section = $("augClassSection");
      section.append(classFieldset);
    } else {
      details.after(classFieldset); // keep it in the form; it stays hidden for detection and pose
    }
    if (preview.result && preview.path) {
      // Keep the previous preview visible after a rebuild (language change).
      const status = $("augPreviewStatus");
      status.textContent = fill(t("augPreviewImage"), {index: preview.result.index + 1, total: preview.result.total,
        name: preview.result.path.split(/[\\/]/).pop()});
    }
    renderStatus();
  }

  // Classification fields edited directly also change the preset.
  for (const id of Object.values(CLASS_FIELDS)) {
    $(id).addEventListener("input", () => { if (stateTask === "classify") { readClassFields(); changed(); } });
    $(id).addEventListener("change", () => { if (stateTask === "classify") { readClassFields(); changed(); } });
  }

  const originalTask = updateTask;
  window.updateTask = () => { originalTask(); ensureState(); };
  const originalTranslate = translate;
  window.translate = () => { originalTranslate(); if (state) { build(); } };

  window.augmentationForm = {
    payload: currentTask => {
      ensureState();
      try { return L.payload(currentTask, state); } catch { throw Error(t("augInvalid")); }
    },
    summary: () => { ensureState(); return L.describe(task(), state, t); },
    describeRun: job => L.describeRun(job, t),
    applyPreset
  };
  ensureState();
})();

if (typeof module === "object" && module.exports) module.exports = {augmentationLogic, augmentationText};
