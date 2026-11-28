package com.kamal.baristaquest;

import android.content.Context;
import android.webkit.JavascriptInterface;

/**
 * What the page can call. Exposed as window.BQNative, and only present inside the APK —
 * the page checks for it and hides the reminder settings in a browser.
 */
public class Bridge {
    private final Context c;

    Bridge(Context c) { this.c = c.getApplicationContext(); }

    /** The page passes the day's mission so the notification says something useful. */
    @JavascriptInterface
    public void setReminder(boolean on, int hour, int minute, String title, String body) {
        Reminder.set(c, on, hour, minute, title, body);
    }

    @JavascriptInterface
    public boolean reminderOn() { return Reminder.on(c); }

    @JavascriptInterface
    public int reminderHour() { return Reminder.hour(c); }

    @JavascriptInterface
    public int reminderMinute() { return Reminder.minute(c); }

    /** True when the system will let us fire at the exact minute rather than roughly. */
    @JavascriptInterface
    public boolean exactAllowed() {
        try {
            android.app.AlarmManager am = (android.app.AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            return android.os.Build.VERSION.SDK_INT < 31 || (am != null && am.canScheduleExactAlarms());
        } catch (Throwable t) {
            return false;
        }
    }
}
