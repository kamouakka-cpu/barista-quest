package com.kamal.baristaquest;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;

import java.util.Calendar;

/**
 * One daily training reminder.
 *
 * Android has no repeating-exact alarm that survives Doze, so this keeps a single alarm for
 * the next occurrence and sets the following one each time it fires. BootReceiver sets it
 * again after a restart, an app update or a clock change, because alarms do not survive those.
 */
final class Reminder {

    static final String CHANNEL = "training_v1";
    private static final String PREFS = "bq_reminder";
    private static final int CODE = 1;

    private Reminder() {}

    private static SharedPreferences sp(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean on(Context c)     { return sp(c).getBoolean("on", false); }
    static int hour(Context c)       { return sp(c).getInt("hour", 7); }
    static int minute(Context c)     { return sp(c).getInt("minute", 30); }
    static String title(Context c)   { return sp(c).getString("title", "Barista Quest"); }
    static String body(Context c)    { return sp(c).getString("body", "Time to train."); }

    /** Called from the page. Stores the choice and the text, then arms the next alarm. */
    static void set(Context c, boolean on, int hour, int minute, String title, String body) {
        sp(c).edit()
                .putBoolean("on", on)
                .putInt("hour", Math.max(0, Math.min(23, hour)))
                .putInt("minute", Math.max(0, Math.min(59, minute)))
                .putString("title", title == null || title.isEmpty() ? "Barista Quest" : title)
                .putString("body", body == null || body.isEmpty() ? "Time to train." : body)
                .commit();
        schedule(c);
    }

    static void ensureChannel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Training reminder", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Your daily Barista Quest mission");
        ch.enableVibration(true);
        ch.enableLights(true);
        ch.setLightColor(Color.parseColor("#E0A458"));
        nm.createNotificationChannel(ch);
    }

    /** The next time the chosen hour and minute comes round; today if it has not passed yet. */
    private static long nextAt(Context c) {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour(c));
        cal.set(Calendar.MINUTE, minute(c));
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 1000L) cal.add(Calendar.DAY_OF_YEAR, 1);
        return cal.getTimeInMillis();
    }

    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(c, CODE,
                new Intent(c, AlarmReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        if (!on(c)) { am.cancel(pi); return; }

        long at = nextAt(c);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        try {
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) {
            // the user revoked exact alarms; an approximate reminder is still better than none
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    /** Posts the reminder, unless the app is already open in front of the user. */
    static void fire(Context c) {
        if (!on(c)) return;
        if (!MainActivity.foreground) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                ensureChannel(c);
                PendingIntent open = PendingIntent.getActivity(c, 0,
                        new Intent(c, MainActivity.class)
                                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

                Notification n = new Notification.Builder(c, CHANNEL)
                        .setSmallIcon(R.drawable.ic_note)
                        .setColor(Color.parseColor("#E0A458"))
                        .setContentTitle(title(c))
                        .setContentText(body(c))
                        .setStyle(new Notification.BigTextStyle().bigText(body(c)))
                        .setAutoCancel(true)
                        .setContentIntent(open)
                        .build();
                nm.notify(CODE, n);
            }
        }
        schedule(c); // arm tomorrow's
    }
}
