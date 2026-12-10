package tn.dari.home;

import android.net.Uri;
import android.text.Html;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Latest posts of a web shortcut (for example the newest episodes of a series site), with their pictures:
 * first through the WordPress API when the site has one, otherwise read from the home page.
 * Answer: JSON [{t: title, a: picture, u: address}].
 */
final class WebNews {
    private static final String UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
    private static final int MAX = 12;

    static String fetch(String site) {
        Uri u = Uri.parse(site);
        String root = u.getScheme() + "://" + u.getHost();
        for (String type : new String[]{"episode", "episodes", "posts"}) {
            try {
                JSONArray r = wordpress(root + "/wp-json/wp/v2/" + type + "?per_page=" + MAX + "&_embed=wp:featuredmedia");
                if (r.length() >= 3) return r.toString();
            } catch (Exception ignored) { }
        }
        try {
            return page(site, u.getHost()).toString();
        } catch (Exception e) {
            return "[]";
        }
    }

    private static JSONArray wordpress(String api) throws Exception {
        JSONArray in = new JSONArray(get(api, "application/json"));
        JSONArray out = new JSONArray();
        for (int i = 0; i < in.length(); i++) {
            JSONObject p = in.getJSONObject(i);
            String t = text(p.optJSONObject("title") != null ? p.getJSONObject("title").optString("rendered") : "");
            String link = p.optString("link");
            String img = "";
            JSONObject emb = p.optJSONObject("_embedded");
            JSONArray fm = emb != null ? emb.optJSONArray("wp:featuredmedia") : null;
            if (fm != null && fm.length() > 0) {
                JSONObject m = fm.getJSONObject(0);
                img = m.optString("source_url");
                JSONObject sizes = m.optJSONObject("media_details") != null ? m.getJSONObject("media_details").optJSONObject("sizes") : null;
                if (sizes != null) for (String s : new String[]{"large", "medium_large"}) {
                    JSONObject z = sizes.optJSONObject(s);
                    if (z != null) { img = z.optString("source_url", img); break; }
                }
            }
            if (t.isEmpty() || link.isEmpty() || img.isEmpty()) continue;
            out.put(new JSONObject().put("t", t).put("a", img).put("u", link));
        }
        return out;
    }

    private static final Pattern A = Pattern.compile("<a\\s([^>]*?)href=[\"']([^\"']+)[\"']([^>]*)>(.*?)</a>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern IMG = Pattern.compile("<img\\s[^>]*>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern ATTR = Pattern.compile("(data-lazy-src|data-src|data-original|src|title|alt)=[\"']([^\"']*)[\"']", Pattern.CASE_INSENSITIVE);
    private static final Pattern BG = Pattern.compile("url\\(['\"]?([^'\")]+)['\"]?\\)", Pattern.CASE_INSENSITIVE);
    private static final Pattern OG = Pattern.compile("<meta[^>]+(?:property|name)=[\"'](?:og:image|twitter:image)[\"'][^>]+content=[\"']([^\"']+)[\"']", Pattern.CASE_INSENSITIVE);

    /** reads the links of the home page that lead to a post and carry a picture */
    private static JSONArray page(String site, String host) throws Exception {
        String html = get(site, "text/html");
        Map<String, String[]> found = new LinkedHashMap<>();
        Matcher m = A.matcher(html);
        while (m.find() && found.size() < MAX * 6) {
            String href = Html.fromHtml(m.group(2)).toString();
            Uri h = Uri.parse(href);
            if (h.getHost() == null || !h.getHost().endsWith(host.replaceFirst("^www\\.", ""))) continue;
            String path = h.getPath() == null ? "" : h.getPath();
            if (path.length() < 3 || path.matches(".*/(category|tag|page|genre|search|author)/.*")) continue;
            String attrs = m.group(1) + " " + m.group(3), inner = m.group(4);
            String title = attr(attrs, "title"), img = "";
            Matcher im = IMG.matcher(inner);
            if (im.find()) {
                String tag = im.group();
                img = first(tag, "data-lazy-src", "data-src", "data-original", "src");
                if (title.isEmpty()) title = attr(tag, "alt");
            }
            if (img.isEmpty()) {
                Matcher bg = BG.matcher(inner);
                if (bg.find()) img = bg.group(1);
            }
            if (title.isEmpty()) title = text(inner);
            if (title.isEmpty() || found.containsKey(href)) continue;
            if (img.startsWith("data:")) img = "";
            if (!img.isEmpty()) img = new URL(new URL(site), img).toString();
            found.put(href, new String[]{text(title), img});
        }
        // a series site: keep the episodes (and not the menu links)
        boolean eps = false;
        for (String k : found.keySet()) if (k.contains("/episode")) { eps = true; break; }
        JSONArray out = new JSONArray();
        int pages = 0;
        for (Map.Entry<String, String[]> e : found.entrySet()) {
            if (eps && !e.getKey().contains("/episode")) continue;
            String img = e.getValue()[1];
            if (img.isEmpty() && pages < 6) { // no picture in the list: take the one the post shares
                pages++;
                try {
                    Matcher og = OG.matcher(get(e.getKey(), "text/html"));
                    if (og.find()) img = og.group(1);
                } catch (Exception ignored) { }
            }
            if (img.isEmpty()) continue;
            out.put(new JSONObject().put("t", e.getValue()[0]).put("a", img).put("u", e.getKey()));
            if (out.length() >= MAX) break;
        }
        return out;
    }

    private static String attr(String tag, String name) {
        Matcher a = ATTR.matcher(tag);
        while (a.find()) if (a.group(1).equalsIgnoreCase(name)) return Html.fromHtml(a.group(2)).toString().trim();
        return "";
    }

    private static String first(String tag, String... names) {
        for (String n : names) {
            String v = attr(tag, n);
            if (!v.isEmpty() && !v.startsWith("data:")) return v;
        }
        return "";
    }

    private static String text(String html) {
        return Html.fromHtml(html.replaceAll("<[^>]+>", " ")).toString().replaceAll("\\s+", " ").trim();
    }

    private static String get(String url, String accept) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(12000);
        c.setRequestProperty("User-Agent", UA);
        c.setRequestProperty("Accept", accept);
        c.setRequestProperty("Accept-Language", "ar,fr;q=0.8");
        c.setInstanceFollowRedirects(true);
        if (c.getResponseCode() / 100 != 2) throw new Exception("HTTP " + c.getResponseCode());
        InputStream is = c.getInputStream();
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = is.read(buf)) > 0 && b.size() < 3_000_000) b.write(buf, 0, n);
        is.close();
        return b.toString("UTF-8");
    }
}
