package com.kamal.baristaquest;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fires at the chosen time: posts the reminder and arms tomorrow's. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        Reminder.fire(c);
    }
}
