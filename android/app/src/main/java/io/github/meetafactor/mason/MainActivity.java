package io.github.meetafactor.mason;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.SharedPreferences;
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
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();
    private static final ExecutorService UPDATES = Executors.newSingleThreadExecutor();
    private boolean checking;
    private UpdateClient.Release pending;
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
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(245, 247, 250));
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        getWindow().setStatusBarColor(Color.rgb(245, 247, 250));
        getWindow().setNavigationBarColor(Color.WHITE);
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
            .replace("<script src=\"app.js\"></script>", "<script>" + asset("app.js") + "</script>");
        page.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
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
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            if (open) flags |= View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN;
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
    }

    private final class Local {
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
