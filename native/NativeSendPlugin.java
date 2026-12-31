package com.parthosaha.hourlysms;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.telephony.SmsManager;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

@CapacitorPlugin(name = "NativeSend", permissions = { @Permission(alias = "sms", strings = { Manifest.permission.SEND_SMS }) })
public class NativeSendPlugin extends Plugin {

    @PluginMethod
    public void sendSms(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            requestPermissionForAlias("sms", call, "smsPermission");
        } else {
            deliver(call);
        }
    }

    @PermissionCallback
    private void smsPermission(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) deliver(call);
        else call.reject("SMS permission denied");
    }

    private void deliver(PluginCall call) {
        try {
            JSArray numbers = call.getArray("numbers");
            Context context = getContext();
            SmsManager sms = Build.VERSION.SDK_INT >= 31 ? context.getSystemService(SmsManager.class) : SmsManager.getDefault();
            ArrayList<String> parts = sms.divideMessage(call.getString("text", ""));
            String action = context.getPackageName() + ".SENT." + System.nanoTime();
            final int total = numbers.length() * parts.size();
            final int[] count = { 0, 0 };
            final boolean[] finished = { false };
            final Runnable[] finish = new Runnable[1];
            BroadcastReceiver receiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context c, Intent i) {
                    count[0]++;
                    if (getResultCode() != Activity.RESULT_OK) count[1]++;
                    if (count[0] >= total) finish[0].run();
                }
            };
            finish[0] = () -> {
                if (finished[0]) return;
                finished[0] = true;
                context.unregisterReceiver(receiver);
                JSObject out = new JSObject();
                out.put("status", count[1] > 0 ? "failed" : count[0] >= total ? "sent" : "unknown");
                call.resolve(out);
            };
            ContextCompat.registerReceiver(context, receiver, new IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED);
            Intent intent = new Intent(action).setPackage(context.getPackageName());
            for (int n = 0; n < numbers.length(); n++) {
                ArrayList<PendingIntent> sent = new ArrayList<>();
                for (int p = 0; p < parts.size(); p++) {
                    sent.add(PendingIntent.getBroadcast(context, n * 100 + p, intent, PendingIntent.FLAG_IMMUTABLE));
                }
                sms.sendMultipartTextMessage(numbers.getString(n), null, parts, sent, null);
            }
            new Handler(Looper.getMainLooper()).postDelayed(finish[0], 60000);
        } catch (Exception e) {
            call.reject("SMS failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void setReminder(PluginCall call) {
        HourlyAlarm.save(getContext(), call.getBoolean("on", false), call.getInt("minute", 0));
        call.resolve();
    }

    @PluginMethod
    public void testReminder(PluginCall call) {
        HourlyAlarm.test(getContext());
        call.resolve();
    }

    @PluginMethod
    public void reminderStatus(PluginCall call) {
        Context c = getContext();
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PowerManager power = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        JSObject out = new JSObject();
        out.put("notifications", NotificationManagerCompat.from(c).areNotificationsEnabled());
        out.put("exact", Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms());
        out.put("battery", power.isIgnoringBatteryOptimizations(c.getPackageName()));
        call.resolve(out);
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", getContext().getPackageName(), null)));
        call.resolve();
    }

    @PluginMethod
    public void share(PluginCall call) {
        JSArray apps = call.getArray("packages");
        for (int i = 0; i < apps.length(); i++) {
            try {
                Intent intent = new Intent(Intent.ACTION_SEND)
                    .setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, call.getString("text", ""))
                    .setPackage(apps.getString(i));
                getActivity().startActivity(intent);
                call.resolve();
                return;
            } catch (Exception ignored) {}
        }
        call.reject("App not installed");
    }

    @PluginMethod
    public void pickContact(PluginCall call) {
        startActivityForResult(call, new Intent(Intent.ACTION_PICK, Phone.CONTENT_URI), "contactPicked");
    }

    @ActivityCallback
    private void contactPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() == Activity.RESULT_OK && data != null && data.getData() != null) {
            String[] columns = { Phone.DISPLAY_NAME, Phone.NUMBER };
            try (Cursor c = getContext().getContentResolver().query(data.getData(), columns, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    out.put("name", c.getString(0));
                    out.put("number", c.getString(1));
                }
            }
        }
        call.resolve(out);
    }
}
