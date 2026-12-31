package com.parthosaha.hourlysms;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.util.Calendar;

/** Hourly reminder as an alarm-clock alarm, which Android delivers even while idle. */
public class HourlyAlarm extends BroadcastReceiver {
    private static final String CHANNEL = "hourly_alarm";

    static void save(Context c, boolean on, int minute) {
        c.getSharedPreferences("reminder", 0).edit().putBoolean("on", on).putInt("minute", minute).apply();
        schedule(c);
    }

    static void schedule(Context c) {
        SharedPreferences saved = c.getSharedPreferences("reminder", 0);
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        alarms.cancel(pending(c, 1));
        if (!saved.getBoolean("on", false)) return;
        Calendar next = Calendar.getInstance();
        next.set(Calendar.MINUTE, saved.getInt("minute", 0));
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis() + 1000) next.add(Calendar.HOUR_OF_DAY, 1);
        set(c, next.getTimeInMillis(), 1);
    }

    static void test(Context c) {
        set(c, System.currentTimeMillis() + 60000, 2);
    }

    private static void set(Context c, long at, int id) {
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(c, id));
        } else {
            alarms.setAlarmClock(new AlarmManager.AlarmClockInfo(at, openApp(c)), pending(c, id));
        }
    }

    private static PendingIntent pending(Context c, int id) {
        return PendingIntent.getBroadcast(c, id, new Intent(c, HourlyAlarm.class),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static PendingIntent openApp(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        // after a restart or an app update only set the alarm again
        if (intent.getAction() == null) show(c);
        schedule(c);
    }

    private void show(Context c) {
        NotificationManager manager = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "Hourly reminder", NotificationManager.IMPORTANCE_HIGH);
            channel.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
            channel.enableVibration(true);
            manager.createNotificationChannel(channel);
        }
        manager.notify(100, new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Hourly SMS")
            .setContentText("Time to send the hourly report")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setContentIntent(openApp(c))
            .setAutoCancel(true)
            .build());
    }
}
