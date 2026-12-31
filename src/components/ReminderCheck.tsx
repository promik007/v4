import { useEffect, useState } from "react";
import { Native, isApp } from "../lib/native";
import { Card } from "./ui";

export default function ReminderCheck() {
  const [s, setS] = useState<{ notifications: boolean; exact: boolean; battery: boolean }>();
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!isApp) return;
    const check = () => Native.reminderStatus().then(setS).catch(() => setNote("Status not available"));
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  if (!isApp) return null;
  const rows: [string, boolean | undefined][] = [
    ["Notifications allowed", s?.notifications],
    ["Exact alarm allowed", s?.exact],
    ["Battery unrestricted", s?.battery],
  ];
  const btn = "rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium";
  return (
    <Card title="🔔 Reminder check">
      <div className="space-y-2 text-sm">
        {rows.map(([label, ok]) => (
          <div key={label} className="flex justify-between">
            <span>{label}</span>
            <b className={ok ? "text-emerald-600" : "text-rose-600"}>{ok ? "✔ OK" : "✖ Fix"}</b>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={() => Native.openAppSettings()}>Open app settings</button>
          <button className={btn} onClick={() => Native.testReminder().then(() => setNote("Close the app now. The test rings in 1 minute."))}>
            Test in 1 minute
          </button>
        </div>
        {note && <p className="text-slate-600">{note}</p>}
      </div>
    </Card>
  );
}
