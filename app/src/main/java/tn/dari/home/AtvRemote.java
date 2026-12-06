package tn.dari.home;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.Principal;
import java.security.PrivateKey;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;
import java.security.interfaces.RSAPublicKey;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import javax.net.ssl.KeyManager;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509KeyManager;
import javax.net.ssl.X509TrustManager;

/**
 * Talks to the TV's own "Android TV Remote Service" (Android TV Remote protocol v2, the one used by the
 * Google TV remote), from inside the TV. Once paired (6-character code shown by the TV), every key sent
 * from the iPhone page reaches the whole system: Netflix, YouTube, settings, keyboards.
 * Protocol: see github.com/tronikos/androidtvremote2 (polo.proto for pairing, remotemessage.proto).
 */
final class AtvRemote {
    private static final AtvRemote I = new AtvRemote();
    private static final String ALIAS = "dar-atv";
    private static final int PAIR_PORT = 6467, API_PORT = 6466;
    /** PING | KEY | IME | POWER | VOLUME | APP_LINK */
    private static final int FEATURES = 1 | 2 | 4 | 32 | 64 | 512;

    static AtvRemote get() { return I; }

    private Context app;
    private volatile Socket api;
    private volatile OutputStream apiOut;
    private volatile boolean ready, running;
    private volatile String lastError = "", stage = "";
    String stage() { return stage; }
    private volatile int imeCounter, fieldCounter;
    private Thread loop;

    // pairing in progress
    private SSLSocket pairSock;
    private InputStream pairIn;
    private OutputStream pairOut;

    synchronized void init(Context c) {
        if (app == null) app = c.getApplicationContext();
        if (paired() && !running) start();
    }

    boolean supported() { return Build.VERSION.SDK_INT >= 23; }
    boolean ready() { return ready; }
    String error() { return lastError; }

    boolean paired() {
        return app != null && prefs().getBoolean("atvPaired", false);
    }

    private SharedPreferences prefs() { return app.getSharedPreferences("dar", Context.MODE_PRIVATE); }

    // ------------------------------------------------------------------ keys & TLS

    private PrivateKey key;
    private X509Certificate cert;
    private static final char[] PW = "dar".toCharArray();

    /** RSA key + self-signed certificate made once and kept in the app's private storage. */
    private synchronized void ensureKey() throws Exception {
        if (key != null) return;
        java.io.File f = new java.io.File(app.getFilesDir(), "atv2.p12");
        KeyStore ks = KeyStore.getInstance("PKCS12");
        if (f.exists()) {
            try (InputStream is = new java.io.FileInputStream(f)) {
                ks.load(is, PW);
                key = (PrivateKey) ks.getKey(ALIAS, PW);
                cert = (X509Certificate) ks.getCertificate(ALIAS);
                if (key != null && cert != null) return;
            } catch (Exception ignored) { }
        }
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        java.security.KeyPair kp = g.generateKeyPair();
        cert = selfSigned(kp);
        key = kp.getPrivate();
        ks.load(null, PW);
        ks.setKeyEntry(ALIAS, key, PW, new Certificate[]{cert});
        try (OutputStream os = new java.io.FileOutputStream(f)) {
            ks.store(os, PW);
        }
    }

    private static X509Certificate selfSigned(java.security.KeyPair kp) throws Exception {
        byte[] sha256Rsa = der(0x30, cat(der(0x06, new byte[]{0x2a, (byte) 0x86, 0x48, (byte) 0x86, (byte) 0xf7, 0x0d, 0x01, 0x01, 0x0b}), der(0x05, new byte[0])));
        byte[] name = der(0x30, der(0x31, der(0x30, cat(der(0x06, new byte[]{0x55, 0x04, 0x03}), der(0x0c, "atvremote".getBytes("UTF-8"))))));
        java.text.SimpleDateFormat fmt = new java.text.SimpleDateFormat("yyMMddHHmmss'Z'", java.util.Locale.US);
        fmt.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
        long now = System.currentTimeMillis();
        byte[] validity = der(0x30, cat(der(0x17, fmt.format(new java.util.Date(now - 86400000L)).getBytes("US-ASCII")),
                der(0x17, fmt.format(new java.util.Date(now + 3650L * 86400000L)).getBytes("US-ASCII"))));
        // same extensions as the certificates of the known Android TV remotes: CA (path 0) + DNS name
        byte[] basic = der(0x30, cat(der(0x06, new byte[]{0x55, 0x1d, 0x13}),
                der(0x04, der(0x30, cat(der(0x01, new byte[]{(byte) 0xff}), der(0x02, new byte[]{0}))))));
        byte[] san = der(0x30, cat(der(0x06, new byte[]{0x55, 0x1d, 0x11}),
                der(0x04, der(0x30, der(0x82, "atvremote".getBytes("US-ASCII"))))));
        byte[] tbs = der(0x30, cat(
                der(0xa0, der(0x02, new byte[]{2})),
                der(0x02, BigInteger.valueOf(1000).toByteArray()),
                sha256Rsa, name, validity, name,
                kp.getPublic().getEncoded(),
                der(0xa3, der(0x30, cat(basic, san)))));
        java.security.Signature sg = java.security.Signature.getInstance("SHA256withRSA");
        sg.initSign(kp.getPrivate());
        sg.update(tbs);
        byte[] sig = sg.sign();
        byte[] bits = new byte[sig.length + 1];
        System.arraycopy(sig, 0, bits, 1, sig.length);
        byte[] certDer = der(0x30, cat(tbs, sha256Rsa, der(0x03, bits)));
        return (X509Certificate) java.security.cert.CertificateFactory.getInstance("X.509")
                .generateCertificate(new java.io.ByteArrayInputStream(certDer));
    }

    private static byte[] der(int tag, byte[] v) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        o.write(tag);
        int n = v.length;
        if (n < 128) o.write(n);
        else if (n < 256) { o.write(0x81); o.write(n); }
        else if (n < 65536) { o.write(0x82); o.write(n >> 8); o.write(n & 0xff); }
        else { o.write(0x83); o.write(n >> 16); o.write((n >> 8) & 0xff); o.write(n & 0xff); }
        o.write(v, 0, n);
        return o.toByteArray();
    }

    private static byte[] cat(byte[]... parts) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (byte[] p : parts) o.write(p, 0, p.length);
        return o.toByteArray();
    }

    private X509Certificate myCert() throws Exception {
        ensureKey();
        return cert;
    }

    private SSLSocket connect(int port) throws Exception {
        ensureKey();
        final PrivateKey key = this.key;
        final X509Certificate cert = this.cert;
        X509KeyManager km = new X509KeyManager() {
            public String[] getClientAliases(String t, Principal[] p) { return new String[]{ALIAS}; }
            public String chooseClientAlias(String[] t, Principal[] p, Socket s) { return ALIAS; }
            public String[] getServerAliases(String t, Principal[] p) { return null; }
            public String chooseServerAlias(String t, Principal[] p, Socket s) { return null; }
            public X509Certificate[] getCertificateChain(String a) { return new X509Certificate[]{cert}; }
            public PrivateKey getPrivateKey(String a) { return key; }
        };
        X509TrustManager tm = new X509TrustManager() { // the TV uses its own self-signed certificate
            public void checkClientTrusted(X509Certificate[] c, String a) { }
            public void checkServerTrusted(X509Certificate[] c, String a) { }
            public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
        };
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(new KeyManager[]{km}, new TrustManager[]{tm}, null);
        Exception last = null;
        StringBuilder why = new StringBuilder();
        List<String> hosts = new ArrayList<>();
        hosts.add("127.0.0.1");
        String ip = RemoteServer.ip();
        if (ip != null) hosts.add(ip);
        for (String h : hosts) {
            try {
                Socket raw = new Socket();
                raw.connect(new InetSocketAddress(h, port), 3000);
                SSLSocket s = (SSLSocket) ctx.getSocketFactory().createSocket(raw, h, port, true);
                s.setSoTimeout(15000);
                s.startHandshake();
                return s;
            } catch (Exception e) {
                last = e;
                why.append(h).append(':').append(port).append(" → ").append(e.getClass().getSimpleName())
                        .append(e.getMessage() != null ? " (" + e.getMessage() + ")" : "").append("  ");
            }
        }
        throw new IOException(why.length() > 0 ? why.toString().trim() : "aucune adresse", last);
    }

    // ------------------------------------------------------------------ pairing

    /** Asks the TV to show a pairing code. */
    synchronized boolean startPairing() {
        if (!supported()) { lastError = "Android 6 minimum"; return false; }
        if (app == null) { lastError = "Ouvrez Dar Accueil sur la TV"; return false; }
        closePair();
        try {
            pairSock = connect(PAIR_PORT);
            pairIn = pairSock.getInputStream();
            pairOut = pairSock.getOutputStream();
            write(pairOut, outer(new PB().m(10, new PB().s(1, "atvremote").s(2, "Dar Accueil (iPhone)"))));
            for (int i = 0; i < 6; i++) {
                Map<Integer, Object> m = PB.parse(read(pairIn));
                if (num(m, 2) != 200) { lastError = "Refusé par la TV (" + num(m, 2) + ")"; closePair(); return false; }
                if (m.containsKey(11)) {
                    // options: we type a 6-character hexadecimal code
                    write(pairOut, outer(new PB().m(20, new PB().m(1, new PB().v(1, 3).v(2, 6)).v(3, 1))));
                } else if (m.containsKey(20)) {
                    write(pairOut, outer(new PB().m(30, new PB().m(1, new PB().v(1, 3).v(2, 6)).v(2, 1))));
                } else if (m.containsKey(31)) {
                    return true; // the code is on the TV now
                }
            }
            lastError = "Réponse inattendue de la TV";
        } catch (Exception e) {
            lastError = "Étape association : " + e.getClass().getSimpleName() + " " + (e.getMessage() == null ? "" : e.getMessage());
        }
        closePair();
        return false;
    }

    /** Sends the code typed on the iPhone. */
    synchronized boolean finishPairing(String code) {
        try {
            if (pairSock == null) { lastError = "Recommencez l'association"; return false; }
            code = code == null ? "" : code.trim().toUpperCase();
            if (!code.matches("[0-9A-F]{6}")) { lastError = "Le code fait 6 caractères (0-9, A-F)"; return false; }
            RSAPublicKey mine = (RSAPublicKey) myCert().getPublicKey();
            Certificate[] peer = pairSock.getSession().getPeerCertificates();
            RSAPublicKey tv = (RSAPublicKey) peer[0].getPublicKey();
            MessageDigest h = MessageDigest.getInstance("SHA-256");
            h.update(unsigned(mine.getModulus()));
            h.update(unsigned(mine.getPublicExponent()));
            h.update(unsigned(tv.getModulus()));
            h.update(unsigned(tv.getPublicExponent()));
            h.update(hex(code.substring(2)));
            byte[] hash = h.digest();
            if ((hash[0] & 0xff) != Integer.parseInt(code.substring(0, 2), 16)) { lastError = "Code incorrect"; return false; }
            write(pairOut, outer(new PB().m(40, new PB().b(1, hash))));
            Map<Integer, Object> m = PB.parse(read(pairIn));
            closePair();
            if (num(m, 2) == 200 && m.containsKey(41)) {
                prefs().edit().putBoolean("atvPaired", true).apply();
                start();
                return true;
            }
            lastError = "La TV a refusé le code";
        } catch (Exception e) {
            lastError = "Échec du code : " + e.getClass().getSimpleName() + " " + (e.getMessage() == null ? "" : e.getMessage());
            closePair();
        }
        return false;
    }

    private void closePair() {
        try { if (pairSock != null) pairSock.close(); } catch (Exception ignored) { }
        pairSock = null;
        pairIn = null;
        pairOut = null;
    }

    private static byte[] outer(PB body) {
        return new PB().v(1, 2).v(2, 200).raw(body.bytes()).bytes();
    }

    // ------------------------------------------------------------------ remote session

    synchronized void start() {
        if (running || !supported()) return;
        running = true;
        loop = new Thread(new Runnable() {
            @Override
            public void run() { session(); }
        }, "dar-atv");
        loop.setDaemon(true);
        loop.start();
    }

    private void session() {
        int wait = 2000, sslFails = 0;
        while (running) {
            Socket s = null;
            try {
                stage = "connexion au port 6466";
                s = connect(API_PORT);
                stage = "connecté, attente de la TV";
                s.setSoTimeout(0);
                api = s;
                apiOut = s.getOutputStream();
                InputStream in = s.getInputStream();
                wait = 2000;
                sslFails = 0;
                while (running) {
                    Map<Integer, Object> m = PB.parse(read(in));
                    if (!ready) stage = "reçu " + m.keySet();
                    if (m.containsKey(1)) { // remote_configure
                        Map<Integer, Object> cfg = PB.parse((byte[]) m.get(1));
                        int feats = (int) num(cfg, 1) & FEATURES;
                        if (feats == 0) feats = FEATURES;
                        send(new PB().m(1, new PB().v(1, feats).m(2, new PB().s(1, "Dar Accueil").s(2, "Dar").v(3, 1).s(4, "1").s(5, "atvremote").s(6, "1.0.0"))));
                    } else if (m.containsKey(2)) { // remote_set_active
                        send(new PB().m(2, new PB().v(1, FEATURES)));
                        ready = true;
                    } else if (m.containsKey(8)) { // ping
                        long v = num(PB.parse((byte[]) m.get(8)), 1);
                        send(new PB().m(9, new PB().v(1, v)));
                    } else if (m.containsKey(40)) { // remote_start
                        ready = true;
                    } else if (m.containsKey(20)) { // ime key inject: counters of the focused text field
                        Map<Integer, Object> k = PB.parse((byte[]) m.get(20));
                        if (k.containsKey(1)) imeCounter = (int) num(PB.parse((byte[]) k.get(1)), 1);
                        if (k.containsKey(2)) fieldCounter = (int) num(PB.parse((byte[]) k.get(2)), 1);
                    } else if (m.containsKey(22)) {
                        Map<Integer, Object> k = PB.parse((byte[]) m.get(22));
                        if (k.containsKey(2)) fieldCounter = (int) num(PB.parse((byte[]) k.get(2)), 1);
                    } else if (m.containsKey(21)) {
                        Map<Integer, Object> k = PB.parse((byte[]) m.get(21));
                        if (imeCounter == 0) imeCounter = (int) num(k, 1);
                        if (fieldCounter == 0) fieldCounter = (int) num(k, 2);
                    }
                }
            } catch (Exception e) {
                lastError = stage + " : " + e.getClass().getSimpleName() + (e.getMessage() != null ? " " + e.getMessage() : "");
                if ((e instanceof javax.net.ssl.SSLException || e.getCause() instanceof javax.net.ssl.SSLException) && !ready && ++sslFails >= 3) {
                    // refused three times in a row: the TV forgot us (data cleared), ask for a new pairing
                    prefs().edit().putBoolean("atvPaired", false).apply();
                    running = false;
                }
            } finally {
                ready = false;
                api = null;
                apiOut = null;
                try { if (s != null) s.close(); } catch (Exception ignored) { }
            }
            if (!running) break;
            try { Thread.sleep(wait); } catch (InterruptedException ignored) { }
            wait = Math.min(wait * 2, 30000);
        }
        running = false;
    }

    private void send(PB msg) throws IOException {
        OutputStream o = apiOut;
        if (o == null) throw new IOException("not connected");
        synchronized (this) { write(o, msg.bytes()); }
    }

    /** Android key code, short press. */
    boolean key(int code) {
        if (!ready) return false;
        try {
            send(new PB().m(10, new PB().v(1, code).v(2, 3)));
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Types text in the field that has the focus on the TV. */
    boolean text(String t) {
        if (!ready || t == null || t.isEmpty()) return false;
        try {
            if (imeCounter != 0 || fieldCounter != 0) {
                PB obj = new PB().v(1, t.length()).v(2, t.length()).s(3, t);
                send(new PB().m(21, new PB().v(1, imeCounter).v(2, fieldCounter).m(3, new PB().v(1, 1).m(2, obj))));
                return true;
            }
            // no text field information yet: type it key by key
            for (char ch : t.toLowerCase().toCharArray()) {
                int k = ch >= 'a' && ch <= 'z' ? 29 + (ch - 'a') : ch >= '0' && ch <= '9' ? 7 + (ch - '0')
                        : ch == ' ' ? 62 : ch == '.' ? 56 : ch == ',' ? 55 : ch == '-' ? 69 : ch == '@' ? 77 : 0;
                if (k != 0) key(k);
                Thread.sleep(25);
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    void forget() {
        running = false;
        ready = false;
        try { if (api != null) api.close(); } catch (Exception ignored) { }
        if (app != null) prefs().edit().putBoolean("atvPaired", false).apply();
    }

    // ------------------------------------------------------------------ helpers

    private static long num(Map<Integer, Object> m, int f) {
        Object o = m.get(f);
        return o instanceof Long ? (Long) o : 0;
    }

    private static byte[] unsigned(BigInteger b) {
        byte[] a = b.toByteArray();
        int i = 0;
        while (i < a.length - 1 && a[i] == 0) i++;
        byte[] r = new byte[a.length - i];
        System.arraycopy(a, i, r, 0, r.length);
        return r;
    }

    private static byte[] hex(String s) {
        byte[] r = new byte[s.length() / 2];
        for (int i = 0; i < r.length; i++) r[i] = (byte) Integer.parseInt(s.substring(i * 2, i * 2 + 2), 16);
        return r;
    }

    private static void write(OutputStream o, byte[] msg) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        PB.varint(b, msg.length);
        b.write(msg, 0, msg.length);
        o.write(b.toByteArray());
        o.flush();
    }

    private static byte[] read(InputStream in) throws IOException {
        long len = 0;
        int shift = 0;
        while (true) {
            int c = in.read();
            if (c < 0) throw new IOException("closed");
            len |= (long) (c & 0x7f) << shift;
            if ((c & 0x80) == 0) break;
            shift += 7;
            if (shift > 28) throw new IOException("bad length");
        }
        if (len > 1 << 20) throw new IOException("too long");
        byte[] buf = new byte[(int) len];
        int off = 0;
        while (off < buf.length) {
            int n = in.read(buf, off, buf.length - off);
            if (n < 0) throw new IOException("closed");
            off += n;
        }
        return buf;
    }

    /** Tiny protobuf writer / reader (only what the two protocols need). */
    static final class PB {
        private final ByteArrayOutputStream b = new ByteArrayOutputStream();

        static void varint(ByteArrayOutputStream o, long v) {
            while ((v & ~0x7FL) != 0) {
                o.write((int) ((v & 0x7f) | 0x80));
                v >>>= 7;
            }
            o.write((int) v);
        }

        private void tag(int f, int wt) { varint(b, ((long) f << 3) | wt); }

        PB v(int f, long val) { tag(f, 0); varint(b, val); return this; }

        PB b(int f, byte[] d) { tag(f, 2); varint(b, d.length); b.write(d, 0, d.length); return this; }

        PB s(int f, String str) {
            try { return b(f, str.getBytes("UTF-8")); } catch (Exception e) { return this; }
        }

        PB m(int f, PB sub) { return b(f, sub.bytes()); }

        PB raw(byte[] d) { b.write(d, 0, d.length); return this; }

        byte[] bytes() { return b.toByteArray(); }

        static Map<Integer, Object> parse(byte[] d) throws IOException {
            Map<Integer, Object> m = new HashMap<>();
            int[] p = {0};
            while (p[0] < d.length) {
                long key = rv(d, p);
                int f = (int) (key >>> 3), wt = (int) (key & 7);
                if (wt == 0) m.put(f, rv(d, p));
                else if (wt == 2) {
                    int len = (int) rv(d, p);
                    if (len < 0 || p[0] + len > d.length) throw new IOException("bad field");
                    byte[] v = new byte[len];
                    System.arraycopy(d, p[0], v, 0, len);
                    p[0] += len;
                    m.put(f, v);
                } else if (wt == 5) p[0] += 4;
                else if (wt == 1) p[0] += 8;
                else throw new IOException("wire type " + wt);
            }
            return m;
        }

        private static long rv(byte[] d, int[] p) throws IOException {
            long r = 0;
            int shift = 0;
            while (true) {
                if (p[0] >= d.length) throw new IOException("truncated");
                int c = d[p[0]++] & 0xff;
                r |= (long) (c & 0x7f) << shift;
                if ((c & 0x80) == 0) return r;
                shift += 7;
                if (shift > 63) throw new IOException("varint");
            }
        }
    }
}
