# Mason Solver for Android

Draw a signal flow graph, inspect individual paths and loops, and compute symbolic transfer functions on your phone. The editor, model library, solver and figure exporter work offline.

[中文说明](README.md) · [Privacy / プライバシー](PRIVACY.md) · [Releases](https://github.com/Meeta-factor/mason/releases)

## Try a feedback loop

1. On the home screen, tap the animated graph to open a parallel-branch model. The globe switches between English, Japanese and Simplified Chinese. Other system languages default to English.
2. Select one of the parallel arrows. Editing its gain leaves the other branch unchanged.
3. Solve for the transfer function. With gains G₁, G₂ and feedback −H, expect (G₁ + G₂) / (1 + H(G₁ + G₂)). Inspect the highlighted paths or use the Shannon–Happ check. Multiple ordered inputs and outputs yield a transfer matrix.
4. Save a model to keep its layout, export CSV for branch data, or export a paper figure as SVG, PDF or PNG.

## Installation and updates

Use Android 8 or later, ARM64 and a recent Android System WebView. A signed International APK ends in `-international-arm64.apk`. Preview builds end in `-international-preview-arm64.apk`. The preview keeps the 0.16.0 preview package ID. Android requires the same signing certificate for in-place updates. Back up important models before upgrading.

International and Preview have separate app storage. To move a model, export CSV, import it into the other app, confirm ports and save the model. Keep the original app for layouts, preferences and other data outside the CSV.

Open the circular arrow in the editor and tap **Check for updates** to query GitHub. Automatic checks are optional. Future checks filter by channel, architecture and release tag. Switching from 0.16.0 to the new preview requires a manual install.

## 日本語

Android 8 以降の ARM64 端末で利用できます。地球アイコンから日本語を選択できます。ホームの図をタップすると、並列の枝を含む負帰還モデルを開けます。枝を選んでゲインを編集し、伝達関数を計算できます。複数の入力と出力にも対応しています。

国際版とプレビュー版の保存先は別です。モデルを移すときは CSV に書き出し、移行先で入出力を確認して保存してください。配置や設定は引き継がれません。更新の自動確認は初期設定でオフです。

## Build and sign

With JDK 17, Python 3.12, Android SDK 36 and Build Tools 35.0.0 installed, run from the `android` directory.

```sh
./gradlew :app:assembleRelease -PmasonInternational -PmasonAbi=arm64-v8a
```

The unsigned APK is in `app/build/outputs/apk/release/`. Rename it to `MasonSolver-0.17.0-international-arm64-unsigned.apk` for this version. [Sign locally](tools/README.md) before distributing. To build a preview instead, add `-PmasonPreview` and use the original preview signing key. Do not use the preview key for production.
