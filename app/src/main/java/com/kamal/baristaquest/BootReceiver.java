package com.kamal.baristaquest;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Alarms do not survive a restart, an app update or a clock change, so set it again. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        Reminder.ensureChannel(c);
        Reminder.schedule(c);
    }
}
