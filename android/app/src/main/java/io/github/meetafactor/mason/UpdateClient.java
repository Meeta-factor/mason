package io.github.meetafactor.mason;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Read-only discovery. Never use a server-provided URL to launch an intent. */
final class UpdateClient {
    static final String REPO = "Meeta-factor/mason";
    static final String PAGE = "https://github.com/" + REPO + "/releases";
    static final String API = "https://api.github.com/repos/" + REPO + "/releases?per_page=100";
    static final long DAY = 86_400_000L;
    private static final Pattern TAG = Pattern.compile(
        "android-v([0-9]{1,8}\\.[0-9]{1,8}\\.[0-9]{1,8})");
    private static final int MAX_BYTES = 2 * 1024 * 1024;

    enum Channel {
        LEGACY("arm64"), PREVIEW("international-preview-arm64"), INTERNATIONAL("international-arm64");
        final String suffix;
        Channel(String suffix) { this.suffix = suffix; }
    }

    static final class Release {
        final String version;
        final String download;
        Release(String version, String filename) {
            this.version = version;
            this.download = PAGE + "/download/android-v" + version + "/" + filename;
        }
    }

    static boolean due(boolean enabled, long last, long now) {
        return enabled && (last == 0 || now < last || now - last >= DAY);
    }

    static boolean newer(String candidate, String installed) {
        String[] a = candidate.split("\\."), b = installed.split("\\.");
        for (int i = 0; i < 3; i++) {
            int cmp = Integer.compare(Integer.parseInt(a[i]), Integer.parseInt(b[i]));
            if (cmp != 0) return cmp > 0;
        }
        return false;
    }

    static Release select(String body, Channel channel) throws JSONException {
        JSONArray releases = new JSONArray(body);
        Release best = null;
        for (int i = 0; i < releases.length(); i++) {
            JSONObject release = releases.getJSONObject(i);
            if (release.optBoolean("draft", true) || release.optBoolean("prerelease", true)) continue;
            Matcher tag = TAG.matcher(release.optString("tag_name"));
            if (!tag.matches()) continue;
            String version = tag.group(1);
            if (best != null && !newer(version, best.version)) continue;
            JSONArray assets = release.optJSONArray("assets");
            if (assets == null) continue;
            String prefix = "MasonSolver-" + version + "-" + channel.suffix;
            for (int j = 0; j < assets.length(); j++) {
                JSONObject item = assets.getJSONObject(j);
                String name = item.optString("name");
                if (!"uploaded".equals(item.optString("state")) || item.optLong("size",0) <= 0)
                    continue;
                if (!name.equals(prefix + ".apk") &&
                        !(channel == Channel.LEGACY && name.equals(prefix + "-debug.apk"))) continue;
                Release candidate = new Release(version, name);
                if (!candidate.download.equals(item.optString("browser_download_url"))) continue;
                best = candidate;
                if (name.equals(prefix + ".apk")) break;
            }
        }
        return best;
    }

    static Release fetch(Channel channel) throws IOException, JSONException {
        HttpURLConnection conn = (HttpURLConnection) new URL(API).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        conn.setConnectTimeout(6000);
        conn.setReadTimeout(9000);
        conn.setRequestProperty("Accept", "application/vnd.github+json");
        conn.setRequestProperty("User-Agent", "MasonSolver-Android");
        try {
            int status = conn.getResponseCode();
            if (status != 200) throw new IOException("HTTP " + status);
            try (InputStream in = conn.getInputStream();
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] data = new byte[8192];
                int count;
                while ((count = in.read(data)) != -1) {
                    if (out.size() + count > MAX_BYTES) throw new IOException("Response too large");
                    out.write(data, 0, count);
                }
                return select(out.toString(StandardCharsets.UTF_8.name()), channel);
            }
        } finally {
            conn.disconnect();
        }
    }

    private UpdateClient() {}
}
