import { LocalNotifications } from "@capacitor/local-notifications";
import { Native, isApp } from "./lib/native";
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_EVENTS,
  DEFAULT_NLDC,
  DEFAULT_TPL,
  Templates,
  compose,
  DEFAULT_VIBER,
  DEFAULT_WA,
  Events,
  hhmm,
  NldcData,
  ViberData,
  WaData,
  pad,
} from "./lib/format";
import { Contacts, LogItem, initialContacts, useLocal } from "./lib/storage";
import { PageCtx, Selected } from "./lib/ctx";
import { Log } from "./components/ui";
import ViberPage from "./pages/ViberPage";
import WhatsAppSmsPage from "./pages/WhatsAppSmsPage";
import NldcPage from "./pages/NldcPage";
import SettingsPage from "./pages/SettingsPage";

type Tab = "viber" | "wa" | "nldc";

const TABS: { id: Tab; label: string; sub: string; icon: string; active: string }[] = [
  { id: "viber", label: "Viber", sub: "Full report", icon: "💜", active: "bg-indigo-600 text-white shadow-lg" },
  { id: "wa", label: "SMS + WhatsApp", sub: "Short report", icon: "💬", active: "bg-indigo-600 text-white shadow-lg" },
  { id: "nldc", label: "NLDC SMS", sub: "Time/MW/MVAR", icon: "📟", active: "bg-indigo-600 text-white shadow-lg" },
];

let audio: AudioContext | null = null;
const unlockAudio = () => {
  try {
    audio ??= new (window.AudioContext || (window as any).webkitAudioContext)();
    void audio.resume();
  } catch {
    /* ignore */
  }
};
const beep = () => {
  unlockAudio();
  const ctx = audio;
  if (!ctx) return;
  [0, 0.3, 0.6].forEach((t) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    o.connect(g);
    g.connect(ctx.destination);
    g.gain.setValueAtTime(0.2, ctx.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.25);
    o.start(ctx.currentTime + t);
    o.stop(ctx.currentTime + t + 0.25);
  });
};

/** the latest reminder time that has already passed */
const slotOf = (now: Date, minute: number) => {
  const s = new Date(now);
  s.setMinutes(minute, 0, 0);
  if (s > now) s.setHours(s.getHours() - 1);
  return s;
};

const stamp = (d: Date) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${hhmm(d)} hrs`;

export default function App() {
  const [tab, setTab] = useLocal<{ id: Tab }>("rpt2.tab", { id: "viber" });
  const [viber, setViber] = useLocal<ViberData>("rpt2.viber", DEFAULT_VIBER);
  const [wa, setWa] = useLocal<WaData>("rpt2.wa", DEFAULT_WA);
  const [nldc, setNldc] = useLocal<NldcData>("rpt2.nldc", DEFAULT_NLDC);
  const [contacts, setContacts] = useLocal<Contacts>("rpt2.contacts", initialContacts());
  const [log, setLog] = useLocal<{ items: LogItem[] }>("rpt3.log", { items: [] });
  const [remind, setRemind] = useLocal<{ on: boolean; minute: number }>(
    "rpt2.remind",
    { on: true, minute: 0 }
  );
  const [events, setEvents] = useLocal<Events>("rpt2.events", DEFAULT_EVENTS);
  const [sel, setSel] = useLocal<Selected>("rpt3.sel", {
    viber: "hourly",
    wa: "hourly",
    nldc: "hourly",
  });
  const [custom, setCustom] = useLocal<Partial<Templates>>("rpt4.tpl", {});
  // also update wording saved by the previous version
  const tpl = Object.fromEntries(
    Object.entries({ ...DEFAULT_TPL, ...custom }).map(([k, t]) => [
      k,
      String(t).replace(/\bNLC\b/g, "NLDC").replace(/FGMO\s*:/g, "FGMO "),
    ])
  ) as Templates;
  const [clock, setClock] = useState(new Date());
  const [alert, setAlert] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [showRemind, setShowRemind] = useState(false);
  const lastFired = useRef("");

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2200);
  };

  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudio);
    return () => window.removeEventListener("pointerdown", unlockAudio);
  }, []);

  useEffect(() => {
    lastFired.current = String(+slotOf(new Date(), remind.minute));
    const id = setInterval(() => {
      const n = new Date();
      setClock(n);
      const slot = slotOf(n, remind.minute);
      if (!remind.on || lastFired.current === String(+slot)) return;
      lastFired.current = String(+slot);
      const msg = `⏰ ${hhmm(slot)} hrs – Hourly report time! Update data & send.`;
      setAlert(msg);
      beep();
      if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("Hourly SMS", { body: msg });
        }
      } catch {
        /* Android Chrome does not allow this constructor */
      }
    }, 1000);
    return () => clearInterval(id);
  }, [remind.on, remind.minute]);

  // app: Android keeps this hourly notification even when the app is closed
  useEffect(() => {
    if (!isApp) return;
    (async () => {
      await LocalNotifications.cancel({ notifications: [{ id: 1 }] });
      if (!remind.on) return;
      const p = await LocalNotifications.requestPermissions();
      if (p.display !== "granted") return flash("Allow notifications for reminders");
      await LocalNotifications.schedule({
        notifications: [{
          id: 1,
          title: "Hourly SMS",
          body: "Time to send the hourly report",
          schedule: { on: { minute: remind.minute, second: 0 }, allowWhileIdle: true },
        }],
      });
    })().catch(() => flash("Could not set the reminder"));
  }, [remind.on, remind.minute]);

  const sending = useRef(false);
  const enableNotif = async () => {
    if (isApp) {
      const p = await LocalNotifications.requestPermissions();
      return flash(p.display === "granted" ? "Notifications enabled" : "Notification blocked");
    }
    if (!("Notification" in window)) return flash("Notification not supported");
    const p = await Notification.requestPermission();
    flash(p === "granted" ? "Notifications enabled" : "Notification blocked");
  };

  const ctx: PageCtx = {
    sendSms: async (numbers, text, channel) => {
      if (text.includes("--")) return flash("Fill all fields first");
      if (!isApp) return ctx.go(`sms:${numbers.join(",")}?&body=${encodeURIComponent(text)}`, channel, text);
      if (sending.current) return;
      sending.current = true;
      flash("Sending…");
      let status = "failed";
      try {
        status = (await Native.sendSms({ numbers, text })).status;
      } catch (e: any) {
        setAlert(e?.message || "SMS failed");
      }
      sending.current = false;
      if (status === "sent") flash("SMS sent ✔");
      else setAlert(status === "failed" ? "SMS NOT SENT – check SIM, balance and permission" : "No confirmation – check the Messages app");
      setLog((l) => ({
        items: [{ at: stamp(new Date()), channel: `${channel} (${status})`, text }, ...l.items].slice(0, 60),
      }));
    },
    share: async (packages, text, channel, url) => {
      if (!isApp) {
        await ctx.copy(text);
        return ctx.go(url, channel, text);
      }
      try {
        await Native.share({ text, packages });
      } catch {
        return flash(`${channel} is not installed`);
      }
      setLog((l) => ({ items: [{ at: stamp(new Date()), channel, text }, ...l.items].slice(0, 60) }));
    },
    flash,
    now: clock,
    sms: (k) => compose(k, { viber, wa, nldc, events, now: clock }, tpl),
    events,
    setEvents,
    sel,
    pick: (page, key) => setSel((x) => ({ ...x, [page]: key })),
    copy: async (text) => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      flash("Copied ✔");
    },
    go: (url, channel, text) => {
      setLog((l) => ({
        items: [{ at: stamp(new Date()), channel, text }, ...l.items].slice(0, 60),
      }));
      window.location.href = url;
    },
  };

  const syncWa = () => {
    setWa((d) => ({ ...d, demand: viber.demand, dispatch: viber.dispatch, fgmo: viber.fgmo }));
    flash("Copied values from Viber");
  };
  const syncNldc = () => {
    setNldc((d) => ({ ...d, dispatch: viber.dispatch, vars: viber.vars }));
    flash("Copied values from Viber");
  };

  const setC = (k: keyof Contacts) => (c: Contacts[typeof k]) =>
    setContacts((x) => ({ ...x, [k]: c }));

  const next = new Date(clock);
  next.setHours(
    clock.getMinutes() >= remind.minute ? clock.getHours() + 1 : clock.getHours(),
    remind.minute,
    0,
    0
  );
  const diff = Math.max(0, Math.floor((+next - +clock) / 1000));
  const countdown = `${pad(Math.floor(diff / 3600))}:${pad(Math.floor((diff % 3600) / 60))}:${pad(diff % 60)}`;

  const channelFilter: Record<Tab, string[]> = {
    viber: ["Viber"],
    wa: ["WhatsApp", "SMS"],
    nldc: ["NLDC SMS"],
  };
  const pageLog = log.items.filter((l) => channelFilter[tab.id].includes(l.channel));

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <header className="bg-indigo-600 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-lg font-bold sm:text-2xl">⚡ Hourly SMS</h1>
            <p className="text-xs text-white/80">Viber • WhatsApp • SMS • NLDC</p>
          </div>
          <div className="text-right">
            <div className="font-mono text-xl font-semibold sm:text-2xl">
              {hhmm(clock)}:{pad(clock.getSeconds())} hrs
            </div>
            <div className="mt-1 flex justify-end gap-2">
              <button
                onClick={() => setRemind({ ...remind, on: !remind.on })}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  remind.on ? "bg-white text-indigo-600" : "bg-white/15"
                }`}
              >
                ⏰ Reminder {remind.on ? "ON" : "OFF"}
              </button>
              <button
                aria-label="Settings"
                onClick={() => setShowRemind((v) => !v)}
                className="rounded-lg bg-white/15 px-3 py-1.5 text-sm"
              >
                {showRemind ? "← Back" : "⚙ Settings"}
              </button>
            </div>
            {remind.on && (
              <div className="mt-1 text-xs text-white/80">
                next in <span className="font-mono">{countdown}</span>
              </div>
            )}
          </div>
        </div>
        {showRemind && (
          <div className="border-t border-white/10 bg-black/15">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span>Reminder at minute</span>
              <input
                type="number"
                min={0}
                max={59}
                className="w-16 rounded-lg bg-white px-2 py-1 text-slate-900"
                value={remind.minute}
                onChange={(e) =>
                  setRemind({
                    ...remind,
                    minute: Math.min(59, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
              />
              <button onClick={enableNotif} className="rounded-lg bg-white/15 px-3 py-1.5">
                Enable notification
              </button>
              <button onClick={beep} className="rounded-lg bg-white/15 px-3 py-1.5">
                Test sound
              </button>
              <span className="text-xs text-white/80">
                Keep this page open for the alert. SMS can’t be auto-sent – tap Send, then press Send in the app.
              </span>
            </div>
          </div>
        )}
      </header>

      {alert && (
        <div className="sticky top-0 z-30 bg-amber-400 text-slate-900 shadow">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
            <span className="font-medium">{alert}</span>
            <button onClick={() => setAlert(null)} className="rounded bg-slate-900 px-3 py-1 text-sm text-white">
              OK
            </button>
          </div>
        </div>
      )}

      {!showRemind && (<>
      {/* Page switcher */}
      <nav className="sticky top-0 z-20 border-b border-slate-200 bg-slate-100/95 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-3 gap-2 px-3 py-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab({ id: t.id });
                window.scrollTo({ top: 0 });
              }}
              className={`rounded-xl px-2 py-2.5 text-center transition ${
                tab.id === t.id ? t.active : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="text-lg leading-none">{t.icon}</div>
              <div className="mt-1 text-sm font-semibold leading-tight">{t.label}</div>
              <div className={`hidden text-[11px] sm:block ${tab.id === t.id ? "text-white/80" : "text-slate-400"}`}>
                {t.sub}
              </div>
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {tab.id === "viber" && (
          <ViberPage
            data={viber}
            setData={setViber}
            contacts={contacts.viber}
            setContacts={setC("viber")}
            ctx={ctx}
          />
        )}
        {tab.id === "wa" && (
          <WhatsAppSmsPage
            data={wa}
            setData={setWa}
            waContacts={contacts.wa}
            setWaContacts={setC("wa")}
            smsContacts={contacts.sms}
            setSmsContacts={setC("sms")}
            ctx={ctx}
            onSyncViber={syncWa}
            viberDemand={viber.demand}
            setViberDemand={(v) => setViber((d) => ({ ...d, demand: v }))}
          />
        )}
        {tab.id === "nldc" && (
          <NldcPage
            data={nldc}
            setData={setNldc}
            contacts={contacts.nldc}
            setContacts={setC("nldc")}
            ctx={ctx}
            onSyncViber={syncNldc}
          />
        )}
        <Log
          items={pageLog}
          onClear={() =>
            setLog((l) => ({
              items: l.items.filter((x) => !channelFilter[tab.id].includes(x.channel)),
            }))
          }
        />
      </main>
      </>)}
      {showRemind && (
        <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
          <SettingsPage
            tpl={tpl}
            preview={ctx.sms}
            onChange={(k, val) =>
              setCustom((c) => {
                const next = { ...c };
                if (val === null) delete next[k];
                else next[k] = val;
                return next;
              })
            }
          />
        </main>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-5 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
