import { useState } from "react";
import { Card, Input } from "../components/ui";
import { DEFAULT_TPL, Templates, TplKey } from "../lib/format";

const PASS = 0x7b2124fd;
const hash = (s: string) =>
  [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5);

const ITEMS: [TplKey, string, string][] = [
  ["viberHourly", "Viber – Hourly", "time demand dispatch mvar dg dgIs egb egbIs auxKw auxPct voltage frequency fgmo outage"],
  ["viberDemand", "Viber – Demand", "demand frequency fgmo"],
  ["viberSync", "Viber – Synchronise", "time"],
  ["viberShut", "Viber – Shutdown", "time"],
  ["viberOff", "Viber – Hourly (shutdown)", "time frequency voltage"],
  ["waHourly", "WhatsApp/SMS – Hourly", "time demand dispatch fgmo"],
  ["waSync", "WhatsApp/SMS – Synchronise", "time demand"],
  ["waShut", "WhatsApp/SMS – Shutdown", "time"],
  ["nldcHourly", "NLDC – Hourly", "time dispatch mvar"],
  ["nldcSync", "NLDC – Synchronise", "time"],
  ["nldcShut", "NLDC – Shutdown", "time"],
  ["nldcTotal", "NLDC – Total generation", "dispatch mvar kwh"],
  ["noDg", "Text when no DG runs", ""],
  ["noEgb", "Text when no EGB runs", ""],
  ["outageReason", "Outage reason line", "text"],
  ["nb", "N.B line", "text"],
];

export default function SettingsPage({ tpl, onChange, preview }: {
  tpl: Templates;
  onChange: (key: TplKey, value: string | null) => void;
  preview: (key: TplKey) => string;
}) {
  const [code, setCode] = useState("");
  const [open, setOpen] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [ask, setAsk] = useState("");

  const unlock = () => {
    const ok = hash(code) === PASS;
    setOpen(ok);
    setWrong(!ok);
    setCode("");
  };

  return (
    <>
      <Card title="✏️ Edit message words" right={open ? (
        <button className="text-sm font-medium text-indigo-600" onClick={() => setOpen(false)}>🔒 Lock</button>
      ) : undefined}>
        {!open ? (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input type="password" inputMode="numeric" placeholder="Passcode" autoComplete="off"
                value={code} onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && unlock()} />
              <button onClick={unlock} className="rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white">
                Unlock
              </button>
            </div>
            {wrong && <p className="text-sm text-rose-600">Wrong passcode</p>}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">
              Edit, add or remove any word or line. Words in {"{ }"} are filled in automatically.
              Changes are saved as you type.
            </p>
            {ITEMS.map(([key, title, vars]) => (
              <details key={key} className="rounded-lg border border-slate-200 p-3">
                <summary className="cursor-pointer text-sm font-semibold">{title}</summary>
                <textarea
                  aria-label={title}
                  rows={tpl[key].split("\n").length + 1}
                  className="mt-2 w-full rounded-lg border border-slate-300 p-2 font-mono text-sm"
                  value={tpl[key]}
                  onChange={(e) => onChange(key, e.target.value)}
                />
                {vars && (
                  <p className="break-words text-xs text-slate-500">
                    Auto words: {vars.split(" ").map((x) => `{${x}}`).join(" ")}
                  </p>
                )}
                {key in DEFAULT_TPL && preview(key) !== tpl[key] && (
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-100 p-2 text-xs">{preview(key)}</pre>
                )}
                <button className="mt-2 text-xs text-rose-600 underline"
                  onClick={() => {
                    if (ask !== key) return setAsk(key);
                    onChange(key, null);
                    setAsk("");
                  }}>
                  {ask === key ? "Tap again to reset" : "Reset to original"}
                </button>
              </details>
            ))}
          </div>
        )}
      </Card>
      <Card title="ℹ️ About">
        <p className="font-semibold">Hourly SMS</p>
        <p className="text-sm">Developed by Partho Saha</p>
        <p className="text-sm text-slate-500">Junior Engineer (Operation)</p>
      </Card>
    </>
  );
}
