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
    private String pendingCsv;
    private static final int THEME_LIMIT = 16 * 1024;
    private static final int CSV_LIMIT = 256 * 1024;
    private boolean picking;
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();
    private static final ExecutorService UPDATES = Executors.newSingleThreadExecutor();
    private boolean checking;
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
        draft = getSharedPreferences("draft", MODE_PRIVATE);
        if (state != null) pendingCsv = state.getString("pendingCsv");
        picking = pendingCsv != null;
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
            .replace("<script src=\"diagram.js\"></script>", "<script>" + asset("diagram.js") + "</script>")
            .replace("<script src=\"colors.js\"></script>", "<script>" + asset("colors.js") + "</script>")
            .replace("<script src=\"sketch.js\"></script>", "<script>" + asset("sketch.js") + "</script>")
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
        int flags = darkTheme() ? 0 :
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        if (expanded) flags |= View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN;
        return flags;
    }

    private void applyTheme() {
        if (page == null) return;
        boolean dark = darkTheme();
        int paper = dark ? Color.rgb(14, 24, 28) : Color.rgb(245, 247, 250);
        root.setBackgroundColor(paper);
        page.setBackgroundColor(paper);
        getWindow().setStatusBarColor(paper);
        getWindow().setNavigationBarColor(dark ? Color.rgb(24, 38, 43) : Color.WHITE);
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
                UpdateClient.Release found = UpdateClient.fetch();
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
            Toast.makeText(this, "没有可打开此链接的浏览器", Toast.LENGTH_LONG).show();
        }
    }

    private boolean expanded;
    // Registered only while the diagram is open, so normal Back still belongs to Android.
    private final class DiagramBack implements android.window.OnBackInvokedCallback {
        @Override public void onBackInvoked() { closeDiagram(); }
    }
    private DiagramBack diagramBack;

    private void closeDiagram() {
        if (page != null) page.evaluateJavascript("window.closeDiagram()", null);
    }

    @Override public void onBackPressed() {
        if (expanded) closeDiagram();
        else super.onBackPressed();
    }

    private void expandDiagram(boolean open) {
        if (page == null || expanded == open) return;
        expanded = open;
        if (Build.VERSION.SDK_INT >= 33) {
            if (open) {
                diagramBack = new DiagramBack();
                getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                        android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, diagramBack);
            } else {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(diagramBack);
                diagramBack = null;
            }
        }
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
            documentResult(request, "error", "请等待当前操作完成", "");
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
            documentResult(request, "error", "无法打开系统文件选择器", "");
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
                    exportResult(result.getString("error"));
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
                        exportResult("无法打开系统保存窗口");
                    }
                });
            } catch (org.json.JSONException | RuntimeException | LinkageError ex) {
                exportResult("生成 CSV 失败，" + ex.getMessage());
            }
        });
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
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
                        if (stream == null) throw new IOException("无法写入目标文件");
                        stream.write(csv.getBytes(StandardCharsets.UTF_8));
                    }
                    exportResult("已导出 CSV");
                } catch (IOException | RuntimeException ex) {
                    exportResult("保存 CSV 失败，" + ex.getMessage());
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
                String name = "本地 " + kind;
                try (Cursor c = getContentResolver().query(uri,
                        new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
                } catch (RuntimeException ignored) { /* display name is optional */ }
                try (InputStream in = getContentResolver().openInputStream(uri);
                     ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                    if (in == null) throw new IOException("无法读取文件");
                    byte[] buffer = new byte[8192];
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                        if (out.size() + n > limit) throw new IOException(kind + " 超过 " + limit / 1024 + " KiB");
                        out.write(buffer, 0, n);
                    }
                    if (!Python.isStarted()) Python.start(new AndroidPlatform(getApplicationContext()));
                    String parsed = Python.getInstance().getModule(theme ? "theme" : "bridge").callAttr(
                            theme ? "import_theme" : "import_csv",
                            Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)).toString();
                    documentResult(request, "parsed", parsed, name);
                }
            } catch (IOException | RuntimeException | LinkageError ex) {
                documentResult(request, "error", "读取 " + kind + " 失败：" + ex.getMessage(), "");
            } finally {
                runOnUiThread(() -> picking = false);
            }
        });
    }

    private final class Local {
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
        @JavascriptInterface public String restore() { return draft.getString("graph", ""); }
        @JavascriptInterface public void save(String json) {
            if (json.length() <= 32000) draft.edit().putString("graph", json).apply();
        }
        @JavascriptInterface public void copy(String text) {
            runOnUiThread(() -> {
                ClipboardManager cb = getSystemService(ClipboardManager.class);
                cb.setPrimaryClip(ClipData.newPlainText("Mason", text));
                if (android.os.Build.VERSION.SDK_INT < 33)
                    Toast.makeText(MainActivity.this, "已复制", Toast.LENGTH_SHORT).show();
            });
        }
        @JavascriptInterface public void solve(String json) {
            if (!busy.compareAndSet(false, true)) return;
            WORKER.execute(() -> {
                try {
                    if (!Python.isStarted())
                        Python.start(new AndroidPlatform(getApplicationContext()));
                    deliver(Python.getInstance().getModule("bridge").callAttr("solve", json).toString());
                } catch (RuntimeException | LinkageError e) {
                    android.util.Log.e("Mason", "Local solver", e);
                    deliver("{\"error\":" + JSONObject.quote("本地计算失败，" + e.getMessage()) + "}");
                }
            });
        }
    }

    private void deliver(String json) {
        runOnUiThread(() -> {
            busy.set(false);
            if (page != null) page.evaluateJavascript(
                "window.receive(JSON.parse(" + JSONObject.quote(json) + "))", null);
        });
    }

    @Override protected void onDestroy() {
        if (expanded) expandDiagram(false);
        page.removeJavascriptInterface("Mason");
        page.destroy();
        page = null;
        super.onDestroy();
    }
}
