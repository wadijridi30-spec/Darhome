package tn.dari.home;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.content.BroadcastReceiver;
import android.content.ComponentCallbacks2;
import android.content.Context;
import android.content.IntentFilter;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Dar Accueil — a light TV home screen.
 * The interface lives in assets/ (index.html opens the chosen style); this class hosts it in a WebView
 * and gives it a small bridge ("DarTV") to list, draw and open the installed apps.
 *
 * Kept light on purpose:
 *  - the app list and every icon are computed once and kept in memory (not again on each return home);
 *  - when another app opens, the page is paused and its renderer gets low priority, so the other app runs smoothly;
 *  - when the TV is short of memory, the caches are dropped.
 */
public class MainActivity extends Activity {

    private WebView web;
    private static final String EPG = "com.android.providers.tv.permission.READ_EPG_DATA";

    // recommendations published by the apps, grouped by app, re-read at most every 5 minutes
    private static volatile java.util.HashMap<String, JSONArray> PROGS = null;
    private static volatile long progsAt = 0;

    // caches shared by all styles of the page
    private static final ConcurrentHashMap<String, String> ART = new ConcurrentHashMap<>();
    private static volatile String appsJson = null;
    /** the page on screen (used by the updater) */
    static volatile MainActivity live;
    private static final String UPD_API = "https://api.github.com/repos/wadijridi30-spec/Darhome/releases/latest";
    private static volatile long appsAt = 0;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setBackgroundColor(0xFF07070B);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // full priority while visible, low priority while another app is on screen
            web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
        }

        web.setWebViewClient(new WebViewClient() {
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // Stay on the local pages; never navigate away.
                return !url.startsWith("file:///android_asset/");
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                // Android stopped the page to free memory for another app: start it again cleanly
                if (web == view) web = null;
                try { ((android.view.ViewGroup) view.getParent()).removeView(view); } catch (Exception ignored) { }
                view.destroy();
                recreate();
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "DarTV");
        live = this;
        setContentView(web);
        hideBars();

        web.loadUrl("file:///android_asset/index.html");
        web.requestFocus();

        // ask once for the TV programmes permission (recommendations from Netflix, YouTube, ...)
        if (Build.VERSION.SDK_INT >= 26 && checkSelfPermission(EPG) != PackageManager.PERMISSION_GRANTED) {
            try { requestPermissions(new String[]{EPG}, 1); } catch (Exception ignored) { }
        }

        // forget the app list only when apps change
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_PACKAGE_ADDED);
        f.addAction(Intent.ACTION_PACKAGE_REMOVED);
        f.addAction(Intent.ACTION_PACKAGE_CHANGED);
        f.addAction(Intent.ACTION_PACKAGE_REPLACED);
        f.addDataScheme("package");
        registerReceiver(pkgReceiver, f);
    }

    private final BroadcastReceiver pkgReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            appsJson = null;
            if (i.getData() != null) {
                String p = i.getData().getSchemeSpecificPart();
                ART.remove("b:" + p);
                ART.remove("i:" + p);
            }
        }
    };

    @Override
    protected void onDestroy() {
        try { unregisterReceiver(pkgReceiver); } catch (Exception ignored) { }
        if (live == this) live = null;
        super.onDestroy();
    }

    private void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideBars();
        if (web != null) {
            web.onResume();
            web.evaluateJavascript("window.darResume&&darResume()", null);
        }
    }

    @Override
    protected void onPause() {
        if (web != null) {
            web.evaluateJavascript("window.darPause&&darPause()", null);
            web.onPause(); // stops drawing and animations while another app is open
        }
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Home pressed while we are already open: close any open window on the page.
        if (web != null) web.evaluateJavascript("window.darBack&&darBack()", null);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        // A home screen never exits on Back; the page closes its own windows.
        if (web != null) web.evaluateJavascript("window.darBack&&darBack()", null);
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        // keep the icons when another app opens (so coming back is instant);
        // drop them only when the TV is really short of memory
        if (level >= ComponentCallbacks2.TRIM_MEMORY_COMPLETE) ART.clear();
    }

    /** Methods the page can call as DarTV.apps(), DarTV.banner(pkg), DarTV.icon(pkg), DarTV.open(pkg), DarTV.settings(), DarTV.keepOn(b). */
    // ---- web shortcuts ----
    private JSONArray webs() {
        android.content.SharedPreferences sp = getSharedPreferences("dar", MODE_PRIVATE);
        if (!sp.contains("webs")) { // first shortcut, asked by the family
            sp.edit().putString("webs", "[{\"u\":\"https://www.qrmzi.tv/\",\"label\":\"Qrmzi\"}]").apply();
        }
        try { return new JSONArray(sp.getString("webs", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    /** picture of a web shortcut: assets/webicons/<host>.png (square) or <host>_b.png (16:9) */
    private String webArt(String pkg, boolean wide) {
        try {
            String host = Uri.parse(pkg.substring(4)).getHost();
            String name = "webicons/" + host + (wide ? "_b" : "") + ".png";
            java.io.InputStream is = getAssets().open(name);
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) b.write(buf, 0, n);
            is.close();
            return "data:image/png;base64," + Base64.encodeToString(b.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
        }
    }

    // ---- used by the updater ----
    void rJs(final String js) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript(js, null);
            }
        });
    }

    private class Bridge {

        // ---------------- updates from the GitHub releases ----------------
        @JavascriptInterface
        public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
        }

        /** looks for a newer release (at most every 6 hours unless forced) and answers with window.darUpdate({...}) */
        @JavascriptInterface
        public void checkUpdate(final boolean force) {
            final android.content.SharedPreferences sp = getSharedPreferences("dar", MODE_PRIVATE);
            if (!force && System.currentTimeMillis() - sp.getLong("updAt", 0) < 6 * 3600 * 1000L) return;
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String res;
                    try {
                        java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(UPD_API).openConnection();
                        c.setConnectTimeout(8000);
                        c.setReadTimeout(10000);
                        c.setRequestProperty("Accept", "application/vnd.github+json");
                        c.setRequestProperty("User-Agent", "DarAccueil");
                        java.io.InputStream is = c.getInputStream();
                        ByteArrayOutputStream b = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = is.read(buf)) > 0) b.write(buf, 0, n);
                        is.close();
                        JSONObject j = new JSONObject(b.toString("UTF-8"));
                        String tag = j.optString("tag_name", "");
                        int num = Integer.parseInt(tag.substring(tag.lastIndexOf('.') + 1));
                        android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                        int cur = pi.versionCode;
                        boolean auto = pi.versionName != null && pi.versionName.endsWith("-auto");
                        String want = auto ? "app-auto.apk" : "app-debug.apk", url = "";
                        JSONArray as = j.optJSONArray("assets");
                        if (as != null) for (int i = 0; i < as.length(); i++) {
                            JSONObject a = as.getJSONObject(i);
                            if (want.equals(a.optString("name"))) url = a.optString("browser_download_url");
                        }
                        sp.edit().putLong("updAt", System.currentTimeMillis()).apply();
                        JSONObject r = new JSONObject();
                        r.put("has", num > cur && !url.isEmpty());
                        r.put("ver", "1.0." + num);
                        r.put("cur", pi.versionName);
                        r.put("url", url);
                        String body = j.optString("body", "");
                        r.put("notes", body.split("\n")[0]);
                        r.put("force", force);
                        res = r.toString();
                    } catch (Exception e) {
                        res = "{\"has\":false,\"error\":true,\"force\":" + force + "}";
                    }
                    rJs("window.darUpdate&&darUpdate(" + res + ")");
                }
            }).start();
        }

        /** downloads the new APK and hands it to the Android installer (the user confirms on screen) */
        @JavascriptInterface
        public void installUpdate(final String url) {
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                rJs("window.darUpdProg&&darUpdProg(-2,'perm')");
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                        } catch (Exception e) {
                            new Bridge().appInfo(getPackageName());
                        }
                    }
                });
                return;
            }
            new Thread(new Runnable() {
                @Override
                public void run() {
                    try {
                        java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                        c.setInstanceFollowRedirects(true);
                        c.setConnectTimeout(10000);
                        c.setReadTimeout(20000);
                        c.setRequestProperty("User-Agent", "DarAccueil");
                        // GitHub sends the file from another host: follow the redirects by hand
                        for (int hop = 0; hop < 5; hop++) {
                            int code = c.getResponseCode();
                            if (code / 100 != 3) break;
                            String loc = c.getHeaderField("Location");
                            c.disconnect();
                            c = (java.net.HttpURLConnection) new java.net.URL(new java.net.URL(c.getURL(), loc).toString()).openConnection();
                            c.setConnectTimeout(10000);
                            c.setReadTimeout(20000);
                            c.setRequestProperty("User-Agent", "DarAccueil");
                        }
                        long total = c.getContentLengthLong();
                        android.content.pm.PackageInstaller pkgi = getPackageManager().getPackageInstaller();
                        android.content.pm.PackageInstaller.SessionParams sp = new android.content.pm.PackageInstaller.SessionParams(android.content.pm.PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                        sp.setAppPackageName(getPackageName());
                        int id = pkgi.createSession(sp);
                        android.content.pm.PackageInstaller.Session ses = pkgi.openSession(id);
                        java.io.InputStream is = c.getInputStream();
                        java.io.OutputStream os = ses.openWrite("dar.apk", 0, total > 0 ? total : -1);
                        byte[] buf = new byte[65536];
                        long done = 0;
                        int n, last = -1;
                        while ((n = is.read(buf)) > 0) {
                            os.write(buf, 0, n);
                            done += n;
                            int pct = total > 0 ? (int) (done * 100 / total) : 50;
                            if (pct != last && pct % 5 == 0) { last = pct; rJs("window.darUpdProg&&darUpdProg(" + Math.min(99, pct) + ",'dl')"); }
                        }
                        ses.fsync(os);
                        os.close();
                        is.close();
                        Intent done2 = new Intent(MainActivity.this, UpdateReceiver.class);
                        int fl = android.app.PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? 33554432 /* FLAG_MUTABLE */ : 0);
                        android.app.PendingIntent pi = android.app.PendingIntent.getBroadcast(MainActivity.this, 7, done2, fl);
                        rJs("window.darUpdProg&&darUpdProg(99,'install')");
                        ses.commit(pi.getIntentSender());
                        ses.close();
                    } catch (Exception e) {
                        rJs("window.darUpdProg&&darUpdProg(-1," + JSONObject.quote(String.valueOf(e.getMessage())) + ")");
                    }
                }
            }).start();
        }

        /** latest posts of a web shortcut, answered later with window.darWebNews(cb, list) */
        @JavascriptInterface
        public void webNews(final String url, final String cb) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String r = WebNews.fetch(url);
                    rJs("window.darWebNews&&darWebNews(" + JSONObject.quote(cb) + "," + r + ")");
                }
            }, "dar-webnews").start();
        }

        @JavascriptInterface
        public String apps() {
            // reuse the list for a minute: coming back home stays instant
            if (appsJson != null) return appsJson; // cleared when an app is installed, removed or updated
            PackageManager pm = getPackageManager();
            JSONArray arr = new JSONArray();
            Set<String> seen = new HashSet<>();
            seen.add(getPackageName());
            String[] cats = {Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER};
            for (String cat : cats) {
                Intent q = new Intent(Intent.ACTION_MAIN).addCategory(cat);
                List<ResolveInfo> list = pm.queryIntentActivities(q, 0);
                for (ResolveInfo ri : list) {
                    String pkg = ri.activityInfo.packageName;
                    if (seen.contains(pkg)) continue;
                    seen.add(pkg);
                    try {
                        JSONObject o = new JSONObject();
                        o.put("pkg", pkg);
                        o.put("label", String.valueOf(ri.loadLabel(pm)));
                        arr.put(o);
                    } catch (Exception ignored) { }
                }
            }
            // web shortcuts ("web:" + address), shown like apps
            JSONArray ws = webs();
            for (int i = 0; i < ws.length(); i++) {
                try {
                    JSONObject w = ws.getJSONObject(i);
                    JSONObject o = new JSONObject();
                    o.put("pkg", "web:" + w.getString("u"));
                    o.put("label", w.optString("label", Uri.parse(w.getString("u")).getHost()));
                    o.put("web", true);
                    arr.put(o);
                } catch (Exception ignored) { }
            }
            appsJson = arr.toString();
            appsAt = SystemClock.elapsedRealtime();
            return appsJson;
        }

        @JavascriptInterface
        public String banner(String pkg) {
            String key = "b:" + pkg, c = ART.get(key);
            if (c != null) return c;
            if (pkg.startsWith("web:")) { c = webArt(pkg, true); ART.put(key, c); return c; }
            PackageManager pm = getPackageManager();
            Drawable d = null;
            try {
                Intent i = pm.getLeanbackLaunchIntentForPackage(pkg);
                if (i != null) {
                    ResolveInfo ri = pm.resolveActivity(i, 0);
                    if (ri != null) d = ri.activityInfo.loadBanner(pm);
                }
                if (d == null) {
                    ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
                    d = ai.loadBanner(pm);
                }
            } catch (Exception ignored) { }
            String r = d == null ? "" : toDataUrl(d, 320, 180);
            ART.put(key, r);
            return r;
        }

        @JavascriptInterface
        public String icon(String pkg) {
            String key = "i:" + pkg, c = ART.get(key);
            if (c != null) return c;
            if (pkg.startsWith("web:")) { c = webArt(pkg, false); ART.put(key, c); return c; }
            String r;
            try {
                r = toDataUrl(getPackageManager().getApplicationIcon(pkg), 160, 160);
            } catch (Exception e) {
                r = "";
            }
            ART.put(key, r);
            return r;
        }

        @JavascriptInterface
        public void open(final String pkg) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (pkg.startsWith("web:")) {
                        startActivity(new Intent(MainActivity.this, WebActivity.class).putExtra("url", pkg.substring(4)));
                        return;
                    }
                    PackageManager pm = getPackageManager();
                    Intent i = pm.getLeanbackLaunchIntentForPackage(pkg);
                    if (i == null) i = pm.getLaunchIntentForPackage(pkg);
                    if (i == null) return;
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                    try { startActivity(i); } catch (Exception ignored) { }
                }
            });
        }

        /** Films, series or videos that an app recommends on the TV home screen (JSON list, may be empty). */
        @JavascriptInterface
        public String progs(String pkg) {
            if (Build.VERSION.SDK_INT < 26) return "[]";
            if (PROGS == null || SystemClock.elapsedRealtime() - progsAt > 300_000) readProgs();
            JSONArray a = PROGS == null ? null : PROGS.get(pkg);
            return a == null ? "[]" : a.toString();
        }

        /** What the recommendations reader can see: permission granted, and how many items per app. */
        @JavascriptInterface
        public String progsInfo() {
            try {
                JSONObject o = new JSONObject();
                boolean perm = Build.VERSION.SDK_INT < 23 || checkSelfPermission(EPG) == PackageManager.PERMISSION_GRANTED;
                o.put("perm", perm);
                if (Build.VERSION.SDK_INT >= 26) readProgs();
                JSONObject per = new JSONObject();
                if (PROGS != null) for (java.util.Map.Entry<String, JSONArray> e : PROGS.entrySet()) per.put(e.getKey(), e.getValue().length());
                o.put("apps", per);
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        /** Asks again for the TV programmes permission. */
        @JavascriptInterface
        public void askProgs() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= 23) try { requestPermissions(new String[]{EPG}, 1); } catch (Exception ignored) { }
                }
            });
        }

        /** Turns a poster stored on the TV (content://...) into an image the page can show. */
        @JavascriptInterface
        public String poster(String uri) {
            String key = "p:" + uri, c = ART.get(key);
            if (c != null) return c;
            String r = "";
            try {
                java.io.InputStream in = getContentResolver().openInputStream(android.net.Uri.parse(uri));
                android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
                o.inSampleSize = 2;
                Bitmap b = android.graphics.BitmapFactory.decodeStream(in, null, o);
                if (in != null) in.close();
                if (b != null) r = toDataUrl(new BitmapDrawable(getResources(), b), 640, 360);
            } catch (Exception ignored) { }
            ART.put(key, r);
            return r;
        }

        /** Opens a recommended film or video directly in its app. */
        @JavascriptInterface
        public void openProg(final String intentUri, final String pkg) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (intentUri != null && intentUri.startsWith("web:")) { // a post of a web shortcut
                        startActivity(new Intent(MainActivity.this, WebActivity.class).putExtra("url", intentUri.substring(4)));
                        return;
                    }
                    try {
                        Intent i = Intent.parseUri(intentUri, Intent.URI_INTENT_SCHEME);
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                        return;
                    } catch (Exception ignored) { }
                    new Bridge().open(pkg);
                }
            });
        }

        /** Opens the TV's own home screen (Google TV), whatever button remapping is in place. */
        @JavascriptInterface
        public void stockHome() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    PackageManager pm = getPackageManager();
                    Intent q = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
                    for (ResolveInfo ri : pm.queryIntentActivities(q, 0)) {
                        String p = ri.activityInfo.packageName;
                        if (p.equals(getPackageName()) || p.equals("com.android.settings") || p.contains("fallbackhome")) continue;
                        Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                                .setClassName(p, ri.activityInfo.name)
                                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        try { startActivity(i); return; } catch (Exception ignored) { }
                    }
                }
            });
        }

        /** Keeps the screen awake while the in-app screensaver is showing. */
        @JavascriptInterface
        public void keepOn(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        /** Does this version include the "open automatically" service? (only the "auto" version) */
        @JavascriptInterface
        public boolean hasAuto() {
            try {
                getPackageManager().getServiceInfo(new android.content.ComponentName(MainActivity.this, "tn.dari.home.DarAutoStart"), 0);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** Is the "open automatically" service switched on? */
        @JavascriptInterface
        public boolean autoOn() {
            try {
                String on = Settings.Secure.getString(getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
                return on != null && on.contains(getPackageName() + "/");
            } catch (Exception e) {
                return false;
            }
        }

        /** Opens the TV's accessibility settings, where the service is switched on. */
        @JavascriptInterface
        public void autoStart() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception e) {
                        try { startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
                    }
                }
            });
        }

        @JavascriptInterface
        public String mem() {
            try {
                ActivityManager am = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
                ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
                am.getMemoryInfo(mi);
                return "{\"avail\":" + (mi.availMem >> 20) + ",\"total\":" + (mi.totalMem >> 20) + ",\"low\":" + mi.lowMemory + "}";
            } catch (Exception e) {
                return "{}";
            }
        }

        /** Small TVs (2 GB or less): the page turns off its heaviest effects. */
        @JavascriptInterface
        public boolean lite() {
            try {
                ActivityManager am = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
                ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
                am.getMemoryInfo(mi);
                return am.isLowRamDevice() || mi.totalMem < 2600L * 1024 * 1024;
            } catch (Exception e) {
                return false;
            }
        }

        /** Closes an app that runs in the background (the one on screen is never touched). */
        @JavascriptInterface
        public void close(String pkg) {
            if (pkg.startsWith("web:")) return;
            try {
                ((ActivityManager) getSystemService(ACTIVITY_SERVICE)).killBackgroundProcesses(pkg);
            } catch (Exception ignored) { }
        }

        /** Closes every app left in the background and returns the memory freed, in MB. */
        @JavascriptInterface
        public int freeAll() {
            try {
                ActivityManager am = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
                ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
                am.getMemoryInfo(mi);
                long before = mi.availMem;
                List<ApplicationInfo> list = getPackageManager().getInstalledApplications(0);
                String me = getPackageName();
                for (ApplicationInfo ai : list) {
                    if (ai.packageName.equals(me)) continue;
                    if ((ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0 && (ai.flags & ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0) continue;
                    try { am.killBackgroundProcesses(ai.packageName); } catch (Exception ignored) { }
                }
                SystemClock.sleep(400);
                am.getMemoryInfo(mi);
                return (int) Math.max(0, (mi.availMem - before) >> 20);
            } catch (Exception e) {
                return 0;
            }
        }

        @JavascriptInterface
        public void uninstall(final String pkg) {
            if (pkg.startsWith("web:")) { // a web shortcut: just forget it
                JSONArray a = webs(), n = new JSONArray();
                for (int i = 0; i < a.length(); i++) {
                    JSONObject w = a.optJSONObject(i);
                    if (w != null && !pkg.equals("web:" + w.optString("u"))) n.put(w);
                }
                getSharedPreferences("dar", MODE_PRIVATE).edit().putString("webs", n.toString()).apply();
                appsJson = null;
                rJs("location.reload()");
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivity(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception e) {
                        new Bridge().appInfo(pkg);
                    }
                }
            });
        }

        @JavascriptInterface
        public void appInfo(final String pkg) {
            if (pkg.startsWith("web:")) return;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception ignored) { }
                }
            });
        }

        /** false for apps that came with the TV (they can only be disabled from the TV settings). */
        @JavascriptInterface
        public boolean canRemove(String pkg) {
            if (pkg.startsWith("web:")) return true;
            try {
                ApplicationInfo ai = getPackageManager().getApplicationInfo(pkg, 0);
                return (ai.flags & ApplicationInfo.FLAG_SYSTEM) == 0 || (ai.flags & ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) != 0;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void settings() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception ignored) { }
                }
            });
        }
    }

    /** Reads the preview programmes and "watch next" items that apps publish for the TV home screen. */
    private void readProgs() {
        java.util.HashMap<String, JSONArray> map = new java.util.HashMap<>();
        String[] uris = {"content://android.media.tv/watch_next_program", "content://android.media.tv/preview_program"};
        for (String u : uris) {
            android.database.Cursor c = null;
            try {
                c = getContentResolver().query(android.net.Uri.parse(u), null, null, null, null);
                if (c == null) continue;
                int ip = c.getColumnIndex("package_name"), it = c.getColumnIndex("title"), ia = c.getColumnIndex("poster_art_uri"),
                    ii = c.getColumnIndex("intent_uri"), id = c.getColumnIndex("short_description"), ie = c.getColumnIndex("episode_title");
                while (c.moveToNext()) {
                    String pkg = ip >= 0 ? c.getString(ip) : null, title = it >= 0 ? c.getString(it) : null;
                    String art = ia >= 0 ? c.getString(ia) : null;
                    if (pkg == null || title == null || title.isEmpty() || art == null || art.isEmpty()) continue;
                    JSONArray a = map.get(pkg);
                    if (a == null) { a = new JSONArray(); map.put(pkg, a); }
                    if (a.length() >= 12) continue;
                    JSONObject o = new JSONObject();
                    o.put("t", title);
                    o.put("a", art);
                    o.put("i", ii >= 0 && c.getString(ii) != null ? c.getString(ii) : "");
                    String sub = ie >= 0 ? c.getString(ie) : null;
                    if (sub == null && id >= 0) sub = c.getString(id);
                    o.put("d", sub == null ? "" : sub);
                    o.put("w", u.contains("watch_next"));
                    a.put(o);
                }
            } catch (Exception ignored) {
                // no permission or no data: simply no recommendations
            } finally {
                if (c != null) c.close();
            }
        }
        PROGS = map;
        progsAt = SystemClock.elapsedRealtime();
    }

    private static String toDataUrl(Drawable d, int maxW, int maxH) {
        try {
            Bitmap bmp;
            if (d instanceof BitmapDrawable && ((BitmapDrawable) d).getBitmap() != null) {
                bmp = ((BitmapDrawable) d).getBitmap();
            } else {
                int w = d.getIntrinsicWidth() > 0 ? d.getIntrinsicWidth() : maxW;
                int h = d.getIntrinsicHeight() > 0 ? d.getIntrinsicHeight() : maxH;
                bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                Canvas c = new Canvas(bmp);
                d.setBounds(0, 0, w, h);
                d.draw(c);
            }
            float k = Math.min(1f, Math.min((float) maxW / bmp.getWidth(), (float) maxH / bmp.getHeight()));
            if (k < 1f) {
                bmp = Bitmap.createScaledBitmap(bmp, Math.max(1, Math.round(bmp.getWidth() * k)),
                        Math.max(1, Math.round(bmp.getHeight() * k)), true);
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            boolean alpha = bmp.hasAlpha();
            bmp.compress(alpha ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, alpha ? 100 : 88, out);
            return (alpha ? "data:image/png;base64," : "data:image/jpeg;base64,") + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
        }
    }
}
