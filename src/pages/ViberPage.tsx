import {
  Card,
  Chip,
  Message,
  Num,
  OptionPicker,
  Optional,
  Row,
  Saved,
  TimePick,
} from "../components/ui";
import {
  DG_COUNT,
  EGB_COUNT,
  ViberData,
  calcAuxPct,
  isZero,
} from "../lib/format";
import { PageCtx, noteSetter } from "../lib/ctx";
import { VIBER } from "../lib/native";
import { Contact, intl } from "../lib/storage";

interface Props {
  data: ViberData;
  setData: (f: (d: ViberData) => ViberData) => void;
  contacts: Contact[];
  setContacts: (c: Contact[]) => void;
  ctx: PageCtx;
}

export default function ViberPage({ data, setData, contacts, setContacts, ctx }: Props) {
  const set = <K extends keyof ViberData>(k: K, v: ViberData[K]) =>
    setData((d) => ({ ...d, [k]: v }));
  const setNote = noteSetter<ViberData>(setData);
  const toggle = (key: "dg" | "egb", n: number) =>
    setData((d) => ({
      ...d,
      [key]: d[key].includes(n) ? d[key].filter((x) => x !== n) : [...d[key], n],
    }));
  const rp = { notes: data.notes, setNote };
  const { now, events, setEvents } = ctx;
  const sel = ctx.sel.viber;
  const keys = { hourly: "viberHourly", demand: "viberDemand", sync: "viberSync", shut: "viberShut", off: "viberOff" } as const;
  const text = ctx.sms(keys[sel as keyof typeof keys]);
  const n = (k: "demand" | "dispatch" | "vars" | "auxKw" | "voltage" | "frequency" | "outage", unit: string, label?: string) => (
    <Num label={label} unit={unit} value={data[k]} onChange={(x) => set(k, x)} />
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-4">
        <OptionPicker
          value={sel}
          onChange={(k) => ctx.pick("viber", k)}
          options={[
            ["hourly", "1. Hourly SMS"],
            ["demand", "2. Demand SMS"],
            ["sync", "3. Synchronise SMS"],
            ["shut", "4. Shutdown SMS"],
            ["off", "5. Hourly SMS (plant shutdown)"],
          ]}
        />
        <Card title="📝 Data">
          <div className="space-y-3">
            {sel === "hourly" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <Row label="NLDC Demand" noteKey="demand" {...rp}>{n("demand", "MW")}</Row>
                  
                </div>
                <Row label="Dispatch" noteKey="dispatch" {...rp}>
                  <div className="grid grid-cols-2 gap-2">{n("dispatch", "MW")}{n("vars", "Mvar")}</div>
                </Row>
                {(["dg", "egb"] as const).map((u) => (
                  <Row key={u} label={`${u.toUpperCase()} Running`} noteKey={u} {...rp}>
                    <div className="grid grid-cols-6 gap-1.5">
                      {Array.from({ length: u === "dg" ? DG_COUNT : EGB_COUNT }, (_, i) => i + 1).map((i) => (
                        <Chip key={i} on={data[u].includes(i)} onClick={() => toggle(u, i)}>
                          {i}
                        </Chip>
                      ))}
                    </div>
                    <button className="mt-2 text-xs text-slate-500 underline" onClick={() => set(u, [])}>
                      clear
                    </button>
                  </Row>
                ))}
                <Row label="Auxiliary Consumption" noteKey="aux" {...rp}>
                  <div className="grid grid-cols-2 gap-2">
                    {n("auxKw", "kW")}
                    <Num unit={`% (auto ${calcAuxPct(data.auxKw, data.dispatch) || "--"})`}
                      value={data.auxPctManual} onChange={(x) => set("auxPctManual", x)} />
                  </div>
                </Row>
                <div className="grid grid-cols-2 gap-2">
                  <Row label="Voltage" noteKey="voltage" {...rp}>{n("voltage", "KV")}</Row>
                  <Row label="Freq." noteKey="freq" {...rp}>{n("frequency", "Hz")}</Row>
                </div>
                <Row label="FGMO" noteKey="fgmo" {...rp}>
                  <FgmoSwitch on={data.fgmo} onChange={(x) => set("fgmo", x)} />
                </Row>
                <Row label="Outage this month" noteKey="outage" {...rp}>{n("outage", "hrs")}</Row>
                <Optional title="Outage reason" placeholder="Write outage reason…"
                  on={data.outageOn} text={data.outageReason}
                  onToggle={(x) => set("outageOn", x)} onText={(x) => set("outageReason", x)} />
                <Optional title="N.B" placeholder="Write N.B…" on={data.nbOn} text={data.nb}
                  onToggle={(x) => set("nbOn", x)} onText={(x) => set("nb", x)} />
              </>
            )}
            {sel === "demand" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {n("demand", "MW", "NLDC Demand")}
                  {n("frequency", "Hz", "Frequency")}
                </div>
                {!isZero(data.demand) && (
                  <div>
                    <span className="mb-1 block text-xs font-medium text-slate-600">FGMO</span>
                    <FgmoSwitch on={data.fgmo} onChange={(x) => set("fgmo", x)} />
                  </div>
                )}
              </>
            )}
            {sel === "off" && (
              <div className="grid grid-cols-2 gap-2">
                {n("frequency", "Hz", "Frequency")}
                {n("voltage", "KV", "Grid Voltage")}
              </div>
            )}
            {(sel === "sync" || sel === "shut") && (
              <TimePick
                value={events[sel]}
                now={now}
                onChange={(e) => setEvents((x) => ({ ...x, [sel]: e }))}
              />
            )}
          </div>
        </Card>
      </section>

      <section className="space-y-4">
        <Message
          text={text}
          onCopy={() => ctx.copy(text)}
          actions={[
            {
              label: "Send to Viber",
              cls: "bg-violet-600",
              fn: () => ctx.share(VIBER, text, "Viber", `viber://forward?text=${encodeURIComponent(text)}`),
            },
            ...contacts
              .filter((c) => c.on)
              .map((c) => ({
                label: `Copy + chat: ${c.name || c.number}`,
                cls: "bg-violet-500",
                fn: async () => {
                  await ctx.copy(text);
                  ctx.go(`viber://chat?number=${encodeURIComponent("+" + intl(c.number))}`, "Viber", text);
                },
              })),
          ]}
        />
        <Saved
          title="Viber numbers"
          hint="For a group, tap “Send to Viber” and choose the group."
          items={contacts}
          onChange={setContacts}
        />
      </section>
    </div>
  );
}

export function FgmoSwitch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 text-sm">
      <button
        type="button"
        onClick={() => onChange(true)}
        className={`px-5 py-1.5 ${on ? "bg-emerald-600 text-white" : "bg-white"}`}
      >
        Enabled
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={`px-5 py-1.5 ${!on ? "bg-rose-600 text-white" : "bg-white"}`}
      >
        Disabled
      </button>
    </div>
  );
}
