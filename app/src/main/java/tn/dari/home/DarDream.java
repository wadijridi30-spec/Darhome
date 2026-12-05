package tn.dari.home;

import android.annotation.SuppressLint;
import android.service.dreams.DreamService;
import android.webkit.WebSettings;
import android.webkit.WebView;

/**
 * The system screensaver: shows the same animated scenes as the home screen
 * (index.html opened with #veille). Any button on the remote wakes the TV.
 */
public class DarDream extends DreamService {

    private WebView web;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setInteractive(false);
        setFullscreen(true);

        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false); // videos in the screensaver
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html#veille");
    }

    @Override
    public void onDetachedFromWindow() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDetachedFromWindow();
    }
}
