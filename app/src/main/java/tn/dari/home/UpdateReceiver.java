package tn.dari.home;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** Answer of the Android installer for an update of Dar Accueil. */
public class UpdateReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            // Android asks the user to confirm: show its "Install" screen
            Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { c.startActivity(confirm); } catch (Exception ignored) { }
            }
            return;
        }
        MainActivity m = MainActivity.live;
        if (m == null) return;
        if (st == PackageInstaller.STATUS_SUCCESS) {
            m.rJs("window.darUpdProg&&darUpdProg(100,'ok')");
        } else {
            String msg = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            m.rJs("window.darUpdProg&&darUpdProg(-1," + org.json.JSONObject.quote(msg == null ? "" : msg) + ")");
        }
    }
}
