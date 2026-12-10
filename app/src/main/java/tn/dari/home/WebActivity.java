package tn.dari.home;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/**
 * Small built-in browser for the web shortcuts of the home screen (Google TV often has no browser).
 * The remote moves a mouse pointer: arrows move it (faster when held), OK clicks, the pointer scrolls
 * the page at the edges, BACK goes back. Pop-ups and redirections to other sites are blocked.
 */
public class WebActivity extends Activity {
    private WebView web;
    private FrameLayout root;
    private Pointer ptr;
    private View fullView;
    private WebChromeClient.CustomViewCallback fullCb;
    private String home = "";
    private int repeat;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        String url = getIntent().getStringExtra("url");
        if (url == null) { finish(); return; }
        Uri u = Uri.parse(url);
        home = base(u.getHost());

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportMultipleWindows(false);          // no pop-up windows
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(false);
        // a desktop browser: these sites show their full TV-size layout
        s.setUserAgentString(s.getUserAgentString().replace("Mobile ", "").replace("; wv", ""));
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri t = r.getUrl();
                String sc = t.getScheme();
                if (!"http".equals(sc) && !"https".equals(sc)) return true;   // intent:, market:... ads
                return !base(t.getHost()).equals(home);                        // other sites: blocked
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, CustomViewCallback cb) {   // full-screen video
                if (fullView != null) { cb.onCustomViewHidden(); return; }
                fullView = view;
                fullCb = cb;
                root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                ptr.bringToFront();
            }

            @Override
            public void onHideCustomView() { exitFull(); }
        });
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        ptr = new Pointer(this);
        root.addView(ptr, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        web.loadUrl(url);
    }

    /** "www.qrmzi.tv" and "m.qrmzi.tv" count as the same site. */
    private static String base(String host) {
        if (host == null) return "";
        String[] p = host.toLowerCase().split("\\.");
        return p.length <= 2 ? host.toLowerCase() : p[p.length - 2] + "." + p[p.length - 1];
    }

    private void exitFull() {
        if (fullView == null) return;
        root.removeView(fullView);
        fullView = null;
        if (fullCb != null) fullCb.onCustomViewHidden();
        fullCb = null;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        switch (k) {
            case KeyEvent.KEYCODE_DPAD_UP:
            case KeyEvent.KEYCODE_DPAD_DOWN:
            case KeyEvent.KEYCODE_DPAD_LEFT:
            case KeyEvent.KEYCODE_DPAD_RIGHT:
                if (down) {
                    repeat = e.getRepeatCount() == 0 ? 0 : repeat + 1;
                    float step = Math.min(14 + repeat * 5, 60) * getResources().getDisplayMetrics().density;
                    float dx = k == KeyEvent.KEYCODE_DPAD_LEFT ? -step : k == KeyEvent.KEYCODE_DPAD_RIGHT ? step : 0;
                    float dy = k == KeyEvent.KEYCODE_DPAD_UP ? -step : k == KeyEvent.KEYCODE_DPAD_DOWN ? step : 0;
                    ptr.move(dx, dy);
                }
                return true;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
                if (down && e.getRepeatCount() == 0) tap(ptr.x, ptr.y);
                return true;
            case KeyEvent.KEYCODE_BACK:
                if (!down) return true;
                if (fullView != null) { exitFull(); return true; }
                if (web.canGoBack()) web.goBack(); else finish();
                return true;
            default:
                return super.dispatchKeyEvent(e);
        }
    }

    /** a finger tap where the pointer is */
    private void tap(float x, float y) {
        View target = fullView != null ? fullView : web;
        int[] o = new int[2];
        target.getLocationOnScreen(o);
        float tx = x - o[0], ty = y - o[1];
        long t = SystemClock.uptimeMillis();
        MotionEvent d = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, tx, ty, 0);
        MotionEvent u = MotionEvent.obtain(t, t + 60, MotionEvent.ACTION_UP, tx, ty, 0);
        d.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN);
        u.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN);
        target.dispatchTouchEvent(d);
        target.dispatchTouchEvent(u);
        d.recycle();
        u.recycle();
        ptr.flash();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** The mouse pointer drawn over the page; it scrolls the page when it reaches an edge. */
    private class Pointer extends View {
        float x = -1, y = -1;
        private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path arrow = new Path();
        private long flashAt;

        Pointer(Context c) {
            super(c);
            float d = c.getResources().getDisplayMetrics().density;
            fill.setColor(Color.WHITE);
            line.setColor(Color.BLACK);
            line.setStyle(Paint.Style.STROKE);
            line.setStrokeWidth(1.6f * d);
            ring.setColor(0x660A84FF);
            float s = 22 * d;
            arrow.moveTo(0, 0);
            arrow.lineTo(0, s);
            arrow.lineTo(s * 0.28f, s * 0.74f);
            arrow.lineTo(s * 0.5f, s * 1.12f);
            arrow.lineTo(s * 0.64f, s * 1.04f);
            arrow.lineTo(s * 0.43f, s * 0.67f);
            arrow.lineTo(s * 0.78f, s * 0.67f);
            arrow.close();
            setWillNotDraw(false);
        }

        void move(float dx, float dy) {
            if (x < 0) { x = getWidth() / 2f; y = getHeight() / 2f; }
            float nx = x + dx, ny = y + dy, m = 4;
            // at an edge, the page scrolls instead
            if (fullView == null) {
                if (ny < m && dy < 0) { web.scrollBy(0, (int) dy * 3); ny = m; }
                if (ny > getHeight() - m && dy > 0) { web.scrollBy(0, (int) dy * 3); ny = getHeight() - m; }
                if (nx < m && dx < 0) { web.scrollBy((int) dx * 2, 0); nx = m; }
                if (nx > getWidth() - m && dx > 0) { web.scrollBy((int) dx * 2, 0); nx = getWidth() - m; }
            }
            x = Math.max(0, Math.min(getWidth() - 1, nx));
            y = Math.max(0, Math.min(getHeight() - 1, ny));
            invalidate();
        }

        void flash() {
            flashAt = SystemClock.uptimeMillis();
            invalidate();
        }

        @Override
        protected void onDraw(Canvas c) {
            if (x < 0) { x = getWidth() / 2f; y = getHeight() / 2f; }
            long since = SystemClock.uptimeMillis() - flashAt;
            if (since < 250) {
                c.drawCircle(x, y, 26 * getResources().getDisplayMetrics().density * (1 - since / 400f), ring);
                postInvalidateDelayed(16);
            }
            c.save();
            c.translate(x, y);
            c.drawPath(arrow, fill);
            c.drawPath(arrow, line);
            c.restore();
        }
    }
}
