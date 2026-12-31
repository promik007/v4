import { Card, Num, Message, OptionPicker, Saved, Switch, TimePick, TimeSelect } from "../components/ui";
import { NldcData, hourOf } from "../lib/format";
import { PageCtx, numbersOf } from "../lib/ctx";
import { Contact } from "../lib/storage";

interface Props {
  data: NldcData;
  setData: (f: (d: NldcData) => NldcData) => void;
  contacts: Contact[];
  setContacts: (c: Contact[]) => void;
  ctx: PageCtx;
  onSyncViber: () => void;
}

export default function NldcPage({ data, setData, contacts, setContacts, ctx, onSyncViber }: Props) {
  const set = <K extends keyof NldcData>(k: K, v: NldcData[K]) =>
    setData((d) => ({ ...d, [k]: v }));
  const { now, events, setEvents } = ctx;
  const sel = ctx.sel.nldc;
  const keys = { hourly: "nldcHourly", sync: "nldcSync", shut: "nldcShut", total: "nldcTotal" } as const;
  const text = ctx.sms(keys[sel as keyof typeof keys]);
  const count = numbersOf(contacts).length;
  const num = (k: "dispatch" | "vars" | "totalKwh", label: string) => (
    <Num label={label} value={data[k]} onChange={(x) => set(k, x)} />
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-4">
        <OptionPicker
          value={sel}
          onChange={(k) => ctx.pick("nldc", k)}
          options={[
            ["hourly", "1. Hourly SMS"],
            ["sync", "2. Synchronise SMS"],
            ["shut", "3. Shutdown SMS"],
            ["total", "4. Total generation (00:00 hrs)"],
          ]}
        />
        <Card
          title="📝 Data"
          right={
            sel === "hourly" || sel === "total" ? (
              <button onClick={onSyncViber}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium">
                ↻ Copy from Viber
              </button>
            ) : undefined
          }
        >
          <div className="space-y-3">
            {sel === "hourly" && (
              <div className="flex flex-wrap items-center gap-3">
                <TimeSelect
                  disabled={data.auto}
                  value={data.auto ? hourOf(now) : data.time}
                  onChange={(t) => set("time", t)}
                />
                <Switch
                  on={data.auto}
                  onChange={(v) => setData((d) => ({ ...d, auto: v, time: hourOf(now) }))}
                  label="Auto (hour :00)"
                />
              </div>
            )}
            {(sel === "hourly" || sel === "total") && (
              <div className="grid grid-cols-2 gap-3">
                {num("dispatch", "Dispatch (MW)")}
                {num("vars", "Mvar")}
              </div>
            )}
            {sel === "total" && num("totalKwh", "Daily total kWh")}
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
          note={sel === "total" ? "Send only at 00:00 hrs." : undefined}
          onCopy={() => ctx.copy(text)}
          actions={[
            {
              label: `SMS to ${count} number${count === 1 ? "" : "s"}`,
              cls: "bg-orange-600",
              disabled: count === 0,
              fn: () => ctx.sendSms(numbersOf(contacts), text, "NLDC SMS"),
            },
          ]}
        />
        <Saved title="NLDC numbers" items={contacts} onChange={setContacts} multi />
      </section>
    </div>
  );
}
