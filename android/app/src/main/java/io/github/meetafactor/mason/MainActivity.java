package io.github.meetafactor.mason;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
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
            .replace("<script src=\"app.js\"></script>", "<script>" + asset("app.js") + "</script>");
        page.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    private final class Local {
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
        page.removeJavascriptInterface("Mason");
        page.destroy();
        page = null;
        super.onDestroy();
    }
}
