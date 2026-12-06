package tn.dari.home;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Tiny web server of the TV, only on the home Wi-Fi: the iPhone opens http://<tv>:8090 in Safari
 * and gets a remote (volume, home, apps, YouTube search, arrows inside Dar Accueil).
 * Every command needs the 4-digit code shown on the TV.
 */
final class RemoteServer extends Thread {
    static final int PORT = 8090;
    private static RemoteServer one;
    private final Context app;

    private RemoteServer(Context c) {
        super("dar-remote");
        app = c;
        setDaemon(true);
    }

    static synchronized void start(Context c) {
        if (one != null && one.isAlive()) return;
        one = new RemoteServer(c.getApplicationContext());
        one.start();
    }

    static String pin(Context c) {
        SharedPreferences p = c.getSharedPreferences("dar", Context.MODE_PRIVATE);
        String k = p.getString("pin", null);
        if (k == null) {
            k = String.format(Locale.US, "%04d", new SecureRandom().nextInt(10000));
            p.edit().putString("pin", k).apply();
        }
        return k;
    }

    static String ip() {
        try {
            String best = null;
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
                    String s = a.getHostAddress();
                    String n = ni.getName();
                    if (n.startsWith("wlan") || n.startsWith("eth")) return s;
                    if (best == null && a.isSiteLocalAddress()) best = s;
                }
            }
            return best;
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    public void run() {
        try (ServerSocket ss = new ServerSocket()) {
            ss.setReuseAddress(true);
            ss.bind(new InetSocketAddress(PORT));
            while (true) {
                final Socket s = ss.accept();
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        handle(s);
                    }
                }, "dar-remote-req").start();
            }
        } catch (Exception ignored) {
            // port busy or network gone: the next start of Dar Accueil tries again
        }
    }

    private void handle(Socket sock) {
        try {
            sock.setSoTimeout(6000);
            BufferedReader in = new BufferedReader(new InputStreamReader(sock.getInputStream(), StandardCharsets.UTF_8));
            String line = in.readLine();
            if (line == null) return;
            String[] parts = line.split(" ");
            String target = parts.length > 1 ? parts[1] : "/";
            String h;
            while ((h = in.readLine()) != null && !h.isEmpty()) { /* headers are not needed */ }
            String path = target, query = "";
            int q = target.indexOf('?');
            if (q >= 0) {
                path = target.substring(0, q);
                query = target.substring(q + 1);
            }
            Map<String, String> qs = parse(query);
            OutputStream out = sock.getOutputStream();

            if (path.equals("/") || path.equals("/index.html")) {
                send(out, 200, "text/html; charset=utf-8", asset("remote.html"));
                return;
            }
            if (!pin(app).equals(qs.get("k"))) {
                send(out, 403, "application/json", "{\"ok\":false,\"error\":\"code\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            MainActivity m = MainActivity.live;
            switch (path) {
                case "/api/ping":
                    json(out, "{\"ok\":true}");
                    break;
                case "/api/apps":
                    json(out, m != null ? m.rApps() : "[]");
                    break;
                case "/api/icon": {
                    String d = m != null ? m.rIcon(qs.get("pkg")) : "";
                    int comma = d == null ? -1 : d.indexOf(',');
                    if (comma < 0) {
                        send(out, 404, "text/plain", new byte[0]);
                    } else {
                        String type = d.startsWith("data:image/jpeg") ? "image/jpeg" : "image/png";
                        send(out, 200, type, Base64.decode(d.substring(comma + 1), Base64.DEFAULT));
                    }
                    break;
                }
                case "/api/atv": {
                    AtvRemote a = AtvRemote.get();
                    String act = qs.get("a");
                    boolean ok = true;
                    if ("pair".equals(act)) ok = a.startPairing();
                    else if ("code".equals(act)) ok = a.finishPairing(qs.get("v"));
                    else if ("forget".equals(act)) a.forget();
                    json(out, "{\"ok\":" + ok + ",\"supported\":" + a.supported() + ",\"paired\":" + a.paired() + ",\"ready\":" + a.ready()
                            + ",\"error\":" + org.json.JSONObject.quote(ok ? "" : a.error()) + ",\"why\":" + org.json.JSONObject.quote(a.ready() ? "" : a.stage() + " | " + a.error()) + "}");
                    break;
                }
                case "/api/cmd":
                    json(out, "{\"ok\":" + cmd(m, qs) + "}");
                    break;
                default:
                    send(out, 404, "text/plain", new byte[0]);
            }
        } catch (Exception ignored) {
        } finally {
            try { sock.close(); } catch (Exception ignored) { }
        }
    }

    private boolean cmd(MainActivity m, Map<String, String> qs) {
        String c = qs.get("c"), v = qs.get("v");
        if (c == null) return false;
        try {
            switch (c) {
                case "key": {
                    if (v == null || !v.matches("[A-Z]{1,6}")) return false;
                    // paired with the TV remote service: the key goes to the whole system (Netflix, YouTube...)
                    Integer code = KEYS.get(v);
                    if (code != null && AtvRemote.get().key(code)) return true;
                    if (m == null) return false;
                    m.rJs("window.darRemote&&darRemote('" + v + "')");
                    return true;
                }
                case "text":
                    return AtvRemote.get().text(qs.get("q"));
                case "home":
                    front();
                    return true;
                case "open": {
                    String pkg = qs.get("pkg");
                    if (pkg == null) return false;
                    PackageManager pm = app.getPackageManager();
                    Intent i = pm.getLeanbackLaunchIntentForPackage(pkg);
                    if (i == null) i = pm.getLaunchIntentForPackage(pkg);
                    if (i == null) return false;
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                    app.startActivity(i);
                    return true;
                }
                case "vol": {
                    AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
                    int dir = "up".equals(v) ? AudioManager.ADJUST_RAISE : "down".equals(v) ? AudioManager.ADJUST_LOWER
                            : Build.VERSION.SDK_INT >= 23 ? AudioManager.ADJUST_TOGGLE_MUTE : AudioManager.ADJUST_SAME;
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, dir, AudioManager.FLAG_SHOW_UI);
                    return true;
                }
                case "yt": {
                    String text = qs.get("q");
                    if (text == null || text.trim().isEmpty()) return false;
                    String yt = null;
                    for (String p : new String[]{"com.google.android.youtube.tv", "com.google.android.youtube.googletv", "com.google.android.youtube"}) {
                        try { app.getPackageManager().getPackageInfo(p, 0); yt = p; break; } catch (Exception ignored) { }
                    }
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/results?search_query=" + URLEncoder.encode(text.trim(), "UTF-8")));
                    if (yt != null) i.setPackage(yt);
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    try {
                        app.startActivity(i);
                    } catch (Exception e) {
                        Intent s = new Intent(Intent.ACTION_SEARCH).putExtra(android.app.SearchManager.QUERY, text.trim());
                        if (yt != null) s.setPackage(yt);
                        s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        app.startActivity(s);
                    }
                    return true;
                }
                case "saver":
                case "turbo":
                    if (m == null) return false;
                    if ("saver".equals(c)) front();
                    m.rJs("window.darRemote&&darRemote('" + ("saver".equals(c) ? "SAVER" : "TURBO") + "')");
                    return true;
                default:
                    return false;
            }
        } catch (Exception e) {
            return false;
        }
    }

    private static final Map<String, Integer> KEYS = new HashMap<>();
    static {
        KEYS.put("U", 19); KEYS.put("D", 20); KEYS.put("L", 21); KEYS.put("R", 22); KEYS.put("OK", 23);
        KEYS.put("BACK", 4); KEYS.put("PLAY", 85); KEYS.put("DEL", 67); KEYS.put("ENTER", 66);
        KEYS.put("REW", 89); KEYS.put("FF", 90); KEYS.put("SEARCH", 84); KEYS.put("INFO", 165);
    }

    private void front() {
        Intent i = new Intent(app, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        app.startActivity(i);
    }

    private static Map<String, String> parse(String q) {
        Map<String, String> m = new HashMap<>();
        if (q == null || q.isEmpty()) return m;
        for (String kv : q.split("&")) {
            int e = kv.indexOf('=');
            try {
                if (e < 0) m.put(URLDecoder.decode(kv, "UTF-8"), "");
                else m.put(URLDecoder.decode(kv.substring(0, e), "UTF-8"), URLDecoder.decode(kv.substring(e + 1), "UTF-8"));
            } catch (Exception ignored) { }
        }
        return m;
    }

    private byte[] asset(String name) throws Exception {
        try (InputStream is = app.getAssets().open(name)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) b.write(buf, 0, n);
            return b.toByteArray();
        }
    }

    private static void json(OutputStream out, String s) throws Exception {
        send(out, 200, "application/json; charset=utf-8", s.getBytes(StandardCharsets.UTF_8));
    }

    private static void send(OutputStream out, int code, String type, byte[] body) throws Exception {
        String head = "HTTP/1.1 " + code + (code == 200 ? " OK" : code == 403 ? " Forbidden" : " Not Found") + "\r\n"
                + "Content-Type: " + type + "\r\n"
                + "Content-Length: " + body.length + "\r\n"
                + "Cache-Control: " + (type.startsWith("image/") ? "max-age=86400" : "no-store") + "\r\n"
                + "Connection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }
}
