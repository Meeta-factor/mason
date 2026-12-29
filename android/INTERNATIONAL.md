# Mason Solver for Android

[ZH](README.md) · **EN** · [JA](README.ja.md)

[Privacy](PRIVACY.md) · [Local signing](tools/README.en.md) · [Release notes](releases/0.17.0.en.md)

Draw a signal flow graph, inspect individual paths and loops, and compute symbolic transfer functions on your phone. The editor, model library, solver and figure exporter work offline.

[Download 0.17.0](https://github.com/Meeta-factor/mason/releases/tag/android-v0.17.0) under **Assets**. The published APK keeps the preview package ID and debug certificate. If you installed the 0.17.0 preview, you already have this build.

## Try a feedback loop

1. On the home screen, tap the animated graph to open a parallel-branch model. The globe switches between English, Japanese and Simplified Chinese. Other system languages default to English.
2. Select one of the parallel arrows. Editing its gain leaves the other branch unchanged.
3. Solve for the transfer function. With gains G₁, G₂ and feedback −H, expect (G₁ + G₂) / (1 + H(G₁ + G₂)). Inspect the highlighted paths or use the Shannon–Happ check. Multiple ordered inputs and outputs yield a transfer matrix.
4. Save a model to keep its layout, export CSV for branch data, or export a paper figure as SVG, PDF or PNG.

## Draw a graph

Tap the globe to change the interface language. To start from scratch, choose **New model** and **Edit graph**. Tap empty space to add nodes, then drag from one node to another to create a branch. Repeat the drag to add a parallel branch. Tap an arrow or its formula to edit the gain. Use explicit multiplication, for example `K/(T*s+1)`.

Tap nodes to set the input and output ports. Select **Done**, then **Solve**. In a MIMO result, rows correspond to outputs and columns to inputs. Select a channel to copy its LaTeX expression.

## Save, import and export

- **Models** contains 40 built-in examples. Use **Save current** to keep your model and layout on this device.
- **Export CSV** writes one row per branch. The first three columns are `start,end,gain`. **Import CSV** lets you check the ports before loading the diagram.
- **Import YAML style** previews a theme before you save it. Try [Ocean](themes/Mason-Ocean.yaml), [Paper](themes/Mason-Paper.yaml) or [port labels only](themes/Mason-Textbook.yaml).
- **Export figure** opens the layout preview. Set the print width, move labels and choose **Save figure**. SVG and PDF preserve formula outlines. PNG supports 300 or 600 dpi.

## Installation and updates

Use Android 8 or later, ARM64 and a recent Android System WebView. A locally signed production APK ends in `-international-arm64.apk`. Preview builds end in `-international-preview-arm64.apk`. The preview keeps the 0.16.0 preview package ID. Android requires the same signing certificate for in-place updates. Back up important models before upgrading.

International and Preview have separate app storage. To move a model, export CSV, import it into the other app, confirm ports and save the model. Keep the original app for layouts, preferences and other data outside the CSV.

Open the circular arrow in the editor and tap **Check for updates** to query GitHub. Automatic checks are optional. Future checks filter by channel, architecture and release tag. Upgrading from 0.16.0 to 0.17.0 requires a manual install.

## Build and sign

With JDK 17, Python 3.12, Android SDK 36 and Build Tools 35.0.0 installed, run from the `android` directory.

```sh
./gradlew :app:assembleRelease -PmasonInternational -PmasonAbi=arm64-v8a
```

The unsigned APK is in `app/build/outputs/apk/release/`. Rename it to `MasonSolver-0.17.0-international-arm64-unsigned.apk` for this version. [Sign locally](tools/README.en.md) before distributing. To build a preview instead, add `-PmasonPreview` and use the original preview signing key. Do not use the preview key for production.
