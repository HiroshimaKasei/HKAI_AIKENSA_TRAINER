(() => {
  for (const language of ["en", "ja"]) Object.assign(text[language], labelReplacer.texts[language]);
  Object.assign(text.en, {
    labeling: "Label images", labelUseDataset: "Use folder for dataset", labelSave: "Save labels",
    labelExplorer: "Image explorer", labelExplorerHelp: "Select a folder, then open an image. JSON labels are saved beside it.",
    labelUp: "Parent", labelSearch: "Filter files", labelSelect: "Select", labelBox: "Rectangle",
    labelPoint: "Point", labelLine: "Line", labelPolygon: "Polygon", labelLinestrip: "Polyline",
    labelCircle: "Circle", labelPan: "Pan", labelUndo: "Undo", labelRedo: "Redo", labelFit: "Fit",
    labelInstructions: "Drag to draw boxes or lines; click for points. For polygons or polylines, click vertices and press Enter to finish. Drag a shape or its handles to edit; use the mouse wheel to zoom and middle-drag to pan. With a drawing tool, a click without dragging selects the annotation there. The zoom stays for the next image of the same size; Fit resets it.",
    labelObjects: "Annotations", labelClass: "Label", labelGroup: "Group ID (optional)",
    labelGroupHelp: "For multiple keypoints of one object, give its points the same group ID. For two lines, draw two independent line shapes.",
    labelOverlapMark: "Two boxes on one object", labelOverlapCount: "with two boxes on one object",
    labelOverlapRow: "Covers the same object as annotation {other}. Delete one, or change its label.",
    labelFilterOverlap: "Two boxes on one object",
    autoOverlapSkipped: "{count} unchecked: a box is already on that object.",
    labelChangeClass: "Change the label of annotation {object}", labelNewClass: "New label…",
    labelNewClassPrompt: "Name of the new label:", labelBadClass: "Labels cannot be empty or contain commas.",
    labelMenuTitle: "Change label", labelMenuTitleMany: "Change label of {count}",
    labelSelectHelp: "Right-click an annotation or a suggestion to change its label. To select several annotations, drag a box around them with Select. Start on an empty spot, or hold Shift to start anywhere. Ctrl+click adds or removes one.",
    labelSelected: "{count} selected", labelChangeAll: "Change label to…", labelChangeSuggested: "Change all {count} to…", labelDeleteAll: "Delete selected",
    labelApply: "Apply to selected", labelDeleteObject: "Delete annotation {object}", labelUnsaved: "Discard unsaved annotation changes?",
    labelEmpty: "Save an empty annotation as a confirmed negative image?",
    labelNeedImage: "Open an image first.", labelNeedClass: "Enter a label first.",
    labelNeedSelection: "Select an annotation first.", labelDraft: "Finish or cancel the current shape before saving.",
    labelSaved: "Saved", labelChanged: "Unsaved changes", labelUnlabeled: "Not yet saved",
    labelCountText: "images", labelSelectFolder: "Select an image folder first.",
    labelVertexCount: "More vertices are required.", labelUnsupported: "Detection export uses rectangles; pose export uses points, lines and polylines.",
    labelFolderAria: "Image folder", labelCanvasAria: "Image annotation canvas", labelZoomInAria: "Zoom in", labelZoomOutAria: "Zoom out",
    labelAutoSave: "Auto-save", labelAutoSaved: "Auto-saved", labelSaving: "Saving…",
    labelAutoSaveHelp: "Save annotations automatically shortly after each change and before moving to another image. Images with no annotations are never saved automatically; use Save labels to confirm a negative image.",
    labelAutoSaveFailed: "Auto-save failed: {error}",
    labelChangedOnDisk: "The label file has changed since this image was opened. Click the image in the list to reload it.",
    labelSkipped: "Skipped, cannot be opened: {names}\n{error}",
    labelEmptied: "You removed every annotation, but the label file still has them.\n\nOK: save this image as having no objects.\nCancel: stay on this image. Undo brings the annotations back.",
    labelUnsavedEmpty: "You removed every annotation, but the label file still has them.\n\nOK: discard the removal; the label file keeps the annotations.\nCancel: stay on this image."
  });
  Object.assign(text.ja, {
    labeling: "画像にラベル付け", labelUseDataset: "このフォルダーをデータセットに使用", labelSave: "ラベルを保存",
    labelExplorer: "画像エクスプローラー", labelExplorerHelp: "フォルダーを選択し、画像を開いてください。JSON は画像と同じ場所に保存されます。",
    labelUp: "親フォルダー", labelSearch: "ファイルを絞り込み", labelSelect: "選択", labelBox: "矩形",
    labelPoint: "点", labelLine: "直線", labelPolygon: "多角形", labelLinestrip: "折れ線",
    labelCircle: "円", labelPan: "移動", labelUndo: "元に戻す", labelRedo: "やり直し", labelFit: "全体表示",
    labelInstructions: "ドラッグで矩形や直線を描き、クリックで点を置きます。多角形・折れ線は頂点をクリックし Enter で確定します。図形やハンドルをドラッグして編集できます。ホイールで拡大縮小、中ボタンのドラッグで移動します。描画ツールでも、ドラッグせずにクリックするとその位置の図形を選択できます。同じサイズの画像へ移っても拡大表示を保ちます。「全体表示」で元に戻ります。",
    labelObjects: "ラベル一覧", labelClass: "ラベル名", labelGroup: "グループ ID（任意）",
    labelGroupHelp: "複数キーポイントが同一物体の場合、各点に同じグループ ID を設定します。2 本の線はそれぞれ独立した直線として描きます。",
    labelOverlapMark: "1 つの対象に 2 つの矩形", labelOverlapCount: "枚で 1 つの対象に 2 つの矩形",
    labelOverlapRow: "ラベル {other} と同じ対象を囲んでいます。どちらかを削除するか、ラベル名を変更してください。",
    labelFilterOverlap: "1 つの対象に 2 つの矩形",
    autoOverlapSkipped: "{count} 件はチェックを外しました：その対象にはすでに矩形があります。",
    labelChangeClass: "ラベル {object} のラベル名を変更", labelNewClass: "新しいラベル…",
    labelNewClassPrompt: "新しいラベル名：", labelBadClass: "ラベル名は空にできず、カンマも使えません。",
    labelMenuTitle: "ラベルを変更", labelMenuTitleMany: "{count} 件のラベルを変更",
    labelSelectHelp: "図形や候補を右クリックするとラベル名を変更できます。複数のラベルを選ぶには、「選択」ツールで囲むようにドラッグします。何もない場所から始めるか、Shift を押しながらどこからでも始められます。Ctrl+クリックで 1 つずつ追加・解除できます。",
    labelSelected: "{count} 件を選択中", labelChangeAll: "ラベルを変更…", labelChangeSuggested: "{count} 件すべてを変更…", labelDeleteAll: "選択した図形を削除",
    labelApply: "選択した図形に適用", labelDeleteObject: "ラベル {object} を削除", labelUnsaved: "未保存の変更を破棄しますか？",
    labelEmpty: "ラベルなし画像として保存しますか？", labelNeedImage: "先に画像を開いてください。",
    labelNeedClass: "先にラベル名を入力してください。", labelNeedSelection: "先に図形を選択してください。",
    labelDraft: "保存前に図形を確定またはキャンセルしてください。", labelSaved: "保存済み",
    labelChanged: "未保存の変更", labelUnlabeled: "未保存", labelCountText: "画像",
    labelSelectFolder: "先に画像フォルダーを選択してください。", labelVertexCount: "頂点の数が足りません。",
    labelUnsupported: "検出用の出力は矩形、姿勢用の出力は点・直線・折れ線に対応しています。",
    labelFolderAria: "画像フォルダー", labelCanvasAria: "画像ラベル付けキャンバス", labelZoomInAria: "拡大", labelZoomOutAria: "縮小",
    labelAutoSave: "自動保存", labelAutoSaved: "自動保存済み", labelSaving: "保存中…",
    labelAutoSaveHelp: "変更のたびに少し待ってから、また別の画像へ移る前に、ラベルを自動で保存します。ラベルが 1 つもない画像は自動保存しません。ラベルなし画像として確定するには「ラベルを保存」を使用してください。",
    labelAutoSaveFailed: "自動保存に失敗しました: {error}",
    labelChangedOnDisk: "この画像を開いた後にラベルファイルが変更されました。一覧で画像をクリックすると読み込み直します。",
    labelSkipped: "開けないためスキップしました：{names}\n{error}",
    labelEmptied: "すべてのラベルを削除しましたが、ラベルファイルにはまだ残っています。\n\nOK：対象物のない画像として保存します。\nキャンセル：この画像に戻ります。「元に戻す」で削除したラベルを戻せます。",
    labelUnsavedEmpty: "すべてのラベルを削除しましたが、ラベルファイルにはまだ残っています。\n\nOK：削除を取り消し、ラベルファイルはそのまま残します。\nキャンセル：この画像に戻ります。"
  });
  Object.assign(text.en, {
    samPoint: "SAM point", autoLabel: "Model-assisted labeling", autoMode: "Method",
    autoDetect: "YOLO detection", autoPose: "YOLO pose", autoSamBox: "SAM → detection box",
    autoSamPolygon: "SAM → polygon", autoModel: "Trusted local checkpoint (.pt)",
    autoSamRefine: "SAM → refine rough box", samRefine: "SAM box",
    samRefineHelp: "Drag a rough box around one object. SAM adds a tighter box when you release.",
    samRefining: "Refining box…", samRefineNeeded: "Draw a rough box around an object first.",
    samRefineAdded: "Box added. Edit it with Select or remove it with Undo.",
    samRefineEmpty: "SAM found no usable box. Draw a new box around the object.",
    samRefineRun: "Refine box",
    labelDrawingTools: "Drawing tools", labelAssistTools: "Model-assisted tools",
    labelViewTools: "Canvas controls", labelImageNavigation: "Image navigation",
    autoAllTitle: "Label all images", autoAllUnlabeled: "Only images without labels",
    autoAllEvery: "All images, keeping their labels",
    autoAllHelp: "Runs the model on every image in this folder and its subfolders and saves its labels without asking. Images where it finds nothing stay unlabeled. ◐ in the explorer marks labels a model saved; saving the image marks them checked.",
    autoAllStart: "Label all images", autoAllStop: "Stop",
    autoAllScope: "{total} images in {folder} and its subfolders · {labeled} already labeled",
    autoAllMode: "Choose YOLO detection, YOLO pose or YOLOE text prompt to label all images.",
    autoAllDirty: "Save or discard the changes to this image first.", autoAllNothing: "Every image already has labels.",
    autoAllConfirmNew: "Run {model} on the {count} images without labels in {folder} and save the labels it finds?\n\nImages where it finds nothing stay unlabeled. Check the results (◐ in the explorer) before training.",
    autoAllConfirmAll: "Run {model} on all {count} images in {folder} and save the labels it finds?\n\nExisting labels are kept; a label in the same place is not added twice. Check the results (◐ in the explorer) before training.",
    autoAllStarting: "Starting…", autoAllWorking: "{processed} / {total} images · labels saved to {saved}",
    autoAllDone: "Done. Labels saved to {saved} images.", autoAllStopped: "Stopped. Labels saved to {saved} images.",
    autoAllEmpty: "{count} images: nothing found, left unlabeled.", autoAllLabeled: "{count} images already had labels.",
    autoAllFailed: "{count} images could not be labeled:",
    labelFilterAll: "All images", labelFilterUnlabeled: "Without labels", labelFilterUnchecked: "Model labels to check",
    labelToCheck: "to check", labelUncheckedMark: "Model labels not checked yet",
    autoPredict: "Suggest labels", autoAccept: "Accept suggestions", autoDiscard: "Discard suggestions",
    autoRunning: "Generating suggestions…", autoReview: "Review or discard the current suggestions first.",
    autoPointNeeded: "Add a SAM point on the image first.", autoNone: "No suggestions found.",
    samPointHelp: "Left-click to add a positive point (+). Ctrl+left-click to add a negative point (−).",
    clearSamPoints: "Clear SAM points",
    autoCount: "suggestions to review (uncheck to discard)", autoAccepted: "Suggestions added; edit and save them.", autoSelectOne: "Select at least one suggestion or discard them all.",
    autoDiscarded: "Suggestions discarded.", autoTimeout: "Prediction is taking too long. Check the job log in the project."
  });
  Object.assign(text.en, {
    referenceBox: "Example box", autoWorld: "YOLO-World → text prompt", autoVisual: "Visual prompt (YOLOE / SAM)",
    autoYOLOEText: "YOLOE → text prompt",
    yoloeHelp: "Use an original YOLOE checkpoint that supports text and visual prompts.",
    yoloeTextHelp: "Describe one target in English. First use downloads a MobileCLIP text encoder into this workspace's .aikensa\\models folder. Internet access is required until it is cached.",
    textPromptNeeded: "Enter an object description for the text prompt.",
    samModel: "SAM model", yoloeModel: "YOLOE model", localCheckpoint: "Local checkpoint…",
    modelDownloading: "Downloading {model}…", modelReady: "{model} is ready",
    worldPrompt: "Object description (English)", visualHelp: "Draw an example box. YOLOE searches for similar objects; SAM segments only the boxed object. Combine them to refine YOLOE results with SAM. YOLO-World supports text only.",
    visualBackend: "Visual prompting method", visualYOLOE: "YOLOE: find similar objects", visualSAM: "SAM: segment the boxed object", visualCombined: "YOLOE search + SAM refinement",
    visualOutput: "SAM result", visualOutputBox: "Detection box from mask", visualOutputPolygon: "Polygon",
    lowVram: "Warning: only {free} MiB GPU memory is free. This model may run out of memory. Close other GPU applications, use a smaller model or CPU. This is a rough warning, not a guarantee. Continue?",
    autoGpuOom: "GPU out of memory. Close other GPU applications, use a smaller model or select CPU.",
    visualNeeded: "Choose Example box and drag around an object first.",
    referenceReady: "Example box ready", referenceMissing: "Draw an example box on the image", clearReference: "Clear example",
    autoHelp: "Select a method and model. Built-in SAM and YOLOE models download on selection and are saved for later sessions.",
    autoWarning: "SAM polygons cannot be exported to YOLO. YOLOE text and YOLO-World download text encoders on first use; large models may exceed VRAM."
  });
  Object.assign(text.ja, {
    samPoint: "SAM 点", autoLabel: "モデルによるラベル補助", autoMode: "方法",
    autoDetect: "YOLO 物体検出", autoPose: "YOLO 姿勢", autoSamBox: "SAM → 検出矩形",
    autoSamPolygon: "SAM → 多角形", autoModel: "信頼できるローカル重み (.pt)",
    autoSamRefine: "SAM → 矩形を調整", samRefine: "SAM 矩形",
    samRefineHelp: "対象を大まかな矩形で囲んでください。離すと SAM が対象に沿った矩形を追加します。",
    samRefining: "矩形を調整中…", samRefineNeeded: "先に対象を大まかな矩形で囲んでください。",
    samRefineAdded: "矩形を追加しました。「選択」で編集、「元に戻す」で取り消せます。",
    samRefineEmpty: "矩形を生成できませんでした。対象を囲み直してください。",
    samRefineRun: "矩形を調整",
    labelDrawingTools: "描画ツール", labelAssistTools: "モデル補助ツール",
    labelViewTools: "キャンバス操作", labelImageNavigation: "画像の切り替え",
    autoAllTitle: "すべての画像にラベル付け", autoAllUnlabeled: "ラベルのない画像のみ",
    autoAllEvery: "すべての画像（既存のラベルは残す）",
    autoAllHelp: "このフォルダーとサブフォルダーのすべての画像でモデルを実行し、確認なしでラベルを保存します。何も見つからなかった画像はラベルなしのままです。エクスプローラーの ◐ はモデルが保存したラベルです。画像を保存すると確認済みになります。",
    autoAllStart: "すべての画像にラベル付け", autoAllStop: "停止",
    autoAllScope: "{folder} とサブフォルダーの画像 {total} 枚 · ラベル付き {labeled} 枚",
    autoAllMode: "すべての画像にラベルを付けるには、YOLO 物体検出・YOLO 姿勢推定・YOLOE テキストプロンプトのいずれかを選んでください。",
    autoAllDirty: "先にこの画像の変更を保存するか破棄してください。", autoAllNothing: "すべての画像にすでにラベルがあります。",
    autoAllConfirmNew: "{folder} のラベルのない画像 {count} 枚で {model} を実行し、見つかったラベルを保存しますか？\n\n何も見つからなかった画像はラベルなしのままです。学習の前に結果（エクスプローラーの ◐）を確認してください。",
    autoAllConfirmAll: "{folder} のすべての画像 {count} 枚で {model} を実行し、見つかったラベルを保存しますか？\n\n既存のラベルは残します。同じ位置のラベルは二重に追加しません。学習の前に結果（エクスプローラーの ◐）を確認してください。",
    autoAllStarting: "開始しています…", autoAllWorking: "{processed} / {total} 枚 · {saved} 枚にラベルを保存",
    autoAllDone: "完了しました。{saved} 枚にラベルを保存しました。", autoAllStopped: "停止しました。{saved} 枚にラベルを保存しました。",
    autoAllEmpty: "{count} 枚は何も見つからず、ラベルなしのままです。", autoAllLabeled: "{count} 枚にはすでにラベルがありました。",
    autoAllFailed: "{count} 枚はラベルを付けられませんでした：",
    labelFilterAll: "すべての画像", labelFilterUnlabeled: "ラベルなし", labelFilterUnchecked: "確認待ちのモデルのラベル",
    labelToCheck: "枚が確認待ち", labelUncheckedMark: "モデルのラベル（未確認）",
    autoPredict: "ラベル候補を生成", autoAccept: "候補を採用", autoDiscard: "候補を破棄",
    autoRunning: "候補を生成中…", autoReview: "先に現在の候補を採用または破棄してください。",
    autoPointNeeded: "画像上に SAM 点を追加してください。", autoNone: "候補はありません。",
    samPointHelp: "左クリックで含める点（+）、Ctrl を押しながら左クリックで除外する点（−）を追加します。",
    clearSamPoints: "SAM 点をクリア",
    autoCount: "件の確認待ち候補（チェックを外して除外）", autoAccepted: "候補を追加しました。編集して保存してください。", autoSelectOne: "候補を 1 件以上選択するか、すべて破棄してください。",
    autoDiscarded: "候補を破棄しました。", autoTimeout: "予測に時間がかかりすぎています。プロジェクト内のログを確認してください。"
  });
  Object.assign(text.ja, {
    referenceBox: "見本の矩形", autoWorld: "YOLO-World → テキストプロンプト", autoVisual: "画像プロンプト（YOLOE / SAM）",
    autoYOLOEText: "YOLOE → テキストプロンプト",
    yoloeHelp: "テキストと画像のプロンプトに対応する元の YOLOE 重みを使用してください。",
    yoloeTextHelp: "対象を 1 種類、英語で説明してください。初回は MobileCLIP を作業領域の .aikensa\\models にダウンロードします。キャッシュされるまではインターネット接続が必要です。",
    textPromptNeeded: "テキストプロンプト用に対象の説明を入力してください。",
    samModel: "SAM モデル", yoloeModel: "YOLOE モデル", localCheckpoint: "ローカルの重み…",
    modelDownloading: "{model} をダウンロード中…", modelReady: "{model} は使用できます",
    worldPrompt: "対象の説明（英語）", visualHelp: "見本の矩形を描きます。YOLOE は類似物体を検索し、SAM は囲んだ物体のみを抽出します。組み合わせると YOLOE の結果を SAM で調整できます。YOLO-World はテキスト専用です。",
    visualBackend: "画像プロンプトの方法", visualYOLOE: "YOLOE：類似物体を検索", visualSAM: "SAM：囲んだ物体を抽出", visualCombined: "YOLOE 検索 + SAM による調整",
    visualOutput: "SAM の出力", visualOutputBox: "マスクから検出矩形を生成", visualOutputPolygon: "多角形",
    lowVram: "警告：空き GPU メモリは {free} MiB です。メモリ不足の可能性があります。他の GPU アプリを閉じるか、小さいモデルまたは CPU を使用してください。この警告は目安であり動作を保証しません。続行しますか？",
    autoGpuOom: "GPU メモリが不足しました。他の GPU アプリを閉じるか、小さいモデルまたは CPU を使用してください。",
    visualNeeded: "「見本の矩形」を選び、対象を囲んでください。",
    referenceReady: "見本の矩形を設定済み", referenceMissing: "画像上で見本の矩形を描いてください", clearReference: "見本をクリア",
    autoHelp: "方法とモデルを選択してください。組み込みの SAM と YOLOE の重みは選択時にダウンロードされ、次回以降も使えます。",
    autoWarning: "SAM 多角形の YOLO 出力は未対応です。YOLOE テキストと YOLO-World は初回にテキストエンコーダーをダウンロードします。大きいモデルでは VRAM が不足する場合があります。"
  });
  text.en.limitations = "SAHI inference is available for detection-to-classification crop generation.";
  text.ja.limitations = "SAHI 推論は検出から分類への切り出しで使用できます。";
  Object.assign(text.en, {
    labelSaveNext: "Save & next", labelFolderOptions: "Folder options", labelAssistTab: "Assist",
    labelModelSetup: "Model setup", labelShortcuts: "Help & shortcuts",
    labelShortcutHelp: "Ctrl+S: save · Ctrl+Enter: save & next · A/D: previous/next · 1–9: change the selected annotations to that label · Right-click: label menu · Drag or Shift+drag: select several · Ctrl+A: select all · Delete: delete selected · V: select · B: box · R: SAM box · P: point · L: line · E: example box · F: fit · G: suggest · Enter: accept the checked suggestions. Tool shortcuts do not run while typing.",
    labelLastSaved: "Saved. This is the last image in this folder.",
    labelLastListed: "Saved. No more images after this one match the filter.", labelSavedFiles: "with saved labels",
    labelCropExport: "Export crops", cropExportFolder: "Export folder", cropExportLocation: "Export location",
    cropExportHelp: "Each export creates a new subfolder with PNG crops grouped by label.",
    cropExportSize: "Crop size", cropExportFit: "Fit to region", cropExportFixed: "Fixed size",
    cropExportWidth: "Width (px)", cropExportHeight: "Height (px)",
    cropExportFixedHelp: "Crops are centered on each region. Black padding fills areas outside the image.",
    cropExportOutputSize: "{width} × {height} px per crop",
    cropExportCurrent: "Export current image", cropExportBatch: "Run batch inference and export",
    cropExportAnnotations: "Current annotations ({count})",
    cropExportSuggestions: "Checked suggestions ({count})",
    cropExportNoRegions: "Draw an annotation or use Suggest labels to get regions to crop.",
    cropExportBatchScope: "All {count} images in the open explorer folder · {method}",
    cropExportBatchMode: "Select a detection or text-prompt method in Assist to run a batch.",
    cropExportStarting: "Starting export…", cropExportWorking: "Processed {processed} / {total} images · {crops} crops",
    cropExportDone: "Exported {crops} crops.", cropExportDoneOne: "Exported 1 crop.", cropExportEmpty: "No crop regions found.",
    cropExportSkipped: "{skipped} images skipped.", cropExportClose: "Close"
  });
  Object.assign(text.ja, {
    labelSaveNext: "保存して次へ", labelFolderOptions: "フォルダー設定", labelAssistTab: "ラベル補助",
    labelModelSetup: "モデル設定", labelShortcuts: "ヘルプ・ショートカット",
    labelShortcutHelp: "Ctrl+S：保存 · Ctrl+Enter：保存して次へ · A/D：前へ/次へ · 1～9：選択した図形をその番号のラベルに変更 · 右クリック：ラベルのメニュー · ドラッグまたは Shift+ドラッグ：複数選択 · Ctrl+A：すべて選択 · Delete：選択した図形を削除 · V：選択 · B：矩形 · R：SAM 矩形 · P：点 · L：直線 · E：見本の矩形 · F：全体表示 · G：候補生成 · Enter：チェック済みの候補を採用。文字入力中はツールのキー操作を無効にします。",
    labelLastSaved: "保存しました。このフォルダーの最後の画像です。",
    labelLastListed: "保存しました。絞り込みに合う画像は、この後にはありません。", labelSavedFiles: "枚に保存済みラベル",
    labelCropExport: "切り出し出力", cropExportFolder: "出力先フォルダー", cropExportLocation: "出力先",
    cropExportHelp: "出力ごとに新しいサブフォルダーを作成し、ラベル別に PNG を保存します。",
    cropExportSize: "切り出しサイズ", cropExportFit: "領域に合わせる", cropExportFixed: "固定サイズ",
    cropExportWidth: "幅 (px)", cropExportHeight: "高さ (px)",
    cropExportFixedHelp: "各領域の中心から切り出します。画像の外側は黒で埋めます。",
    cropExportOutputSize: "切り出し画像のサイズは {width} × {height} px です。",
    cropExportCurrent: "表示中の画像から出力", cropExportBatch: "一括推論して出力",
    cropExportAnnotations: "現在のアノテーションの {count} 領域。",
    cropExportSuggestions: "チェック済みの候補の {count} 領域。",
    cropExportNoRegions: "アノテーションを描くか、ラベル候補を生成してください。",
    cropExportBatchScope: "エクスプローラーで開いているフォルダーの {count} 枚 · {method}",
    cropExportBatchMode: "一括推論するには、ラベル補助で物体検出かテキストプロンプトを選択してください。",
    cropExportStarting: "出力を開始しています…", cropExportWorking: "{processed} / {total} 枚を処理済み · 切り出し {crops} 件",
    cropExportDone: "{crops} 件の切り出し画像を出力しました。", cropExportDoneOne: "1 件の切り出し画像を出力しました。",
    cropExportEmpty: "切り出し対象の領域がありません。",
    cropExportSkipped: "{skipped} 枚をスキップしました。", cropExportClose: "閉じる"
  });
  translate();

  const state = {
    folder: "", parent: null, entries: [], path: "", image: null, width: 0, height: 0,
    shapes: [], revision: null, saved: "[]", tool: "select", draft: [],
    selection: new Set(),
    get selected() { return this.selection.size ? [...this.selection].pop() : -1; },
    set selected(index) { this.selection = new Set(index < 0 ? [] : [index]); },
    undo: [], redo: [], gesture: null, scale: 1, x: 0, y: 0, loading: false, saving: false,
    needsFit: false, fitted: false, revealed: "",
    suggestions: [], excludedSuggestions: new Set(), samPoints: [], referenceBox: null,
    roughBox: null, refining: false, recentLabels: new Set(), folderLabels: [],
    // autoCreated: the label file did not exist until auto-save wrote it on this visit to the image.
    lastSaveAuto: false, autoSaveError: "", autoSaveFailed: null, saveFailed: false, autoCreated: false
  };
  const canvas = $("labelCanvas"), context = canvas.getContext("2d");
  const thumbnails = new Map();
  const thumbnailObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      thumbnailObserver.unobserve(entry.target);
      loadThumbnail(entry.target);
    }
  }, {root: $("labelFiles"), rootMargin: "100px"});
  function loadThumbnail(image) {
    const path = image.dataset.path;
    if (!thumbnails.has(path)) thumbnails.set(path, api("/labels/thumbnail", {path}));
    thumbnails.get(path).then(result => { image.src = result.image; }).catch(error => {
      thumbnails.delete(path);
      image.replaceWith(Object.assign(document.createElement("span"), {className: "label-thumb-error", textContent: "!", title: error.message}));
    });
  }
  const clone = value => JSON.parse(JSON.stringify(value));
  const dirty = () => JSON.stringify(state.shapes) !== state.saved || state.draft.length > 0 || state.suggestions.length > 0;
  const locked = () => state.loading || state.saving;  // An auto-save is not included: the editor stays usable.
  // Every annotation was removed, but the label file still has them.
  const emptied = () => !state.shapes.length && state.saved !== "[]" && !state.draft.length && !state.suggestions.length;
  const canLeave = () => !locked() && (!dirty() || confirm(t(emptied() ? "labelUnsavedEmpty" : "labelUnsaved")));
  // Auto-save never saves an empty annotation (that needs the explicit negative-image confirmation),
  // pending model suggestions, or an unfinished shape. A failure is not retried until the content changes.
  // When everything is removed from a file that auto-save created itself, it removes that file again.
  const autoSaveSetting = "aikensa-label-autosave";
  $("labelAutoSave").checked = localStorage.getItem(autoSaveSetting) !== "off";
  const autoSaveReady = () => {
    if (!$("labelAutoSave").checked || !state.path || state.loading || state.saving || state.gesture) return false;
    if (state.draft.length || state.suggestions.length || (!state.shapes.length && !state.autoCreated)) return false;
    const current = JSON.stringify(state.shapes);
    return current !== state.saved && current !== state.autoSaveFailed;
  };
  const autoSave = labelAutoSaver.create({
    ready: autoSaveReady,
    save: () => writeLabels(state.shapes.length ? clone(state.shapes) : null, true),
    onChange: () => status(),
    onError(error) {
      state.autoSaveError = error.message;
      toast(t("labelAutoSaveFailed").replace("{error}", () => error.message));
    }
  });
  // Saves everything auto-save may save, including what is changed while a save is running.
  async function flushAutoSave() { while (await autoSave.flush()); }
  // Before another image or folder is opened. False: stay here.
  async function mayLeave() {
    await flushAutoSave();
    if (state.gesture) return false;  // A shape was started while the labels were being saved: finish it first.
    if (locked() || !emptied()) return canLeave();
    return confirm(t("labelEmptied")) && writeLabels([], false);
  }
  const imageEntries = () => state.entries.filter(item => !item.directory);
  const checkedSuggestions = () => state.suggestions.filter((_, index) => !state.excludedSuggestions.has(index));
  const cropShapes = () => (state.suggestions.length ? checkedSuggestions() : state.shapes)
    .filter(shape => ["rectangle", "polygon", "circle"].includes(shape.shape_type));
  const batchCropModes = new Set(["detect", "world", "yoloe-text"]);
  const cropExport = {busy: false, result: null, error: ""};
  // The label for new shapes: the last one used in this task, otherwise the first one of the folder.
  $("labelClass").value = "";
  const labelSetting = (path = project) => `aikensa-label:${path}`;
  function offerLabel(label) { if (label && !$("labelClass").value.trim()) $("labelClass").value = label; }
  function useLabel(label) { $("labelClass").value = label; localStorage.setItem(labelSetting(), label); }
  // Label all images: one model run over the explorer folder and its subfolders, saved without review.
  const applyAllModes = new Set(["detect", "pose", "world", "yoloe-text"]);
  const applyAll = {job: null, id: "", project: "", count: null, countFolder: "", request: 0};
  const applyAllRunning = () => !!applyAll.job && ["starting", "running"].includes(applyAll.job.status);
  const fill = (key, values) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), t(key));
  const baseName = path => String(path || "").split(/[\\/]/).filter(Boolean).pop() || "";
  const pointDistance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const samPointMode = mode => ["sam-box", "sam-polygon"].includes(mode);
  const boxTools = new Set(["rectangle", "reference", "sam-refine"]);

  function showInspector(assist) {
    $("autoAssist").classList.toggle("hidden", !assist);
    if (assist && state.folder && applyAll.countFolder !== state.folder) refreshImageCount();
    $("labelObjectsPane").classList.toggle("hidden", assist);
    for (const [id, active] of [["labelAssistTab", assist], ["labelObjectsTab", !assist]]) {
      $(id).classList.toggle("active", active);
      $(id).setAttribute("aria-pressed", String(active));
    }
  }

  function showExplorer(show) {
    $("labeling").classList.toggle("explorer-collapsed", !show);
    $("labelToggleExplorer").setAttribute("aria-expanded", String(show));
    if (show) { state.revealed = ""; revealOpenImage(); }
  }

  $("labelAssistTab").onclick = () => showInspector(true);
  $("labelObjectsTab").onclick = () => showInspector(false);
  $("labelToggleExplorer").onclick = () => showExplorer($("labeling").classList.contains("explorer-collapsed"));
  const compactEditor = window.matchMedia("(max-width:900px)");
  showExplorer(!compactEditor.matches);
  compactEditor.addEventListener("change", event => {
    showExplorer(!event.matches);
    state.needsFit = true;
    resize();
  });

  function setTool(tool) {
    if (state.loading || state.saving || state.gesture) return false;
    if (state.draft.length && !confirm(t("labelUnsaved"))) return false;
    state.draft = [];
    state.tool = tool;
    canvas.classList.toggle("select-tool", tool === "select");
    canvas.classList.toggle("pan-tool", tool === "pan");
    document.querySelectorAll("#labelTools [data-tool]").forEach(button => {
      const active = button.dataset.tool === tool;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    draw();
    status();
    return true;
  }

  function status() {
    $("referenceState").textContent = t(state.referenceBox ? "referenceReady" : "referenceMissing");
    $("labelImageInfo").textContent = state.path ?
      `${state.path.split(/[\\\/]/).pop()} · ${state.width} × ${state.height} · ${Math.round(state.scale * 100)}%` : t("labelNeedImage");
    $("labelImageInfo").title = state.path;
    const failed = !!state.autoSaveError && JSON.stringify(state.shapes) === state.autoSaveFailed;
    $("labelState").textContent = !state.path ? "" : state.saving || autoSave.running ? t("labelSaving")
      : failed ? t("labelAutoSaveFailed").replace("{error}", state.autoSaveError)
      : dirty() ? t("labelChanged") : state.revision ? t(state.lastSaveAuto ? "labelAutoSaved" : "labelSaved") : t("labelUnlabeled");
    $("labelState").classList.toggle("label-dirty", dirty() || failed);
    const entries = imageEntries(), current = entries.findIndex(item => item.path === state.path);
    $("labelProgress").textContent = current >= 0 ? `${current + 1} / ${entries.length}` : "";
    const busy = state.loading || state.saving;
    const refine = $("autoMode").value === "sam-refine";
    $("samRefineStatus").classList.toggle("hidden", !state.refining);
    $("autoActions").classList.toggle("hidden", refine && (!state.roughBox || busy));
    $("labelUndo").disabled = busy || !(state.undo.length || state.draft.length);
    $("labelRedo").disabled = busy || !state.redo.length;
    $("clearSamPoints").disabled = busy || !state.samPoints.length;
    $("labelSave").disabled = $("labelSaveNext").disabled = busy || !state.path;
    $("labelPrevious").disabled = busy || !neighbours(-1).length;
    $("labelNext").disabled = busy || !neighbours(1).length;
    $("autoAccept").disabled = $("autoDiscard").disabled = busy || !state.suggestions.length;
    // One model at a time on the GPU: single suggestions wait for a running Label all images.
    $("autoPredict").disabled = busy || applyAllRunning();
    renderApplyAll();
    $("openCropExport").disabled = !cropExport.busy && (busy || !entries.length);
    $("labelApply").disabled = busy || state.selected < 0;
    $("labelShapes").inert = busy;
    autoSave.schedule(JSON.stringify(state.shapes));
  }

  // The explorer's name and status filter. Previous, Next and Save & next follow it too.
  const filtered = () => !!$("labelSearch").value || $("labelFilter").value !== "all";
  function listFilter() {
    const name = $("labelSearch").value.toLocaleLowerCase(), show = $("labelFilter").value;
    return item => (!name || item.name.toLocaleLowerCase().includes(name)) && (item.directory || show === "all" ||
      (show === "unlabeled" ? !item.labeled : show === "overlap" ? item.overlap : item.unchecked));
  }
  // The listed images after (1) or before (-1) the open one, nearest first. Its place in the whole folder counts,
  // because saving an image can take it out of the list.
  function neighbours(direction) {
    const entries = imageEntries(), at = entries.findIndex(item => item.path === state.path);
    if (at < 0) return [];
    return (direction > 0 ? entries.slice(at + 1) : entries.slice(0, at).reverse()).filter(listFilter());
  }

  // Rows are kept while their folder is open: the list then neither scrolls nor blinks when a status changes.
  const fileRows = new Map();
  function forgetFileRows() { thumbnailObserver.disconnect(); fileRows.clear(); }
  function fileRow(entry) {
    if (fileRows.has(entry.path)) return fileRows.get(entry.path);
    const button = document.createElement("button");
    if (!entry.directory) {
      const image = document.createElement("img");
      image.className = "label-thumb"; image.alt = ""; image.dataset.path = entry.path;
      button.append(image); thumbnailObserver.observe(image);
    }
    button.append(document.createElement("span"));
    button.onclick = () => perform(() => entry.directory ? openFolder(entry.path) : openImage(entry.path));
    fileRows.set(entry.path, button);
    return button;
  }
  function renderFiles() {
    const list = $("labelFiles"), listed = state.entries.filter(listFilter()), rows = listed.map(fileRow);
    if (rows.length !== list.children.length || rows.some((row, index) => row !== list.children[index])) {
      const top = list.scrollTop;
      list.replaceChildren(...rows);
      list.scrollTop = top;
    }
    listed.forEach((entry, index) => {
      const button = rows[index], name = button.lastElementChild;
      const label = `${entry.directory ? "▸" : entry.unchecked ? "◐" : entry.labeled ? "●" : "○"}  ${entry.name}${entry.overlap ? "  ⚠" : ""}`;
      if (name.textContent !== label) name.textContent = label;
      button.title = [entry.unchecked ? t("labelUncheckedMark") : "", entry.overlap ? t("labelOverlapMark") : ""].filter(Boolean).join(" · ");
      button.classList.toggle("selected", entry.path === state.path);
    });
    const entries = imageEntries();
    const unchecked = entries.filter(item => item.unchecked).length, overlaps = entries.filter(item => item.overlap).length;
    $("labelCount").textContent = `${entries.filter(item => item.labeled).length} / ${entries.length} ${t("labelSavedFiles")}` +
      (unchecked ? ` · ${unchecked} ${t("labelToCheck")}` : "") +
      (overlaps ? ` · ${overlaps} ${t("labelOverlapCount")}` : "");
    revealOpenImage();
  }
  // Scrolls to the open image once after it was opened; after that the list stays where the user scrolled it.
  function revealOpenImage() {
    const list = $("labelFiles"), selected = list.querySelector(".selected"), bounds = list.getBoundingClientRect();
    if (!selected || state.revealed === state.path || !bounds.height) return;  // Without a height the list is hidden.
    state.revealed = state.path;
    const item = selected.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
  }
  function filterFiles() { state.revealed = ""; renderFiles(); status(); }

  function renderShapes() {
    const list = $("labelShapes"), twins = new Map();
    for (const [a, b] of overlappingPairs(state.shapes)) {
      if (!twins.has(a)) twins.set(a, b + 1);
      if (!twins.has(b)) twins.set(b, a + 1);
    }
    list.replaceChildren();
    for (const shape of state.shapes) state.recentLabels.add(shape.label);
    const labels = labelChoices();
    state.shapes.forEach((shape, i) => {
      const row = document.createElement("li"), selection = document.createElement("button");
      row.className = "label-shape-row";
      row.classList.toggle("selected", state.selection.has(i));
      row.style.setProperty("--label-color", labelSelection.colorOf(shape.label, labels));
      selection.type = "button";
      selection.className = "label-shape-select";
      selection.setAttribute("aria-pressed", String(state.selection.has(i)));
      // Most annotations are rectangles: only the others are named, so the label has more room.
      const group = shape.group_id == null ? "" : ` · #${shape.group_id}`;
      selection.textContent = `${i + 1}.${shape.shape_type === "rectangle" ? "" : ` ${shapeName(shape)}`}${group}`;
      selection.setAttribute("aria-label", `${i + 1}. ${shapeName(shape)}${group}`);
      if (twins.has(i)) {
        row.classList.add("overlap");
        selection.textContent += "  ⚠";
        selection.title = t("labelOverlapRow").replace("{other}", twins.get(i));
      }
      selection.onclick = event => {
        if (event.ctrlKey || event.shiftKey) toggleShape(i); else selectShape(i);
        draw();
        list.children[i].firstElementChild.focus({preventScroll: true});
      };

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "label-shape-delete";
      remove.title = t("labelDeleteObject").replace("{object}", () => `${i + 1}. ${shape.label}`);
      remove.setAttribute("aria-label", remove.title);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("aria-hidden", "true");
      const icon = document.createElementNS(svg.namespaceURI, "use");
      icon.setAttribute("href", "#label-icon-delete");
      svg.append(icon);
      remove.append(svg);
      remove.onclick = () => {
        if (!deleteShape(i)) return;
        const next = list.children[Math.min(i, list.children.length - 1)]?.firstElementChild;
        (next || $("labelObjectsTab")).focus({preventScroll: true});
      };
      // The label is changed in place: choose another label used in this folder, or a new one.
      const picker = document.createElement("select");
      picker.className = "label-shape-class";
      picker.title = t("labelChangeClass").replace("{object}", () => `${i + 1}. ${shape.label}`);
      picker.setAttribute("aria-label", picker.title);
      fillLabelPicker(picker, labels);
      picker.value = shape.label;
      picker.onchange = () => {
        const label = pickedLabel(picker, shape.label);
        if (label) relabel([i], label); else picker.value = shape.label;
      };
      row.append(selection, picker, remove);
      list.append(row);
    });
    renderSelection(labels);
    while (state.recentLabels.size > 20) state.recentLabels.delete(state.recentLabels.values().next().value);
    $("labelRecentClasses").replaceChildren(...[...state.recentLabels].map(label => {
      const option = document.createElement("option"); option.value = label; return option;
    }));
    status();
  }

  // The same words as on the drawing tools.
  function shapeName(shape) {
    const key = {rectangle: "labelBox", point: "labelPoint", line: "labelLine", polygon: "labelPolygon",
      linestrip: "labelLinestrip", circle: "labelCircle"}[shape.shape_type];
    return key ? t(key) : shape.shape_type;
  }

  function fillLabelPicker(picker, labels) {
    labels.forEach((label, at) => {
      const option = document.createElement("option");
      option.value = label;
      option.textContent = at < 9 ? `${at + 1}  ${label}` : label;
      picker.append(option);
    });
    const other = document.createElement("option");
    other.value = "\u0000new"; other.textContent = t("labelNewClass");
    picker.append(other);
  }

  // The label chosen in a picker, asking for a name when it is a new one; "" when that is cancelled or invalid.
  function pickedLabel(picker, suggestion) {
    return picker.value === "\u0000new" ? newLabelName(suggestion) : picker.value;
  }
  function newLabelName(suggestion) {
    const label = (prompt(t("labelNewClassPrompt"), suggestion) || "").trim();
    if (label.includes(",")) { toast(t("labelBadClass")); return ""; }
    return label;
  }

  // Right-click menu on the image: every label with its colour and number key, for all selected annotations.
  function closeLabelMenu() {
    const menu = $("labelMenu");
    if (menu.classList.contains("hidden")) return;
    if (menu.contains(document.activeElement)) document.activeElement.blur();
    menu.classList.add("hidden");
  }
  function openLabelMenu(event) {
    event.preventDefault();
    closeLabelMenu();
    if (!state.image || state.loading || state.saving || state.gesture || state.draft.length) return;
    const point = imagePoint(event), pos = screen(event);
    if (pos[0] < state.x || pos[1] < state.y || pos[0] >= state.x + state.width * state.scale ||
        pos[1] >= state.y + state.height * state.scale) return;
    const under = shapes => [...shapes.keys()].filter(index => hitShape(shapes[index], point, 8 / state.scale));
    // Suggestions waiting for review are drawn on top, so they come first; they change before they are added.
    const suggested = under(state.suggestions).filter(index => !state.excludedSuggestions.has(index)).pop();
    if (suggested !== undefined) {
      const suggestions = state.suggestions;
      showLabelMenu(event, [suggestions[suggested]], label => { if (state.suggestions === suggestions) relabelSuggestion(suggested, label); });
      return;
    }
    const hits = under(state.shapes);
    if (!hits.length) return;
    // On a selected annotation the menu is for the whole selection; otherwise for the topmost one there.
    if (!hits.some(index => state.selection.has(index))) selectShape(hits[hits.length - 1]);
    draw();
    const indices = [...state.selection], path = state.path;
    showLabelMenu(event, indices.map(index => state.shapes[index]), label => { if (state.path === path) relabel(indices, label); }, true);
  }
  // everywhere: these are saved annotations, so their label can also be replaced in several images.
  function showLabelMenu(event, shapes, change, everywhere = false) {
    const menu = $("labelMenu"), labels = labelChoices(), used = new Set(shapes.map(shape => shape.label));
    const title = document.createElement("div");
    title.className = "label-menu-title";
    title.textContent = shapes.length > 1 ? t("labelMenuTitleMany").replace("{count}", shapes.length) : t("labelMenuTitle");
    const choose = label => {
      closeLabelMenu();
      if (label) change(label);
    };
    const item = (text, key, color, action) => {
      const button = document.createElement("button"), swatch = document.createElement("i"), name = document.createElement("span"), hint = document.createElement("kbd");
      button.type = "button"; button.setAttribute("role", "menuitem");
      swatch.style.background = color || "transparent";
      name.textContent = text; hint.textContent = key;
      button.append(swatch, name, hint);
      button.onclick = action;
      return button;
    };
    menu.setAttribute("aria-label", title.textContent);
    menu.replaceChildren(title, ...labels.map((label, at) => {
      const button = item(label, at < 9 ? String(at + 1) : "", labelSelection.colorOf(label, labels), () => choose(label));
      button.classList.toggle("current", used.size === 1 && used.has(label));
      return button;
    }), item(t("labelNewClass"), "", "", () => { closeLabelMenu(); choose(newLabelName(shapes[0].label)); }));
    if (everywhere) {
      const all = item(t("labelReplaceOpen"), "", "", () => { closeLabelMenu(); perform(() => replacer.open(shapes[0].label)); });
      all.classList.add("label-menu-more");
      menu.append(all);
    }
    menu.dataset.labels = labels.length;
    menu.classList.remove("hidden");
    // Beside the pointer, but always fully inside the window.
    menu.style.left = `${Math.max(4, Math.min(event.clientX + 2, innerWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(event.clientY + 2, innerHeight - menu.offsetHeight - 4))}px`;
    (menu.querySelector(".current") || menu.querySelector("button")).focus({preventScroll: true});
  }
  function relabelSuggestion(index, label) {
    if (state.loading || state.saving || !state.suggestions[index]) return;
    state.suggestions[index].label = label;
    renderSuggestions(); draw();
  }
  $("labelMenu").onkeydown = event => {
    event.stopPropagation();  // The editor's own shortcuts wait until the menu is closed.
    const items = [...$("labelMenu").querySelectorAll("button")], at = items.indexOf(document.activeElement);
    const step = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (step) items[(at + step + items.length) % items.length].focus();
    else if (/^[1-9]$/.test(event.key) && Number(event.key) <= Number($("labelMenu").dataset.labels)) items[Number(event.key) - 1].click();
    else if (event.key === "Escape" || event.key === "Tab") closeLabelMenu();
    else return;
    event.preventDefault();
  };
  $("labelMenu").oncontextmenu = event => event.preventDefault();
  let menuClosedBy = null;  // The press outside the menu that closed it; it does not also place a point.
  document.addEventListener("pointerdown", event => {
    const menu = $("labelMenu");
    if (menu.classList.contains("hidden") || menu.contains(event.target)) return;
    closeLabelMenu();
    menuClosedBy = event;
  }, true);
  for (const type of ["blur", "resize"]) window.addEventListener(type, closeLabelMenu);

  // Actions for several selected annotations, above the list.
  function renderSelection(labels) {
    const several = state.selection.size > 1, picker = $("labelSelectionClass");
    $("labelSelection").classList.toggle("hidden", !several);
    if (!several) return;
    $("labelSelectionCount").textContent = t("labelSelected").replace("{count}", state.selection.size);
    const prompt = document.createElement("option");
    prompt.value = ""; prompt.textContent = t("labelChangeAll"); prompt.disabled = true;
    picker.replaceChildren(prompt);
    fillLabelPicker(picker, labels);
    const used = new Set([...state.selection].map(index => state.shapes[index].label));
    picker.value = used.size === 1 ? [...used][0] : "";
    picker.setAttribute("aria-label", t("labelChangeAll"));
  }

  function renderSuggestions() {
    const list = $("autoSuggestions"), labels = labelChoices();
    list.replaceChildren();
    if (state.suggestions.length > 1) list.append(suggestionsPicker(labels));
    state.suggestions.forEach((shape, index) => {
      const label = document.createElement("label"), checkbox = document.createElement("input");
      checkbox.type = "checkbox"; checkbox.checked = !state.excludedSuggestions.has(index);
      checkbox.onchange = () => {
        if (checkbox.checked) state.excludedSuggestions.delete(index); else state.excludedSuggestions.add(index);
        if (state.suggestions.length > 1) list.children[0].replaceWith(suggestionsPicker(labelChoices()));
        draw();
      };
      label.append(checkbox, document.createTextNode(`${index + 1}.${shape.shape_type === "rectangle" ? "" : ` ${shapeName(shape)}`}`));
      const row = document.createElement("div"), picker = document.createElement("select");
      row.className = "label-suggestion";
      row.style.setProperty("--label-color", labelSelection.colorOf(shape.label, labels));
      picker.className = "label-shape-class";
      picker.title = t("labelChangeClass").replace("{object}", () => `${index + 1}. ${shape.label}`);
      picker.setAttribute("aria-label", picker.title);
      fillLabelPicker(picker, labels);
      picker.value = shape.label;
      picker.onchange = () => {
        const chosen = pickedLabel(picker, shape.label);
        if (chosen) relabelSuggestion(index, chosen); else picker.value = shape.label;
      };
      row.append(label, picker);
      list.append(row);
    });
    renderShapes();  // Suggested labels are offered and numbered like the others.
  }

  // One label for all checked suggestions, for a model that names the parts wrongly.
  function suggestionsPicker(labels) {
    const picker = document.createElement("select"), prompt = document.createElement("option"), checked = checkedSuggestions();
    prompt.value = ""; prompt.textContent = fill("labelChangeSuggested", {count: checked.length});
    picker.className = "label-suggestions-all";
    picker.setAttribute("aria-label", prompt.textContent);
    picker.append(prompt);
    fillLabelPicker(picker, labels);
    picker.disabled = !checked.length;
    picker.onchange = () => {
      const label = picker.value && pickedLabel(picker, checked[0].label);
      if (label && !state.loading && !state.saving) for (const shape of checkedSuggestions()) shape.label = label;
      renderSuggestions(); draw();
    };
    return picker;
  }

  // Labels offered for annotations: those saved anywhere in the folder, plus this session's. Sorted, so
  // the number keys always mean the same label.
  // Rectangles that cover the same object (IoU >= 0.5), whatever their labels; same rule as dataset.overlapping_pairs.
  function boxIou(a, b) {
    const box = shape => { const [[x1, y1], [x2, y2]] = shape.points; return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]; };
    const [p, q] = [box(a), box(b)];
    const inter = Math.max(0, Math.min(p[2], q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[3], q[3]) - Math.max(p[1], q[1]));
    const union = (p[2] - p[0]) * (p[3] - p[1]) + (q[2] - q[0]) * (q[3] - q[1]) - inter;
    return union > 0 ? inter / union : 0;
  }
  function overlappingPairs(shapes, others = null) {
    const rect = shape => shape.shape_type === "rectangle" && shape.points.length === 2;
    const pairs = [];
    shapes.forEach((a, i) => {
      if (!rect(a)) return;
      (others || shapes).forEach((b, j) => {
        if ((others || j > i) && rect(b) && boxIou(a, b) >= 0.5) pairs.push([i, j]);
      });
    });
    return pairs;
  }

  function labelChoices() {
    const labels = new Set([...state.folderLabels, ...state.recentLabels, ...[...state.shapes, ...state.suggestions].map(shape => shape.label)]);
    return [...labels].filter(Boolean).sort((a, b) => a.localeCompare(b));
  }

  function relabel(indices, label) {
    const changed = indices.filter(index => state.shapes[index] && state.shapes[index].label !== label);
    if (state.loading || state.saving || state.gesture || !changed.length) return false;
    const before = clone(state.shapes);
    for (const index of changed) state.shapes[index].label = label;
    if (!indices.every(index => state.selection.has(index))) state.selection = new Set(indices);
    useLabel(label);
    record(before);
    return true;
  }

  async function loadFolderLabels(folder) {
    try {
      const summary = await api("/labels/summary", {folder, project});
      if (state.folder === folder) { state.folderLabels = summary.classes; offerLabel(summary.classes[0]); renderShapes(); draw(); }
    } catch { /* Labels from this session are still offered. */ }
  }

  function selectShapes(indices) {
    state.selection = new Set(indices);
    if (indices.length) {
      showInspector(false);
      const shape = state.shapes[state.selected], group = shape.group_id == null ? "" : String(shape.group_id);
      $("labelClass").value = shape.label;
      $("labelGroup").value = sameGroup() ? group : "";
    }
    renderShapes();
  }
  const selectShape = index => selectShapes(index < 0 ? [] : [index]);
  function toggleShape(index) {
    const indices = [...state.selection].filter(other => other !== index);
    selectShapes(indices.length === state.selection.size ? [...indices, index] : indices);
  }
  function sameGroup() {
    return new Set([...state.selection].map(index => state.shapes[index].group_id ?? null)).size <= 1;
  }

  function record(before) {
    if (JSON.stringify(before) === JSON.stringify(state.shapes)) return;
    state.undo.push(before);
    if (state.undo.length > 100) state.undo.shift();
    state.redo = [];
    renderShapes();
    draw();
  }

  const deleteShape = index => deleteShapes([index]);
  function deleteShapes(indices) {
    if (state.loading || state.saving || state.gesture || !indices.length || !indices.every(index => state.shapes[index])) return false;
    const before = clone(state.shapes);
    state.shapes = state.shapes.filter((shape, index) => !indices.includes(index));
    state.selection = new Set(labelSelection.afterRemoval([...state.selection], indices));
    record(before);
    return true;
  }

  function addPredictedShapes(shapes) {
    const before = clone(state.shapes);
    state.shapes.push(...shapes);
    state.selected = state.shapes.length - 1;
    record(before);
  }

  function undo(redo = false) {
    if (state.loading || state.saving) return;
    if (state.draft.length) { state.draft.pop(); draw(); status(); return; }
    const from = redo ? state.redo : state.undo, to = redo ? state.undo : state.redo;
    if (!from.length) return;
    to.push(clone(state.shapes));
    state.shapes = from.pop();
    state.selected = -1;
    renderShapes();
    draw();
  }

  function cleanImage() {
    state.path = ""; state.image = null; state.width = 0; state.height = 0;
    state.needsFit = false; state.revealed = "";
    state.shapes = []; state.saved = "[]"; state.revision = null; state.selected = -1;
    autoSave.cancel(); state.lastSaveAuto = false; state.autoSaveError = ""; state.autoSaveFailed = null; state.saveFailed = state.autoCreated = false;
    state.draft = []; state.undo = []; state.redo = []; state.gesture = null; state.suggestions = []; state.excludedSuggestions.clear(); state.samPoints = []; state.referenceBox = null; state.roughBox = null;
    $("autoState").textContent = "";
    renderSuggestions();
    renderShapes(); draw();
  }

  async function loadFolder(folder) {
    const result = await api("/labels/folder", {folder});
    if (currentWorkflow) {
      const key = value => value.replace(/\//g, "\\").replace(/[\\]+$/, "").toLocaleLowerCase();
      const allowed = key(project + "\\images"), selected = key(result.folder);
      if (selected !== allowed && !selected.startsWith(allowed + "\\")) throw Error(t("workflowImagesOnly"));
      if (selected === allowed) result.parent = null;
    }
    if (state.folder !== result.folder) {
      forgetFileRows();
      offerLabel(localStorage.getItem(labelSetting()));
      state.folderLabels = []; loadFolderLabels(result.folder);
    }
    state.folder = result.folder; state.parent = result.parent; state.entries = result.entries;
    $("labelFolder").value = result.folder;
    renderFiles();
    if (!$("autoAssist").classList.contains("hidden")) refreshImageCount();
  }

  async function openFolder(folder) {
    if (!await mayLeave() || locked()) return false;
    state.loading = true;
    try { await loadFolder(folder); cleanImage(); }
    finally { state.loading = false; status(); }
    const rank = entry => !entry.labeled ? 0 : entry.unchecked ? 1 : 2;
    await openFirst(imageEntries().sort((a, b) => rank(a) - rank(b)));
    return true;
  }

  // Opens the first of these images that can be opened, so one unusable file does not block the way to the others.
  async function openFirst(entries) {
    if (!await mayLeave() || locked()) return;
    const names = [];
    let reason = "";
    try {
      for (const entry of entries) {
        try { await loadImage(entry.path); break; }
        catch (error) {
          if (error instanceof TypeError) throw error;  // The app does not answer: the other images would fail too.
          names.push(entry.name); reason = error.message;
        }
      }
    } finally {
      if (names.length) toast(fill("labelSkipped", {names: names.slice(0, 5).join(", ") + (names.length > 5 ? ` … (${names.length})` : ""), error: reason}));
    }
  }

  // The open image is read again when reload is set, or when it was clicked after a save of it was refused.
  async function openImage(path, reload = state.saveFailed) {
    if (locked() || (path === state.path && !reload)) return;
    await autoSave.running;
    if (!(path === state.path ? canLeave() : await mayLeave()) || locked()) return;
    await loadImage(path);
  }

  async function loadImage(path) {
    state.loading = true;
    status();
    try {
      const data = await api("/labels/open", {path});
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Could not display image"));
        image.src = data.image;
      });
      // An image of the same size keeps the zoom and position, unless the whole image was shown.
      state.needsFit ||= !state.image || state.fitted || state.width !== data.width || state.height !== data.height;
      state.path = data.path; state.width = data.width; state.height = data.height;
      state.image = image; state.shapes = data.shapes; state.revision = data.revision;
      state.saved = JSON.stringify(state.shapes); state.selected = -1; state.draft = [];
      state.lastSaveAuto = false; state.autoSaveError = ""; state.autoSaveFailed = null; state.saveFailed = state.autoCreated = false;
      state.undo = []; state.redo = []; state.gesture = null; state.suggestions = []; state.excludedSuggestions.clear(); state.samPoints = []; state.referenceBox = null; state.roughBox = null;
      $("autoState").textContent = "";
      renderSuggestions();
      if (compactEditor.matches) showExplorer(false);
      renderFiles(); renderShapes(); resize();
    } finally { state.loading = false; status(); }
  }

  // Writes a copy of the annotations; what is changed meanwhile stays unsaved. null removes the label file.
  async function writeLabels(shapes, auto) {
    const path = state.path, content = JSON.stringify(shapes || []);
    autoSave.cancel();
    if (!auto) { state.saving = true; status(); }
    try {
      const result = await api("/labels/save", {path, shapes, revision: state.revision});
      markSaved(path, shapes);
      if (state.path !== path) return true;
      state.autoCreated = auto && !!shapes && (state.autoCreated || !state.revision);
      state.revision = result.revision;
      state.saved = content;
      state.lastSaveAuto = auto; state.autoSaveError = ""; state.autoSaveFailed = null; state.saveFailed = false;
      return true;
    } catch (error) {
      if (state.path === path) {
        state.saveFailed = true;
        if (auto) state.autoSaveFailed = content;
      }
      throw /changed on disk/.test(error.message) ? Error(t("labelChangedOnDisk")) : error;
    } finally {
      if (!auto) { state.saving = false; status(); }
    }
  }

  // Only this image's entry can have changed, so the folder is not listed again.
  function markSaved(path, shapes) {
    const entry = state.entries.find(item => item.path === path);
    if (!entry) return;
    if (applyAll.count && applyAll.countFolder === state.folder) applyAll.count.labeled += !!shapes - !!entry.labeled;
    Object.assign(entry, {labeled: !!shapes, unchecked: false, overlap: overlappingPairs(shapes || []).length > 0});
    renderFiles();
  }

  async function save() {
    while (autoSave.running) await autoSave.running;  // Another one may already be waiting behind it.
    if (state.loading || state.saving) return false;
    if (!state.path) throw Error(t("labelNeedImage"));
    if (state.suggestions.length) throw Error(t("autoReview"));
    if (state.gesture) throw Error(t("labelDraft"));
    if (state.draft.length) throw Error(t("labelDraft"));
    if (!state.shapes.length && !confirm(t("labelEmpty"))) return false;
    return writeLabels(clone(state.shapes), false);
  }

  const moveImage = direction => openFirst(neighbours(direction));

  async function saveAndNext() {
    if (!await save()) return;
    if (neighbours(1).length) await moveImage(1);
    else toast(t(filtered() ? "labelLastListed" : "labelLastSaved"));
  }

  function canvasSize() {
    const rect = canvas.getBoundingClientRect();
    return {width: rect.width, height: rect.height, ratio: window.devicePixelRatio || 1};
  }

  function resize() {
    const {width, height, ratio} = canvasSize();
    if (!width || !height) return;
    revealOpenImage();  // The image may have been opened while another page was shown.
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    if (state.needsFit) fit(); else draw();
  }

  function fit() {
    if (!state.image) return;
    const {width, height} = canvasSize();
    if (!width || !height) return;
    state.scale = Math.min((width - 20) / state.width, (height - 20) / state.height);
    state.x = (width - state.width * state.scale) / 2;
    state.y = (height - state.height * state.scale) / 2;
    state.needsFit = false; state.fitted = true;
    draw(); status();
  }

  function zoom(factor, cx, cy) {
    if (!state.image) return;
    const {width, height} = canvasSize();
    cx = cx == null ? width / 2 : cx;
    cy = cy == null ? height / 2 : cy;
    const scale = Math.max(0.001, Math.min(20, state.scale * factor));
    state.x = cx - (cx - state.x) * scale / state.scale;
    state.y = cy - (cy - state.y) * scale / state.scale;
    state.scale = scale; state.fitted = false;
    draw(); status();
  }

  function screen(event) {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  }

  function imagePoint(event) {
    const [x, y] = screen(event);
    const clamp = (v, max) => Math.round(Math.max(0, Math.min(max - 1, v)) * 100) / 100;
    return [clamp((x - state.x) / state.scale, state.width),
            clamp((y - state.y) / state.scale, state.height)];
  }

  function traceShape(shape) {
    const points = shape.points;
    context.beginPath();
    if (shape.shape_type === "rectangle") {
      context.rect(points[0][0], points[0][1], points[1][0] - points[0][0], points[1][1] - points[0][1]);
    } else if (shape.shape_type === "circle") {
      context.arc(points[0][0], points[0][1], pointDistance(points[0], points[1]), 0, Math.PI * 2);
    } else if (shape.shape_type === "point") {
      context.arc(points[0][0], points[0][1], 4 / state.scale, 0, Math.PI * 2);
    } else {
      context.moveTo(points[0][0], points[0][1]);
      points.slice(1).forEach(point => context.lineTo(point[0], point[1]));
      if (shape.shape_type === "polygon") context.closePath();
    }
  }

  // color: of the label; without one the shape is an unlabeled draft or prompt.
  function drawShape(shape, selected, draft = false, color = "#ffd070") {
    if (!shape.points.length) return;
    const line = (style, width) => { context.strokeStyle = style; context.lineWidth = width / state.scale; context.stroke(); };
    context.fillStyle = color;
    context.setLineDash(draft ? [5 / state.scale, 4 / state.scale] : []);
    traceShape(shape);
    if (shape.shape_type === "point") {
      if (selected) line("#ffffff", 5);
      context.fill();
    } else {
      // The outline under the colour keeps every label readable on bright and dark parts.
      if (!draft) line(selected ? "#ffffff" : "rgba(0,0,0,.6)", selected ? 5 : 4);
      line(color, selected && !draft ? 3 : 2);
      if (selected && !draft && !["line", "linestrip"].includes(shape.shape_type)) {
        context.globalAlpha = .2; context.fill(); context.globalAlpha = 1;
      }
    }
    context.setLineDash([]);
    // Corner handles only where they can be dragged: with one shape selected.
    if (draft || (selected && state.selection.size === 1)) {
      for (const {point: [x, y]} of labelSelection.handles(shape)) {
        context.beginPath(); context.arc(x, y, 4 / state.scale, 0, Math.PI * 2); context.fill();
      }
    }
    if (shape.label) {
      // A tag in the label's colour above the shape, as in Results.
      const size = 11 / state.scale, pad = 3 / state.scale;
      const [x, y] = labelSelection.bounds(shape), bottom = y - 3 / state.scale;
      context.font = `600 ${size}px sans-serif`;
      const width = context.measureText(shape.label).width + 2 * pad;
      context.fillStyle = color;
      context.fillRect(x, bottom - size - pad, width, size + pad);
      context.fillStyle = "#141414";
      context.fillText(shape.label, x + pad, bottom - pad);
    }
  }

  function draw() {
    const {width, height, ratio} = canvasSize();
    if (!width || !height) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (!state.image) return;
    context.setTransform(ratio * state.scale, 0, 0, ratio * state.scale, ratio * state.x, ratio * state.y);
    context.drawImage(state.image, 0, 0);
    const labels = labelChoices(), color = shape => labelSelection.colorOf(shape.label, labels);
    state.shapes.forEach((shape, i) => drawShape(shape, state.selection.has(i), false, color(shape)));
    state.suggestions.forEach((shape, index) => { if (!state.excludedSuggestions.has(index)) drawShape(shape, false, true, color(shape)); });
    const mode = $("autoMode").value;
    const promptBox = mode === "sam-refine" ? state.roughBox : mode === "visual" ? state.referenceBox : null;
    if (promptBox) drawShape({shape_type: "rectangle", points: [promptBox.slice(0, 2), promptBox.slice(2)]}, false, true);
    if (samPointMode(mode)) {
      const size = 7 / state.scale;
      for (const {position: [x, y], label} of state.samPoints) {
        context.beginPath();
        context.moveTo(x - size, y); context.lineTo(x + size, y);
        if (label === 1) {
          context.moveTo(x, y - size); context.lineTo(x, y + size);
        }
        context.strokeStyle = "#171717"; context.lineWidth = 4 / state.scale; context.stroke();
        context.strokeStyle = label === 1 ? "#56da84" : "#ff7777";
        context.lineWidth = 2 / state.scale; context.stroke();
      }
    }
    if (state.gesture && state.gesture.type === "select" && state.gesture.dragged) {
      const [[x1, y1], [x2, y2]] = [state.gesture.start, state.gesture.current];
      context.fillStyle = "rgba(142,180,201,.18)"; context.strokeStyle = "#8eb4c9";
      context.lineWidth = 1 / state.scale; context.setLineDash([4 / state.scale, 3 / state.scale]);
      context.fillRect(x1, y1, x2 - x1, y2 - y1); context.strokeRect(x1, y1, x2 - x1, y2 - y1);
      context.setLineDash([]);
    }
    if (state.draft.length) drawShape({shape_type: "linestrip", points: state.draft}, true, true);
    if (state.gesture && state.gesture.type === "draw" && state.gesture.current) {
      drawShape({shape_type: boxTools.has(state.tool) ? "rectangle" : state.tool,
        points: [state.gesture.start, state.gesture.current]}, true, true);
    }
  }

  function segmentDistance(point, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], length = dx * dx + dy * dy;
    const u = length ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / length)) : 0;
    return pointDistance(point, [a[0] + u * dx, a[1] + u * dy]);
  }

  function hitShape(shape, point, tolerance) {
    const points = shape.points, kind = shape.shape_type;
    if (kind === "point") return pointDistance(point, points[0]) <= tolerance;
    if (kind === "rectangle") {
      return point[0] >= Math.min(points[0][0], points[1][0]) - tolerance &&
        point[0] <= Math.max(points[0][0], points[1][0]) + tolerance &&
        point[1] >= Math.min(points[0][1], points[1][1]) - tolerance &&
        point[1] <= Math.max(points[0][1], points[1][1]) + tolerance;
    }
    if (kind === "circle") return pointDistance(point, points[0]) <= pointDistance(points[0], points[1]) + tolerance;
    const segments = kind === "polygon" ? [...points, points[0]] : points;
    for (let i = 1; i < segments.length; i++) {
      if (segmentDistance(point, segments[i - 1], segments[i]) <= tolerance) return true;
    }
    if (kind !== "polygon") return false;
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      if ((a[1] > point[1]) !== (b[1] > point[1]) &&
          point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  function shapeAt(point) {
    return state.shapes.findLastIndex(shape => hitShape(shape, point, 8 / state.scale));
  }

  // Without a label in the field the name is asked for, so the drawn shape is not lost. False: none was given.
  function newShape(kind, points) {
    const label = $("labelClass").value.trim() || newLabelName("");
    if (!label) { toast(t("labelBadClass")); return false; }
    useLabel(label);
    const groupText = $("labelGroup").value.trim();
    let group = groupText || null;
    if (/^-?\d+$/.test(groupText) && Number.isSafeInteger(Number(groupText))) group = Number(groupText);
    const before = clone(state.shapes);
    state.shapes.push({label, points, group_id: group, description: "", shape_type: kind, flags: {}, mask: null});
    state.selected = state.shapes.length - 1;
    record(before);
    return true;
  }

  function finishDraft() {
    if (!state.draft.length) return;
    const needed = state.tool === "polygon" ? 3 : 2;
    if (state.draft.length < needed) throw Error(t("labelVertexCount"));
    const points = clone(state.draft);
    if (!newShape(state.tool, points)) return;
    state.draft = [];
    renderShapes(); draw();
  }

  function pointerDown(event) {
    if (event.button === 1) event.preventDefault();
    if (!state.image || state.loading || state.saving || state.gesture || ![0, 1].includes(event.button)) return;
    const p = imagePoint(event), pos = screen(event);
    if (event.button === 1) {
      state.gesture = {type: "pan", start: pos, x: state.x, y: state.y};
      canvas.classList.add("panning"); canvas.setPointerCapture(event.pointerId);
      return;
    }
    const outside = pos[0] < state.x || pos[1] < state.y ||
      pos[0] >= state.x + state.width * state.scale || pos[1] >= state.y + state.height * state.scale;
    // These tools act on the press itself. Dragging a box may start beside the image: it then begins at the edge.
    if (["point", "sam", "polygon", "linestrip"].includes(state.tool) && (outside || event === menuClosedBy)) return;
    if (state.tool === "point") { newShape("point", [p]); return; }
    if (state.tool === "sam") {
      state.samPoints.push({position: p, label: event.ctrlKey ? 0 : 1});
      draw(); status();
      return;
    }
    if (state.tool === "polygon" || state.tool === "linestrip") {
      if (!$("labelClass").value.trim()) throw Error(t("labelNeedClass"));
      state.draft.push(p); draw(); status(); return;
    }
    if (state.tool === "pan") {
      state.gesture = {type: "pan", start: pos, x: state.x, y: state.y};
    } else if (state.tool === "select") {
      const tolerance = 8 / state.scale, several = state.selection.size > 1, add = event.shiftKey || event.ctrlKey || event.metaKey;
      let found = -1, handle = null;
      if (!add && !several && !outside && state.selected >= 0) {
        handle = labelSelection.handleAt(state.shapes[state.selected], p, tolerance);
        if (handle) found = state.selected;
      }
      if (found < 0 && !outside) found = shapeAt(p);
      if (add || found < 0) {
        // Dragging selects every shape the box touches; Shift or Ctrl adds to the selection and may start on a shape.
        state.gesture = {type: "select", start: p, current: p, from: pos, found, add, base: add ? [...state.selection] : [],
          previous: [...state.selection]};
      } else {
        // Dragging one of several selected shapes moves them all.
        if (!several || !state.selection.has(found)) selectShape(found);
        state.gesture = {type: "move", start: p, from: pos, found, handle, indices: [...state.selection], before: clone(state.shapes)};
      }
    } else {
      if (["reference", "sam-refine"].includes(state.tool) && !$("labelClass").value.trim()) throw Error(t("labelNeedClass"));
      if (state.tool === "sam-refine" && state.suggestions.length) throw Error(t("autoReview"));
      state.gesture = {type: "draw", start: p, current: p, from: pos, found: outside ? -1 : shapeAt(p)};
    }
    canvas.setPointerCapture(event.pointerId);
    draw();
  }

  function pointerMove(event) {
    const gesture = state.gesture;
    if (!gesture) return;
    if (gesture.type === "pan") {
      const pos = screen(event);
      state.x = gesture.x + pos[0] - gesture.start[0];
      state.y = gesture.y + pos[1] - gesture.start[1];
      state.fitted = false;
    } else if (gesture.type === "draw") {
      gesture.current = imagePoint(event);
    } else {
      // A few pixels of movement are still a click, so selecting never nudges a shape.
      gesture.dragged ||= pointDistance(screen(event), gesture.from) > 3;
      if (!gesture.dragged) return;
      const point = imagePoint(event);
      if (gesture.type === "select") {
        gesture.current = point;
        state.selection = new Set([...gesture.base, ...labelSelection.inBox(state.shapes, gesture.start, point)]);
      } else if (gesture.handle) {
        const [index] = gesture.indices, points = clone(gesture.before[index].points);
        points[gesture.handle.x][0] = point[0];
        points[gesture.handle.y][1] = point[1];
        state.shapes[index].points = points;
      } else {
        const [x, y] = labelSelection.limitMove(gesture.indices.map(index => gesture.before[index]),
          point[0] - gesture.start[0], point[1] - gesture.start[1], state.width, state.height);
        for (const index of gesture.indices) {
          state.shapes[index].points = gesture.before[index].points
            .map(p => [Math.round((p[0] + x) * 100) / 100, Math.round((p[1] + y) * 100) / 100]);
        }
      }
    }
    draw(); status();
  }

  function pointerUp(event) {
    const gesture = state.gesture;
    if (!gesture) return;
    state.gesture = null;
    canvas.classList.remove("panning");
    if (gesture.type === "draw" && pointDistance(screen(event), gesture.from) <= 3) {
      // A click, even when the hand moved a little: it selects instead of drawing a tiny shape.
      if (!["reference", "sam-refine"].includes(state.tool)) {
        // The label for the next shapes stays: a slip on another part must not change their class.
        const fields = ["labelClass", "labelGroup"].map(id => [$(id), $(id).value]);
        selectShape(gesture.found);
        for (const [field, value] of fields) field.value = value;
      }
    } else if (gesture.type === "draw") {
      const end = imagePoint(event), start = gesture.start;
      const valid = boxTools.has(state.tool) ? start[0] !== end[0] && start[1] !== end[1] : pointDistance(start, end) > 0;
      if (valid && ["reference", "sam-refine"].includes(state.tool)) {
        const box = [Math.min(start[0], end[0]), Math.min(start[1], end[1]),
          Math.max(start[0], end[0]), Math.max(start[1], end[1])];
        if (state.tool === "sam-refine") {
          state.roughBox = box;
          perform(predictLabels);
        } else state.referenceBox = box;
      } else if (valid) newShape(state.tool, [start, end]);
    } else if (gesture.type === "select") {
      if (gesture.dragged) selectShapes([...state.selection]);
      else if (!gesture.add) selectShape(-1);
      else if (gesture.found >= 0) toggleShape(gesture.found);
    } else if (gesture.type === "move") {
      if (gesture.dragged) record(gesture.before);
      else if (gesture.indices.length > 1) selectShape(gesture.found);
    }
    draw(); status();
  }

  $("labelBrowse").onclick = () => perform(async () => {
    if (!await mayLeave() || locked()) return;
    state.loading = true;
    try {
      const selected = await api("/browse", {kind: "folder"});
      if (selected.path) { await loadFolder(selected.path); cleanImage(); }
    } finally { state.loading = false; }
  });
  $("labelUp").onclick = () => perform(async () => { if (state.parent) await openFolder(state.parent); });
  $("labelRefresh").onclick = () => perform(async () => { if (!state.folder) throw Error(t("labelSelectFolder")); thumbnails.clear(); forgetFileRows(); await loadFolder(state.folder); });
  $("labelSearch").oninput = filterFiles;
  $("labelSave").onclick = () => perform(() => save());
  $("labelSaveNext").onclick = () => perform(saveAndNext);
  $("labelAutoSave").onchange = () => {
    localStorage.setItem(autoSaveSetting, $("labelAutoSave").checked ? "on" : "off");
    if (!$("labelAutoSave").checked) autoSave.cancel();
    status();
  };
  let previousAutoMode = $("autoMode").value;
  const modelDownloads = new Map();

  function modelFamilies(mode, backend) {
    return {
      sam: mode.startsWith("sam-") || (mode === "visual" && backend !== "yoloe"),
      yoloe: mode === "yoloe-text" || (mode === "visual" && backend !== "sam")
    };
  }

  function renderModelDownloads() {
    for (const family of ["sam", "yoloe"]) {
      const name = $(family + "Model").value;
      const status = $(family + "ModelStatus"), download = modelDownloads.get(name);
      status.classList.toggle("hidden", !download);
      status.textContent = download?.error ? `${t("error")} — ${download.error}`
        : download ? t(download.ready ? "modelReady" : "modelDownloading").replace("{model}", name) : "";
    }
  }

  function prepareModel(name) {
    const previous = modelDownloads.get(name);
    if (previous && !previous.error) return previous.request;
    const download = {};
    download.request = api("/labels/model", {model: name}).then(() => {
      download.ready = true;
    }, error => {
      download.error = error.message;
      throw error;
    }).finally(renderModelDownloads);
    modelDownloads.set(name, download);
    renderModelDownloads();
    return download.request;
  }

  function prepareSelectedModels() {
    const families = modelFamilies($("autoMode").value, $("visualBackend").value);
    return Promise.all(Object.keys(families).filter(family => families[family])
      .map(family => $(family + "Model").value).filter(Boolean).map(prepareModel));
  }

  function updateVisualOptions() {
    const mode = $("autoMode").value, backend = $("visualBackend").value;
    const visual = mode === "visual", refine = mode === "sam-refine", families = modelFamilies(mode, backend);
    $("worldPrompt").classList.toggle("hidden", !["world", "yoloe-text"].includes(mode));
    $("samPointHelp").classList.toggle("hidden", !samPointMode(mode));
    $("samRefineHelp").classList.toggle("hidden", !refine);
    $("autoHelp").classList.toggle("hidden", refine);
    $("autoWarning").classList.toggle("hidden", refine);
    $("autoAccept").classList.toggle("hidden", refine);
    $("autoDiscard").classList.toggle("hidden", refine);
    $("autoPredict").dataset.i = refine ? "samRefineRun" : "autoPredict";
    $("autoPredict").textContent = t($("autoPredict").dataset.i);
    $("visualHelp").classList.toggle("hidden", !visual);
    $("yoloeTextHelp").classList.toggle("hidden", mode !== "yoloe-text");
    $("visualOptions").classList.toggle("hidden", !visual);
    $("visualOutputChoice").classList.toggle("hidden", !visual || backend === "yoloe");
    for (const [family, enabled] of Object.entries(families)) {
      $(family + "Choice").classList.toggle("hidden", !enabled);
      $(family + "LocalCheckpoint").classList.toggle("hidden", !!$(family + "Model").value);
    }
    $("autoLocalCheckpoint").classList.toggle("hidden", families.sam || families.yoloe);
    renderModelDownloads();
    status();
  }

  function modelSelectionChanged() {
    updateVisualOptions();
    prepareSelectedModels().catch(() => {}); // The status beside the model shows any error.
  }
  $("autoMode").onchange = () => {
    const mode = $("autoMode").value;
    let tool = state.tool;
    if (mode === "sam-refine") tool = "sam-refine";
    else if (samPointMode(mode)) tool = "sam";
    else if (mode === "visual") tool = "reference";
    else if (["reference", "sam", "sam-refine"].includes(state.tool)) tool = "select";
    if (tool === state.tool) {
      draw();
    } else if (!setTool(tool)) {
      $("autoMode").value = previousAutoMode;
      return;
    }
    previousAutoMode = mode;
    modelSelectionChanged();
  };
  for (const id of ["visualBackend", "samModel", "yoloeModel"]) {
    $(id).onchange = modelSelectionChanged;
  }
  $("clearReference").onclick = () => {
    if (state.loading || state.saving) return;
    state.referenceBox = null; draw(); status();
  };
  $("clearSamPoints").onclick = () => {
    if (state.loading || state.saving) return;
    state.samPoints = []; draw(); status();
  };
  function predictionRequest() {
    const mode = $("autoMode").value, backend = $("visualBackend").value;
    const refine = mode === "sam-refine";
    if (["world", "yoloe-text"].includes(mode) && !$("autoPrompt").value.trim()) throw Error(t("textPromptNeeded"));
    if (samPointMode(mode) && !state.samPoints.length) throw Error(t("autoPointNeeded"));
    if (refine && !state.roughBox) throw Error(t("samRefineNeeded"));
    if (mode === "visual" && !state.referenceBox) throw Error(t("visualNeeded"));
    requireProject();
    const {sam, yoloe} = modelFamilies(mode, backend);
    const samModel = $("samModel").value || $("samLocalModel").value;
    const yoloeModel = $("yoloeModel").value || $("yoloeLocalModel").value;
    const model = yoloe ? yoloeModel : sam ? samModel : $("autoModel").value;
    return {project, image: state.path, model,
      mode, device: $("autoDevice").value, confidence: $("autoConfidence").value,
      points: state.samPoints.map(point => point.position), point_labels: state.samPoints.map(point => point.label),
      box: refine ? state.roughBox : state.referenceBox, prompt: $("autoPrompt").value.trim(),
      label: $("labelClass").value.trim(), visual_backend: backend,
      visual_output: $("visualOutput").value, sam_model: mode === "visual" && backend === "yoloe-sam" ? samModel : null};
  }

  async function preparePrediction(request) {
    $("autoGpuWarning").textContent = "";
    await prepareSelectedModels();
    if (request.device !== "0") return true;
    const gpuInfo = await api("/gpu", {});
    if (!gpuInfo.available) throw Error(gpuInfo.message);
    const {sam} = modelFamilies(request.mode, request.visual_backend);
    const largeSam = /(?:_l|_b|_h)\.pt$/i.test(request.sam_model || request.model);
    const threshold = sam ? (largeSam ? 5000 : 3000) : 2000;
    if (gpuInfo.free_mib >= threshold) return true;
    const warning = t("lowVram").replace("{free}", gpuInfo.free_mib);
    $("autoGpuWarning").textContent = warning;
    return confirm(warning);
  }

  async function predictLabels() {
    showInspector(true);
    if (state.loading || state.saving) return;
    if (!state.image) throw Error(t("labelNeedImage"));
    if (state.suggestions.length) throw Error(t("autoReview"));
    if (state.draft.length || state.gesture) throw Error(t("labelDraft"));
    const request = predictionRequest();
    const refine = request.mode === "sam-refine";
    state.loading = true; state.refining = refine;
    status(); $("autoPredict").disabled = true;
    $("autoState").textContent = t(refine ? "samRefining" : "autoRunning");
    try {
      if (!await preparePrediction(request)) { $("autoState").textContent = ""; return; }
      const started = await api("/labels/predict", request);
      let result;
      for (let attempt = 0; attempt < 900; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        result = await api("/labels/prediction", {project: request.project, id: started.id});
        if (result.status === "failed") throw Error(result.error_code === "gpu_oom" ? `${t("autoGpuOom")}\n${result.error}` : result.error);
        if (result.status === "completed") break;
      }
      if (!result || result.status !== "completed") throw Error(`${t("autoTimeout")} ${started.id}`);
      if (refine) {
        if (result.suggestions.length) {
          state.roughBox = null;
          addPredictedShapes(result.suggestions);
          $("autoState").textContent = t("samRefineAdded");
        } else {
          $("autoState").textContent = t("samRefineEmpty");
        }
        return;
      }
      state.suggestions = result.suggestions;
      state.excludedSuggestions = new Set(overlappingPairs(state.suggestions, state.shapes).map(([index]) => index));
      const skipped = state.excludedSuggestions.size;
      renderSuggestions();
      $("autoSettings").open = false;
      $("autoAssistScroll").scrollTop = 0;
      $("autoState").textContent = (state.suggestions.length ? `${state.suggestions.length} ${t("autoCount")}` : t("autoNone")) +
        (skipped ? `\n${t("autoOverlapSkipped").replace("{count}", skipped)}` : "") +
        (result.warnings.length ? `\n${result.warnings.join("\n")}` : "");
      draw(); status();
    } catch (error) {
      $("autoState").textContent = `${t("error")}: ${error.message}`;
      throw error;
    } finally { state.loading = false; state.refining = false; status(); $("autoPredict").disabled = false; }
  }
  $("autoPredict").onclick = () => perform(predictLabels);

  async function refreshImageCount() {
    const folder = state.folder, request = ++applyAll.request;
    if (!folder) { applyAll.count = null; renderApplyAll(); return; }
    try {
      const count = await api("/labels/images", {folder});
      if (request === applyAll.request) Object.assign(applyAll, {count, countFolder: folder});
    } catch (error) {
      if (request === applyAll.request) applyAll.count = null;
      $("autoAllStatus").textContent = `${t("error")}: ${error.message}`;
    }
    renderApplyAll();
  }

  function renderApplyAll() {
    const supported = applyAllModes.has($("autoMode").value), running = applyAllRunning(), job = applyAll.job;
    const count = applyAll.count && applyAll.countFolder === state.folder ? applyAll.count : null;
    $("autoAll").classList.toggle("hidden", !state.folder && !job);
    $("autoAllScope").textContent = !supported ? t("autoAllMode") : count
      ? fill("autoAllScope", {total: count.total, labeled: count.labeled, folder: baseName(count.folder)}) : "";
    $("autoAllStart").disabled = running || !supported || !count || !count.total || state.loading || state.saving;
    $("autoAllStop").classList.toggle("hidden", !running);
    document.querySelectorAll('input[name="autoAllWhich"]').forEach(input => { input.disabled = running; });
    if (!job) return;
    const lines = [];
    if (running) {
      lines.push(job.status === "running" ? fill("autoAllWorking", job) : t("autoAllStarting"));
    } else {
      if (job.status === "failed") lines.push(`${t("error")}: ${job.error_code === "gpu_oom" ? t("autoGpuOom") + "\n" : ""}${job.error}`);
      lines.push(fill(job.status === "completed" ? "autoAllDone" : "autoAllStopped", {saved: job.saved || 0}));
      if (job.empty) lines.push(fill("autoAllEmpty", {count: job.empty}));
      if (job.labeled) lines.push(fill("autoAllLabeled", {count: job.labeled}));
    }
    if (job.failed) lines.push(fill("autoAllFailed", {count: job.failed}), ...(job.failures || []));
    $("autoAllStatus").textContent = lines.join("\n");
  }

  function clearApplyAll() {
    applyAll.job = null; $("autoAllStatus").textContent = "";
  }

  async function labelAllImages() {
    if (applyAllRunning() || state.loading || state.saving) return;
    if (!state.folder) throw Error(t("labelSelectFolder"));
    await flushAutoSave();
    if (dirty()) throw Error(t("autoAllDirty"));
    const request = predictionRequest(), folder = state.folder, only = $("autoAllUnlabeled").checked;
    await refreshImageCount();
    const count = applyAll.count;
    if (!count || !count.total) throw Error(t("labelSelectFolder"));
    const images = only ? count.total - count.labeled : count.total;
    if (!images) throw Error(t("autoAllNothing"));
    if (!await preparePrediction(request)) return;
    const model = baseName(request.model) || request.model;
    if (!confirm(fill(only ? "autoAllConfirmNew" : "autoAllConfirmAll", {count: images, model, folder: baseName(folder)}))) return;
    applyAll.job = {status: "starting"};
    status();
    let polls = 0;
    try {
      const started = await api("/labels/apply-all", {...request, folder, only_unlabeled: only});
      Object.assign(applyAll, {id: started.id, project: request.project});
      while (applyAllRunning()) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        applyAll.job = await api("/labels/prediction", {project: request.project, id: started.id});
        renderApplyAll();
        // The explorer shows the newly saved labels as the run goes on.
        if (++polls % 5 === 0 && state.folder && !state.loading && !state.saving && project === request.project) {
          await loadFolder(state.folder);
          // The run labeled the open image: show it before the user draws on it, or saving would be refused.
          const open = state.entries.find(item => item.path === state.path);
          if (open?.labeled && !state.revision && !dirty() && !state.gesture) await openImage(open.path, true).catch(() => {});
        }
      }
    } catch (error) {
      if (applyAllRunning()) applyAll.job = {status: "failed", error: error.message};
      throw error;
    } finally {
      status();
      if (project === request.project && state.folder && !state.loading && !state.saving) {
        await loadFolder(state.folder);
        // The open image may have received labels; show them unless it has unsaved changes.
        if (state.path && !dirty() && !state.gesture) await openImage(state.path, true);
      }
      await refreshImageCount();
      toast($("autoAllStatus").textContent);
      if (project !== request.project) { clearApplyAll(); renderApplyAll(); }
    }
  }
  $("autoAllStart").onclick = () => perform(labelAllImages);

  const replacer = labelReplacer.create({$, t, api, toast, perform, hooks: {
    place: () => ({project, folder: state.folder}),
    image: () => state.path, labels: labelChoices, newLabel: newLabelName, thumbnail: loadThumbnail,
    color: label => labelSelection.colorOf(label, labelChoices()),
    async ready() {
      if (applyAllRunning()) throw Error(t("labelReplaceRunning"));
      if (!state.folder) throw Error(t("labelSelectFolder"));
      await flushAutoSave();
      if (locked()) return false;
      if (dirty() || state.gesture) throw Error(t("autoAllDirty"));
      return true;
    },
    // The open image cannot be edited or left while its label file is being changed.
    async hold(action) {
      state.loading = true; status();
      try { return await action(); } finally { state.loading = false; status(); }
    },
    // gone: {old: new} for labels that no image has any more. They are not offered again.
    async changed(place, gone) {
      if (project !== place.project || !state.folder) return;
      const current = $("labelClass").value.trim();
      for (const label of Object.keys(gone)) state.recentLabels.delete(label);
      if (Object.hasOwn(gone, current)) useLabel(gone[current]);
      await loadFolder(state.folder);
      if (state.path) await openImage(state.path, true);
      state.folderLabels = [];
      await loadFolderLabels(state.folder);
    }
  }});
  for (const id of ["labelReplaceOpen", "autoAllReplace"]) $(id).onclick = () => perform(() => replacer.open());
  $("autoAllStop").onclick = () => perform(async () => {
    if (!applyAllRunning() || !applyAll.id) return;
    $("autoAllStop").disabled = true;
    try { applyAll.job = await api("/labels/stop", {project: applyAll.project, id: applyAll.id}); }
    finally { $("autoAllStop").disabled = false; renderApplyAll(); }
  });
  // The menu gives up the focus, so that the shortcuts work on the filtered images at once.
  $("labelFilter").onchange = () => { filterFiles(); $("labelFilter").blur(); };
  function renderCropExport() {
    const {busy, result, error} = cropExport;
    const count = cropShapes().length, total = imageEntries().length;
    const mode = $("autoMode");
    const batchEnabled = batchCropModes.has(mode.value);
    $("cropExportCurrentDetails").textContent = count || state.suggestions.length
      ? t(state.suggestions.length ? "cropExportSuggestions" : "cropExportAnnotations").replace("{count}", count)
      : t("cropExportNoRegions");
    $("cropExportBatchDetails").textContent = batchEnabled
      ? t("cropExportBatchScope").replace("{count}", total).replace("{method}", mode.selectedOptions[0].textContent)
      : t("cropExportBatchMode");
    $("cropExportCurrent").disabled = busy || state.loading || state.saving || !count;
    $("cropExportBatch").disabled = busy || state.loading || state.saving || !total || !batchEnabled;
    $("cropExportFolder").disabled = $("cropExportBrowse").disabled = $("cropExportSizeMode").disabled = busy;
    const fixedSize = $("cropExportSizeMode").value === "fixed";
    $("cropExportSizeFields").classList.toggle("hidden", !fixedSize);
    $("cropExportWidth").disabled = $("cropExportHeight").disabled = busy || !fixedSize;
    const lines = [];
    if (error) {
      lines.push(`${t("error")}: ${error}`);
    } else if (busy) {
      lines.push(result && result.status === "running"
        ? t("cropExportWorking").replace("{processed}", result.processed)
          .replace("{total}", result.total).replace("{crops}", result.crops)
        : t("cropExportStarting"));
    } else if (result) {
      const key = result.crops === 1 ? "cropExportDoneOne" : result.crops ? "cropExportDone" : "cropExportEmpty";
      lines.push(t(key).replace("{crops}", result.crops));
      if (result.crops && result.crop_size) {
        const [width, height] = result.crop_size;
        lines.push(t("cropExportOutputSize").replace("{width}", width).replace("{height}", height));
      }
    }
    if (result?.skipped) {
      lines.push(t("cropExportSkipped").replace("{skipped}", result.skipped));
      lines.push(...result.failures);
    }
    $("cropExportStatus").textContent = lines.join("\n");
    $("cropExportPath").textContent = result?.destination || "";
    $("cropExportPath").classList.toggle("hidden", !result?.destination);
  }

  async function runCropExport(batch) {
    if (cropExport.busy || state.loading || state.saving) return;
    const field = $("cropExportFolder");
    const destination = field.value.trim();
    if (!destination) {
      field.value = "";
      field.reportValidity();
      return;
    }
    let crop_size = null;
    if ($("cropExportSizeMode").value === "fixed") {
      const width = $("cropExportWidth"), height = $("cropExportHeight");
      if (!width.reportValidity() || !height.reportValidity()) return;
      crop_size = [width.valueAsNumber, height.valueAsNumber];
    }
    Object.assign(cropExport, {busy: true, result: null, error: ""});
    renderCropExport();
    try {
      if (batch) {
        const folder = state.folder;
        const request = predictionRequest();
        if (!await preparePrediction(request)) return;
        const started = await api("/labels/infer-crops", {...request, folder, destination, crop_size});
        while (true) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          const result = await api("/labels/prediction", {project: request.project, id: started.id});
          cropExport.result = result;
          if (result.status === "failed") throw Error(result.error);
          if (result.status === "completed") break;
          renderCropExport();
        }
      } else {
        cropExport.result = await api("/labels/export-crops", {image: state.path, shapes: cropShapes(), destination, crop_size});
      }
    } catch (error) {
      cropExport.error = error.message;
    } finally {
      cropExport.busy = false;
      renderCropExport();
      status();
      if (!$("cropExportDialog").open && (cropExport.result || cropExport.error)) {
        toast($("cropExportStatus").textContent);
      }
    }
  }
  $("openCropExport").onclick = () => {
    renderCropExport();
    $("cropExportDialog").showModal();
  };
  $("closeCropExport").onclick = () => $("cropExportDialog").close();
  $("cropExportSizeMode").onchange = renderCropExport;
  $("cropExportBrowse").onclick = async () => {
    try {
      const selected = await api("/browse", {kind: "folder"});
      if (selected.path) $("cropExportFolder").value = selected.path;
    } catch (error) {
      $("cropExportStatus").textContent = `${t("error")}: ${error.message}`;
    }
  };
  $("cropExportCurrent").onclick = () => runCropExport(false);
  $("cropExportBatch").onclick = () => runCropExport(true);

  $("autoAccept").onclick = () => perform(async () => {
    if (state.loading || state.saving) return;
    if (!state.suggestions.length) throw Error(t("autoNone"));
    const selected = checkedSuggestions();
    if (!selected.length) throw Error(t("autoSelectOne"));
    state.suggestions = []; state.excludedSuggestions.clear(); state.samPoints = [];
    renderSuggestions();
    addPredictedShapes(selected);
    $("autoState").textContent = t("autoAccepted");
  });
  $("autoDiscard").onclick = () => perform(async () => {
    if (state.loading || state.saving) return;
    if (!state.suggestions.length) throw Error(t("autoNone"));
    state.suggestions = []; state.excludedSuggestions.clear(); state.samPoints = []; renderSuggestions(); $("autoState").textContent = t("autoDiscarded");
    draw(); status();
  });
  $("labelToTrain").onclick = () => perform(async () => {
    if (!state.folder) throw Error(t("labelSelectFolder"));
    await flushAutoSave();
    if (dirty()) throw Error(t("saveBeforeTrain"));
    requireProject();
    const projectImages = joinPath(project, "images");
    const folderKey = state.folder.replace(/\//g, "\\").toLocaleLowerCase();
    const projectKey = projectImages.replace(/\//g, "\\").toLocaleLowerCase();
    $("trainSource").value = folderKey === projectKey || folderKey.startsWith(projectKey + "\\") ? projectImages : state.folder;
    if ($("trainTask").value === "classify") { $("trainTask").value = "detect"; updateTask(); }
    $("trainSourceMode").value = "labeled"; updateSourceMode();
    await navigateTo("training");
  });
  document.querySelectorAll("#labelTools [data-tool]").forEach(button => button.onclick = () => {
    const tool = button.dataset.tool;
    if (!setTool(tool)) return;
    if (["reference", "sam", "sam-refine"].includes(tool)) showInspector(true);
    if (tool === "reference") {
      $("autoMode").value = "visual";
      $("autoMode").onchange();
    } else if (tool === "sam" || tool === "sam-refine") {
      $("autoSettings").open = true;
      if (tool === "sam-refine" || !samPointMode($("autoMode").value)) {
        $("autoMode").value = tool === "sam-refine" ? "sam-refine" : "sam-box";
        $("autoMode").onchange();
      }
    }
  });
  $("labelUndo").onclick = () => undo(false);
  $("labelRedo").onclick = () => undo(true);
  $("labelFit").onclick = fit;
  $("labelZoomIn").onclick = () => zoom(1.25);
  $("labelZoomOut").onclick = () => zoom(1 / 1.25);
  $("labelPrevious").onclick = () => perform(() => moveImage(-1));
  $("labelNext").onclick = () => perform(() => moveImage(1));
  $("labelApply").onclick = () => perform(async () => {
    if (state.loading || state.saving) return;
    if (state.selected < 0) throw Error(t("labelNeedSelection"));
    const label = $("labelClass").value.trim();
    if (!label) throw Error(t("labelNeedClass"));
    const before = clone(state.shapes), groupText = $("labelGroup").value.trim();
    let group = groupText || null;
    if (/^-?\d+$/.test(groupText) && Number.isSafeInteger(Number(groupText))) group = Number(groupText);
    // Several shapes with different group IDs keep them unless a new one is entered.
    const setGroup = !!groupText || sameGroup();
    useLabel(label);
    for (const index of state.selection) {
      state.shapes[index].label = label;
      if (setGroup) state.shapes[index].group_id = group;
    }
    record(before);
  });
  $("labelSelectionClass").onchange = () => {
    const picker = $("labelSelectionClass"), label = pickedLabel(picker, state.shapes[state.selected].label);
    if (!label || !relabel([...state.selection], label)) renderShapes();
  };
  $("labelSelectionDelete").onclick = () => { deleteShapes([...state.selection]); $("labelObjectsTab").focus({preventScroll: true}); };
  canvas.addEventListener("pointerdown", event => { try { pointerDown(event); } catch (error) { toast(`${t("error")}: ${error.message}`); } });
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerup", event => { try { pointerUp(event); } catch (error) { toast(`${t("error")}: ${error.message}`); } });
  canvas.addEventListener("pointercancel", () => {
    if (state.gesture && state.gesture.type === "move") state.shapes = state.gesture.before;
    if (state.gesture && state.gesture.type === "select") state.selection = new Set(state.gesture.previous);
    state.gesture = null; canvas.classList.remove("panning"); draw(); renderShapes();
  });
  canvas.addEventListener("auxclick", event => { if (event.button === 1) event.preventDefault(); });
  canvas.addEventListener("contextmenu", openLabelMenu);
  canvas.addEventListener("wheel", event => { closeLabelMenu(); event.preventDefault(); const [x, y] = screen(event); zoom(event.deltaY < 0 ? 1.2 : 1 / 1.2, x, y); }, {passive: false});
  canvas.addEventListener("dblclick", event => {
    if (!["polygon", "linestrip"].includes(state.tool)) return;
    event.preventDefault();
    if (state.draft.length > 1 && pointDistance(state.draft[state.draft.length - 1], state.draft[state.draft.length - 2]) < 3 / state.scale) state.draft.pop();
    try { finishDraft(); } catch (error) { toast(`${t("error")}: ${error.message}`); }
  });
  const tick = element => element.tagName === "INPUT" && ["checkbox", "radio"].includes(element.type);
  const typing = element => element.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName) && !tick(element));
  window.addEventListener("keydown", event => {
    if ($("labeling").classList.contains("hidden") || $("cropExportDialog").open || replacer.isOpen || event.isComposing) return;
    const modified = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
    if (modified && (key === "s" || key === "enter")) {
      event.preventDefault();
      if (!event.repeat) perform(key === "s" ? () => save() : saveAndNext);
      return;
    }
    if (state.loading || state.saving || event.isComposing || typing(event.target)) return;
    // Enter accepts the checked suggestions, except on a button of the Assist panel, which it presses.
    if (event.key === "Enter" && !modified && state.suggestions.length && !state.draft.length &&
        (tick(event.target) || !$("autoAssist").contains(event.target))) {
      event.preventDefault();
      if (!event.repeat) $("autoAccept").click();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undo(event.shiftKey); }
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") { event.preventDefault(); undo(true); }
    else if (modified && key === "a") { event.preventDefault(); if (state.shapes.length) { selectShapes([...state.shapes.keys()]); draw(); } }
    else if (event.key === "Escape") { if (!state.draft.length && !state.gesture) selectShape(-1); state.draft = []; draw(); status(); }
    else if (event.key === "Enter" && event.target.tagName !== "BUTTON") { event.preventDefault(); try { finishDraft(); } catch (error) { toast(`${t("error")}: ${error.message}`); } }
    else if ((event.key === "Delete" || event.key === "Backspace") && state.selected >= 0) { event.preventDefault(); deleteShapes([...state.selection]); }
    else if (!modified && !event.altKey && !event.repeat) {
      const tools = {v: "select", b: "rectangle", p: "point", l: "line", e: "reference", r: "sam-refine"};
      if (tools[key]) {
        const button = document.querySelector(`#labelTools [data-tool="${tools[key]}"]`);
        if (!button.classList.contains("hidden")) { event.preventDefault(); button.click(); }
      } else if (/^[1-9]$/.test(key) && state.selected >= 0) {
        const label = labelChoices()[Number(key) - 1];
        if (label) { event.preventDefault(); relabel([...state.selection], label); }
      } else if (["a", "d", "f", "g"].includes(key)) {
        event.preventDefault();
        $({a: "labelPrevious", d: "labelNext", f: "labelFit", g: "autoPredict"}[key]).click();
      }
    }
  });
  window.addEventListener("beforeunload", event => { if (!window.appClosing && (dirty() || state.saving || autoSave.running)) { event.preventDefault(); event.returnValue = ""; } });
  new ResizeObserver(resize).observe(canvas.parentElement);
  function translateEditor() {
    $("labelAutoSaveToggle").title = t("labelAutoSaveHelp");
    $("labelReplaceOpen").title = $("autoAllReplace").title = t("labelReplaceTitle");
    [["labelFolder", "labelFolderAria"], ["labelCanvas", "labelCanvasAria"],
     ["labelZoomIn", "labelZoomInAria"], ["labelZoomOut", "labelZoomOutAria"], ["labelGroup", "labelGroup"]]
      .forEach(([id, key]) => $(id).setAttribute("aria-label", t(key)));
    document.querySelectorAll(".label-tool").forEach(button => {
      button.title = button.querySelector("span").textContent;
    });
    document.querySelectorAll("[data-label-aria]").forEach(group => {
      group.setAttribute("aria-label", t(group.dataset.labelAria));
    });
    renderFiles(); renderShapes(); updateVisualOptions();
  }
  function resetWorkspace(confirmed = false) {
    if (confirmed ? state.loading || state.saving : !canLeave()) return false;
    state.folder = ""; state.parent = null; state.entries = []; $("labelFolder").value = "";
    state.recentLabels.clear(); state.folderLabels = [];
    // Nothing of this task is left for the next one; a returning task gets its last label again.
    $("labelClass").value = $("labelGroup").value = $("labelSearch").value = ""; $("labelFilter").value = "all";
    if (!applyAllRunning()) clearApplyAll();
    forgetFileRows(); cleanImage(); renderFiles(); return true;
  }
  /** A new project under the name of a deleted one does not start with its label. */
  function forgetLabels(deleted) {
    const prefix = labelSetting("");
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix) && deleted(key.slice(prefix.length))) localStorage.removeItem(key);
    }
  }
  window.labelEditor = {canLeave, forgetLabels, hasUnsaved: dirty, isSaving: () => state.saving || !!autoSave.running,
    isBusy: () => state.loading || state.saving || !!autoSave.running || applyAllRunning(), flushAutoSave, mayLeave,
    openFolder, reset: resetWorkspace, resize, translate: translateEditor};
  translateEditor();
  modelSelectionChanged();
  const help = document.createElement("p");
  help.className = "label-legend";
  help.setAttribute("data-i", "labelUnsupported");
  help.textContent = t("labelUnsupported");
  $("labelObjectsPane").querySelector(".label-inspector-scroll").append(help);
})();
