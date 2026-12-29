package io.github.meetafactor.mason;

import static io.github.meetafactor.mason.UpdateClient.Channel.*;
import org.json.JSONArray;
import org.json.JSONObject;

/** Desktop smoke test with org.json on the classpath. No Android device required. */
public final class UpdateChecks {
    private static void expect(boolean result, String name) {
        if (!result) throw new AssertionError(name);
    }

    private static JSONObject release(String version, String suffix) throws Exception {
        String tag = "android-v" + version;
        String name = "MasonSolver-" + version + "-" + suffix + ".apk";
        JSONObject asset = new JSONObject().put("name", name).put("state","uploaded")
            .put("size", 42).put("browser_download_url", UpdateClient.PAGE + "/download/" + tag + "/" + name);
        return new JSONObject().put("draft",false).put("prerelease",false)
            .put("tag_name",tag).put("assets", new JSONArray().put(asset));
    }

    public static void main(String[] args) throws Exception {
        expect(!UpdateClient.due(false, 0, 1), "default offline");
        expect(UpdateClient.due(true, 0, 1), "first opt-in");
        expect(!UpdateClient.due(true, 10, UpdateClient.DAY+9), "throttled");
        expect(UpdateClient.due(true, 10, UpdateClient.DAY+10), "new day");
        expect(UpdateClient.select("[]", LEGACY)==null,"no public releases");
        expect(UpdateClient.newer("0.10.0","0.9.9"), "numeric order");
        expect(!UpdateClient.newer("0.3.0","0.3.0"), "same");
        expect(!UpdateClient.newer("0.9.0","1.0.0"), "older");
        JSONArray feed = new JSONArray()
            .put(release("9.0.0","arm64").put("draft",true))
            .put(release("8.0.0","arm64").put("prerelease",true))
            .put(release("7.0.0","x86_64"))
            .put(release("6.0.0","arm64").put("tag_name","v6.0.0"));
        JSONObject external = release("5.0.0","arm64");
        external.getJSONArray("assets").getJSONObject(0).put("browser_download_url","https://example.com/bad.apk");
        feed.put(external);
        expect(UpdateClient.select(feed.toString(), LEGACY)==null,"reject incompatible releases and redirects");
        feed.put(release("0.10.0","arm64-debug")).put(release("0.9.0","arm64"));
        UpdateClient.Release best = UpdateClient.select(feed.toString(), LEGACY);
        expect(best.version.equals("0.10.0"), "highest eligible version");
        expect(best.download.equals(UpdateClient.PAGE + "/download/android-v0.10.0/MasonSolver-0.10.0-arm64-debug.apk"), "download");
        feed.put(release("5.2.0","international-arm64-debug"))
            .put(release("5.3.0","international-arm64-unsigned"));
        expect(UpdateClient.select(feed.toString(), INTERNATIONAL) == null, "no debug/unsigned/legacy");
        feed.put(release("1.1.0","international-preview-arm64"))
            .put(release("1.0.0","international-arm64"));
        expect(UpdateClient.select(feed.toString(), PREVIEW).version.equals("1.1.0"), "preview only");
        expect(UpdateClient.select(feed.toString(), INTERNATIONAL).version.equals("1.0.0"), "stable only");
        expect(UpdateClient.select(feed.toString(), LEGACY).version.equals("0.10.0"), "legacy only");
        System.out.println("Update checks passed");
        if (args.length > 0 && args[0].equals("--live")) {
            UpdateClient.Release result = UpdateClient.fetch(LEGACY);
            System.out.println(result == null ? "No compatible public release" : result.download);
        }
    }
}
