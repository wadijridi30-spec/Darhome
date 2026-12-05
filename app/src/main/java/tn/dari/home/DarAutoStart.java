package tn.dari.home;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;

/**
 * Opens Dar Accueil whenever the TV's own home screen comes up
 * (TV switched on, Home button, end of another app).
 * It only listens to the home-screen apps listed in res/xml/dar_autostart.xml,
 * reads nothing on screen, and does nothing else.
 */
public class DarAutoStart extends AccessibilityService {

    private long last = 0;

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        if (e.getPackageName() == null || getPackageName().contentEquals(e.getPackageName())) return;
        long now = SystemClock.elapsedRealtime();
        if (now - last < 1500) return; // ignore bursts of events
        last = now;
        Intent i = new Intent(this, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        try { startActivity(i); } catch (Exception ignored) { }
    }

    @Override
    public void onInterrupt() { }
}
