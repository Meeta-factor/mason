package io.github.meetafactor.mason;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.database.Cursor;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.net.Uri;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.os.Build;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import com.chaquo.python.Python;
import com.chaquo.python.android.AndroidPlatform;
import org.json.JSONObject;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public final class MainActivity extends Activity {
    private static final int OPEN_CSV = 72;
    private static final int OPEN_THEME = 73;
    private static final int SAVE_CSV = 74;
    private static final int SAVE_FIGURE = 75;
    private File pendingFigure;
    private String pendingCsv;
    private static final int THEME_LIMIT = 16 * 1024;
    private static final int CSV_LIMIT = 256 * 1024;
    private boolean picking;
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    // Animate once per process. Restoring a document picker must go straight to the editor.
    private static final AtomicBoolean FIRST_START = new AtomicBoolean(true);
    private volatile boolean launching;
    private boolean restoreActivity;
    private boolean homeBack;
    private final AtomicBoolean busy = new AtomicBoolean();
    private static final ExecutorService UPDATES = Executors.newSingleThreadExecutor();
    private boolean checking;
    private static final UpdateClient.Channel CHANNEL = !BuildConfig.INTERNATIONAL
            ? UpdateClient.Channel.LEGACY : BuildConfig.PREVIEW
            ? UpdateClient.Channel.PREVIEW : UpdateClient.Channel.INTERNATIONAL;
    private UpdateClient.Release pending;
    private FrameLayout root;
    private WebView page;
    private SharedPreferences draft;

    private String asset(String name) {
        try (InputStream in = getAssets().open(name);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @SuppressLint({"SetJavaScriptEnabled", "NewApi"})
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        restoreActivity = state != null;
        launching = FIRST_START.getAndSet(false) && state == null
                && android.animation.ValueAnimator.areAnimatorsEnabled();
        draft = getSharedPreferences("draft", MODE_PRIVATE);
        if (state != null) pendingCsv = state.getString("pendingCsv");
        String name = state == null ? null : state.getString("pendingFigure");
        if (name != null && name.matches("mason-figure-[0-9]+[.]tmp"))
            pendingFigure = new File(getCacheDir(), name);
        picking = pendingCsv != null || pendingFigure != null;
        root = new FrameLayout(this);
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets sys = insets.getInsets(
                    android.view.WindowInsets.Type.systemBars() |
                    android.view.WindowInsets.Type.displayCutout() |
                    android.view.WindowInsets.Type.ime());
                v.setPadding(sys.left, sys.top, sys.right, sys.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
        }
        page = new WebView(this);
        root.addView(page);
        setContentView(root);
        applyTheme();
        if (launching) root.postDelayed(this::endLaunch, 3500);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return true;
            }
        });
        page.addJavascriptInterface(new Local(), "Mason");
        String html = asset("index.html")
            .replace("<!-- katex-css -->", "<style>" + asset("katex.css") + "</style>")
            .replace("<!-- katex-js -->", "<script>" + asset("katex.js") + "</script>")
            .replace("<link rel=\"stylesheet\" href=\"style.css\">", "<style>" + asset("style.css") + "</style>")
            .replace("<script src=\"locale.js\"></script>", "<script>" + asset("locale.js") + "</script>")
            .replace("<script src=\"diagram.js\"></script>", "<script>" + asset("diagram.js") + "</script>")
            .replace("<script src=\"colors.js\"></script>", "<script>" + asset("colors.js") + "</script>")
            .replace("<script src=\"sketch.js\"></script>", "<script>" + asset("sketch.js") + "</script>")
            .replace("<script src=\"figure.js\"></script>", "<script>" + asset("figure.js") + "</script>")
            .replace("<script src=\"library.js\"></script>", "<script>" + asset("library.js") + "</script>")
            .replace("<script src=\"tutorial.js\"></script>", "<script>" + asset("tutorial.js") + "</script>")
            .replace("<script src=\"app.js\"></script>", "<script>" + asset("app.js") + "</script>");
        page.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    private boolean systemDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
    }

    private boolean darkTheme() {
        String mode = draft.getString("theme", "system");
        return "dark".equals(mode) || ("system".equals(mode) && systemDark());
    }

    private int legacyBarFlags() {
        int flags = launching || darkTheme() ? 0 :
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        if (expanded) flags |= View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN;
        return flags;
    }

    private void endLaunch() {
        if (!launching) return;
        launching = false;
        applyTheme();
    }

    private void applyTheme() {
        if (page == null) return;
        boolean dark = launching || darkTheme();
        int paper = launching ? getColor(R.color.launch_navy)
                : dark ? Color.rgb(14, 18, 28) : Color.rgb(244, 246, 250);
        root.setBackgroundColor(paper);
        page.setBackgroundColor(paper);
        getWindow().setStatusBarColor(paper);
        getWindow().setNavigationBarColor(launching ? paper : dark ? Color.rgb(25, 30, 42) : Color.WHITE);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (bars != null) bars.setSystemBarsAppearance(dark ? 0 : light, light);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(legacyBarFlags());
        }
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (page == null) return;
        applyTheme();
        page.evaluateJavascript("window.syncTheme && window.syncTheme()", null);
    }

    // All UI and pending-release state is confined to the main thread.
    private void checkUpdates(boolean manual) {
        if (page == null || checking) return;
        long now = System.currentTimeMillis();
        if (!manual && !UpdateClient.due(draft.getBoolean("autoUpdate", false),
                draft.getLong("lastAuto", 0), now)) return;
        if (!manual) draft.edit().putLong("lastAuto", now).apply();
        checking = true;
        pending = null;
        notifyUpdate("checking", "");
        UPDATES.execute(() -> {
            try {
                UpdateClient.Release found = UpdateClient.fetch(CHANNEL);
                runOnUiThread(() -> {
                    checking = false;
                    if (found == null) notifyUpdate("empty", "");
                    else if (UpdateClient.newer(found.version, BuildConfig.VERSION_NAME)) {
                        pending = found;
                        notifyUpdate("available", found.version);
                    } else notifyUpdate("current", "");
                });
            } catch (IOException | org.json.JSONException | RuntimeException ex) {
                runOnUiThread(() -> {
                    checking = false;
                    String reason = ex.getMessage();
                    notifyUpdate("HTTP 403".equals(reason) || "HTTP 429".equals(reason)
                            ? "limited" : "error", "");
                });
            }
        });
    }

    private void notifyUpdate(String state, String version) {
        if (page != null) page.evaluateJavascript("window.updateStatus(" +
                JSONObject.quote(state) + "," + JSONObject.quote(version) + ")", null);
    }

    private void openRelease(boolean download) {
        if (page == null || (download && pending == null)) return;
        String url = download ? pending.download : UpdateClient.PAGE;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))
                    .addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(this, message("没有可打开此链接的浏览器", "No browser available to open this link.", "リンクを開けるブラウザがありません。"), Toast.LENGTH_LONG).show();
        }
    }

    private boolean expanded;
    private boolean libraryVisible;
    private final class DiagramBack implements android.window.OnBackInvokedCallback {
        @Override public void onBackInvoked() { closeDiagram(); }
    }
    private DiagramBack diagramBack;

    private void closeDiagram() {
        if (page != null) page.evaluateJavascript(libraryVisible ? "window.closeLibrary()" :
                homeBack ? "window.backFromWelcome()" : "window.closeDiagram()", null);
    }

    @Override public void onBackPressed() {
        if (expanded || libraryVisible || homeBack) closeDiagram();
        else super.onBackPressed();
    }

    private void updateBackHandler() {
        if (Build.VERSION.SDK_INT >= 33) {
            if ((libraryVisible || expanded || homeBack) && diagramBack == null) {
                diagramBack = new DiagramBack();
                getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                        android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, diagramBack);
            } else if (!libraryVisible && !expanded && !homeBack && diagramBack != null) {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(diagramBack);
                diagramBack = null;
            }
        }
    }

    private void expandDiagram(boolean open) {
        if (page == null || expanded == open) return;
        expanded = open;
        updateBackHandler();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            if (open) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
            } else {
                bars.show(WindowInsets.Type.systemBars());
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_BARS_BY_TOUCH);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(legacyBarFlags());
        }
    }

    private void chooseDocument(int request) {
        if (picking || busy.get()) {
            documentResult(request, "error", message("请等待当前操作完成", "Wait for the current task to finish.", "処理が終わるまでお待ちください。"), "");
            return;
        }
        try {
            // Some file providers label CSV or YAML as text/plain or octet-stream.
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            picking = true;
            startActivityForResult(intent, request);
        } catch (ActivityNotFoundException | SecurityException ex) {
            picking = false;
            documentResult(request, "error", message("无法打开系统文件选择器", "Could not open the file picker.", "ファイル選択画面を開けません。"), "");
        }
    }

    private void documentResult(int request, String state, String payload, String filename) {
        runOnUiThread(() -> {
            String callback = request == OPEN_THEME ? "window.themeResult" : "window.csvResult";
            if (page != null) page.evaluateJavascript(callback + "(" +
                    JSONObject.quote(state) + "," + JSONObject.quote(payload) + "," +
                    JSONObject.quote(filename) + ")", null);
        });
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (pendingFigure != null) state.putString("pendingFigure", pendingFigure.getName());
        if (pendingCsv != null) state.putString("pendingCsv", pendingCsv);
    }

    private void exportResult(String message) {
        runOnUiThread(() -> {
            pendingCsv = null;
            picking = false;
            if (page != null) {
                page.evaluateJavascript("window.exportFinished && window.exportFinished()", null);
                if (!message.isEmpty()) Toast.makeText(this, message, Toast.LENGTH_LONG).show();
            }
        });
    }

    private void createCsv(String model) {
        if (picking || busy.get()) {
            if (page != null) page.evaluateJavascript("window.exportFinished()", null);
            return;
        }
        picking = true;
        WORKER.execute(() -> {
            try {
                if (!Python.isStarted()) Python.start(new AndroidPlatform(getApplicationContext()));
                JSONObject result = new JSONObject(Python.getInstance().getModule("bridge")
                        .callAttr("export_csv", model).toString());
                if (result.has("error")) {
                    String error = result.getString("error");
                    exportResult("");
                    runOnUiThread(() -> {
                        if (page != null) page.evaluateJavascript("fail(" + JSONObject.quote(error) + ")", null);
                    });
                    return;
                }
                String csv = result.getString("csv");
                runOnUiThread(() -> {
                    if (page == null) return;
                    pendingCsv = csv;
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE).setType("text/csv")
                                .putExtra(Intent.EXTRA_TITLE, "Mason.csv"), SAVE_CSV);
                    } catch (RuntimeException ex) {
                        exportResult(message("无法打开系统保存窗口", "Could not open the save dialog.", "保存画面を開けません。"));
                    }
                });
            } catch (org.json.JSONException | RuntimeException | LinkageError ex) {
                exportResult(message("生成 CSV 失败，", "Could not create CSV: ", "CSV を作成できません：") + ex.getMessage());
            }
        });
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == SAVE_FIGURE) {
            if (result == RESULT_OK && data != null && data.getData() != null)
                writeFigure(data.getData());
            else figureDone("cancel");
            return;
        }
        if (request == SAVE_CSV) {
            String csv = pendingCsv;
            if (result != RESULT_OK || data == null || data.getData() == null || csv == null) {
                exportResult("");
                return;
            }
            Uri destination = data.getData();
            WORKER.execute(() -> {
                try {
                    try (OutputStream stream = getContentResolver().openOutputStream(destination, "wt")) {
                        if (stream == null) throw new IOException(message("无法写入目标文件", "Could not write to the selected file.", "指定のファイルに書き込めません。"));
                        stream.write(csv.getBytes(StandardCharsets.UTF_8));
                    }
                    exportResult(message("已导出 CSV", "CSV exported", "CSV を出力しました"));
                } catch (IOException | RuntimeException ex) {
                    exportResult(message("保存 CSV 失败，", "Could not save CSV: ", "CSV を保存できません：") + ex.getMessage());
                }
            });
            return;
        }
        if (request != OPEN_CSV && request != OPEN_THEME) return;
        boolean theme = request == OPEN_THEME;
        int limit = theme ? THEME_LIMIT : CSV_LIMIT;
        String kind = theme ? "YAML" : "CSV";
        if (result != RESULT_OK || data == null || data.getData() == null) {
            picking = false;
            documentResult(request, "cancel", "", "");
            return;
        }
        Uri uri = data.getData();
        WORKER.execute(() -> {
            try {
                String name = message("本地 ", "Local ", "端末内の ") + kind;
                try (Cursor c = getContentResolver().query(uri,
                        new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
                } catch (RuntimeException ignored) { /* display name is optional */ }
                try (InputStream in = getContentResolver().openInputStream(uri);
                     ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                    if (in == null) throw new IOException(message("无法读取文件", "Could not read file.", "ファイルを読み込めません。"));
                    byte[] buffer = new byte[8192];
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                        if (out.size() + n > limit) throw new IOException(kind + message(" 超过 ", " exceeds ", " のサイズ上限は ") + limit / 1024 + " KiB");
                        out.write(buffer, 0, n);
                    }
                    if (!Python.isStarted()) Python.start(new AndroidPlatform(getApplicationContext()));
                    String parsed = Python.getInstance().getModule(theme ? "theme" : "bridge").callAttr(
                            theme ? "import_theme" : "import_csv",
                            Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)).toString();
                    documentResult(request, "parsed", parsed, name);
                }
            } catch (IOException | RuntimeException | LinkageError ex) {
                documentResult(request, "error", message("读取 " + kind + " 失败：", "Could not read " + kind + ": ", kind + " を読み込めません：") + ex.getMessage(), "");
            } finally {
                runOnUiThread(() -> picking = false);
            }
        });
    }

    // User-selected document destinations only. Keep the large payload out
    // of savedInstanceState so a system picker cannot overflow the Binder limit.
    private void figureDone(String state) {
        runOnUiThread(() -> {
            if (pendingFigure != null) pendingFigure.delete();
            pendingFigure = null;
            picking = false;
            notifyFigure(state);
        });
    }

    private void notifyFigure(String state) {
        if (page != null) page.evaluateJavascript(
                "window.figureFinished(" + JSONObject.quote(state) + ")", null);
    }

    private void saveFigureDocument(String format, String encoded) {
        if (page == null) return;
        if (picking || busy.get() || encoded == null || encoded.length() > 16 * 1024 * 1024) {
            notifyFigure("error");
            return;
        }
        final String mime;
        if ("svg".equals(format)) mime = "image/svg+xml";
        else if ("png".equals(format)) mime = "image/png";
        else if ("pdf".equals(format)) mime = "application/pdf";
        else { notifyFigure("error"); return; }
        picking = true;
        WORKER.execute(() -> {
            File file = null;
            try {
                file = File.createTempFile("mason-figure-", ".tmp", getCacheDir());
                try (OutputStream out = new FileOutputStream(file)) {
                    out.write(Base64.decode(encoded, Base64.NO_WRAP));
                }
                final File ready = file;
                runOnUiThread(() -> {
                    if (page == null || isFinishing() || isDestroyed()) {
                        ready.delete();
                        return;
                    }
                    pendingFigure = ready;
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                                .addCategory(Intent.CATEGORY_OPENABLE).setType(mime)
                                .putExtra(Intent.EXTRA_TITLE, "Mason-Figure." + format), SAVE_FIGURE);
                    } catch (RuntimeException e) {
                        figureDone("error");
                    }
                });
            } catch (IOException | RuntimeException e) {
                if (file != null) file.delete();
                figureDone("error");
            }
        });
    }

    private void writeFigure(Uri target) {
        final File source = pendingFigure;
        if (source == null) { figureDone("error"); return; }
        WORKER.execute(() -> {
            try (InputStream in = new FileInputStream(source);
                 OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                if (out == null) throw new IOException();
                byte[] buffer = new byte[16384];
                int count;
                while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
            } catch (IOException | RuntimeException ex) {
                figureDone("error");
                return;
            }
            figureDone("saved");
        });
    }

    // Android supplies outlines for CJK node names missing from the math fonts.
    private static String systemGlyph(String text) {
        if (text == null || text.length() != 1) return "[]";
        android.graphics.Paint paint = new android.graphics.Paint();
        paint.setTextSize(1000);
        if (!paint.hasGlyph(text)) return "[]";
        android.graphics.Path path = new android.graphics.Path();
        paint.getTextPath(text, 0, 1, 0, 0, path);
        if (path.isEmpty()) return "[]";
        float[] points = path.approximate(0.6f);
        StringBuilder ops = new StringBuilder("[");
        for (int i = 0; i < points.length; i += 3) {
            boolean move = i == 0 || points[i] == points[i - 3];
            if (i != 0) ops.append(',');
            ops.append(move ? "[\"M\"," : "[\"L\",")
                    .append(Math.round(points[i+1])).append(',')
                    .append(Math.round(points[i+2])).append(']');
        }
        return ops.append(']').toString();
    }

    private String systemLanguage() {
        return getResources().getConfiguration().getLocales().get(0).getLanguage();
    }

    private String message(String zh, String en, String ja) {
        String mode = draft.getString("language", "system");
        String lang = "system".equals(mode) ? systemLanguage() : mode;
        return "zh".equals(lang) ? zh : "ja".equals(lang) ? ja : en;
    }

    private final class Local {
        @JavascriptInterface public boolean introSeen() {
            return draft.getBoolean("introSeen", false);
        }
        @JavascriptInterface public void finishIntro() {
            draft.edit().putBoolean("introSeen", true).apply();
        }
        @JavascriptInterface public String tutorialStatus() {
            return draft.getString("tutorial", "");
        }
        @JavascriptInterface public void setTutorialStatus(String value) {
            if ("completed".equals(value) || "skipped".equals(value))
                draft.edit().putString("tutorial", value).apply();
        }
        @JavascriptInterface public boolean showWelcome() {
            return !restoreActivity && !skipWelcome();
        }
        @JavascriptInterface public boolean skipWelcome() {
            return draft.getBoolean("skipWelcome", false);
        }
        @JavascriptInterface public void setSkipWelcome(boolean skip) {
            draft.edit().putBoolean("skipWelcome", skip).apply();
        }
        @JavascriptInterface public void homeBackEnabled(boolean enabled) {
            runOnUiThread(() -> {
                if (page == null) return;
                homeBack = enabled;
                updateBackHandler();
            });
        }
        @JavascriptInterface public boolean animateLaunch() { return launching; }
        @JavascriptInterface public void finishLaunch() { runOnUiThread(MainActivity.this::endLaunch); }
        @JavascriptInterface public String figureFonts() { return asset("outlines.json"); }
        @JavascriptInterface public String figureGlyph(String ch) { return systemGlyph(ch); }
        @JavascriptInterface public void saveFigure(String format, String encoded) {
            runOnUiThread(() -> saveFigureDocument(format, encoded));
        }

        @JavascriptInterface public String language() { return draft.getString("language", "system"); }
        @JavascriptInterface public String systemLanguage() { return MainActivity.this.systemLanguage(); }
        @JavascriptInterface public void setLanguage(String mode) {
            if ("system".equals(mode) || "zh".equals(mode) || "en".equals(mode) || "ja".equals(mode))
                draft.edit().putString("language", mode).apply();
        }

        @JavascriptInterface public String colors() {
            return draft.getString("colors", "{}");
        }
        @JavascriptInterface public void setColors(String json) {
            if (json != null && json.length() <= 256) draft.edit().putString("colors", json).apply();
        }
        @JavascriptInterface public String theme() { return draft.getString("theme", "system"); }
        @JavascriptInterface public boolean isDark() { return darkTheme(); }
        @JavascriptInterface public void setTheme(String mode) {
            if (!"system".equals(mode) && !"light".equals(mode) && !"dark".equals(mode)) return;
            draft.edit().putString("theme", mode).apply();
            runOnUiThread(MainActivity.this::applyTheme);
        }

        @JavascriptInterface public void exportCsv(String model) {
            runOnUiThread(() -> createCsv(model));
        }
        @JavascriptInterface public void chooseCsv() {
            runOnUiThread(() -> chooseDocument(OPEN_CSV));
        }
        @JavascriptInterface public void chooseTheme() {
            runOnUiThread(() -> chooseDocument(OPEN_THEME));
        }
        @JavascriptInterface public void expandDiagram(boolean open) {
            runOnUiThread(() -> MainActivity.this.expandDiagram(open));
        }
        @JavascriptInterface public String examples() { return asset("examples.json"); }
        @JavascriptInterface public String edition() { return CHANNEL.name(); }
        @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
        @JavascriptInterface public boolean autoUpdate() { return draft.getBoolean("autoUpdate", false); }
        @JavascriptInterface public void setAutoUpdate(boolean enabled) {
            draft.edit().putBoolean("autoUpdate", enabled).apply();
        }
        @JavascriptInterface public void check(boolean manual) {
            runOnUiThread(() -> checkUpdates(manual));
        }
        @JavascriptInterface public void openUpdates(boolean download) {
            runOnUiThread(() -> openRelease(download));
        }
        // Separate the named snapshots from the frequently updated working draft.
        @JavascriptInterface public String modelLibrary() {
            return getSharedPreferences("models", MODE_PRIVATE).getString("collection", "");
        }
        @JavascriptInterface public boolean saveModelLibrary(String json) {
            if (json == null || json.length() > 4 * 1024 * 1024) return false;
            return getSharedPreferences("models", MODE_PRIVATE).edit()
                    .putString("collection", json).commit();
        }
        @JavascriptInterface public void libraryOpen(boolean open) {
            runOnUiThread(() -> {
                libraryVisible = open;
                updateBackHandler();
            });
        }
        @JavascriptInterface public String restore() { return draft.getString("graph", ""); }
        @JavascriptInterface public void save(String json) {
            if (json.length() <= 32000) draft.edit().putString("graph", json).apply();
        }
        @JavascriptInterface public void copy(String text) {
            runOnUiThread(() -> {
                ClipboardManager cb = getSystemService(ClipboardManager.class);
                cb.setPrimaryClip(ClipData.newPlainText("Mason", text));
                if (android.os.Build.VERSION.SDK_INT < 33)
                    Toast.makeText(MainActivity.this, message("已复制", "Copied", "コピーしました"), Toast.LENGTH_SHORT).show();
            });
        }
        @JavascriptInterface public void solve(String json) {
            if (busy.compareAndSet(false, true)) enqueueSolve(json, 0);
        }
        @JavascriptInterface public void solveLesson(String json, int request) {
            if (request > 0) enqueueSolve(json, request);
        }
    }

    // Both editors use the same Python engine. Lesson replies are tagged so a
    // late result cannot replace the working graph after leaving the tutorial.
    private void enqueueSolve(String json, int lesson) {
        WORKER.execute(() -> {
            try {
                if (!Python.isStarted())
                    Python.start(new AndroidPlatform(getApplicationContext()));
                deliver(Python.getInstance().getModule("bridge").callAttr("solve", json).toString(), lesson);
            } catch (RuntimeException | LinkageError e) {
                android.util.Log.e("Mason", "Local solver", e);
                String cause = message("本地计算失败，", "Local calculation failed: ", "端末での計算に失敗しました：");
                deliver("{\"error\":" + JSONObject.quote(cause + e.getMessage()) + "}", lesson);
            }
        });
    }

    private void deliver(String json, int lesson) {
        runOnUiThread(() -> {
            if (lesson == 0) busy.set(false);
            String fn = lesson == 0 ? "window.receive(" : "window.receiveLesson(" + lesson + ",";
            if (page != null) page.evaluateJavascript(
                fn + "JSON.parse(" + JSONObject.quote(json) + "))", null);
        });
    }

    @Override protected void onDestroy() {
        homeBack = false;
        libraryVisible = false;
        if (expanded) expandDiagram(false);
        else updateBackHandler();
        page.removeJavascriptInterface("Mason");
        page.destroy();
        page = null;
        super.onDestroy();
    }
}
