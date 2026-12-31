import { Card, Num, Message, OptionPicker, Optional, Row, Saved, TimePick } from "../components/ui";
import { WaData } from "../lib/format";
import { PageCtx, noteSetter, numbersOf } from "../lib/ctx";
import { WHATSAPP } from "../lib/native";
import { Contact, intl } from "../lib/storage";
import { FgmoSwitch } from "./ViberPage";

interface Props {
  data: WaData;
  setData: (f: (d: WaData) => WaData) => void;
  waContacts: Contact[];
  setWaContacts: (c: Contact[]) => void;
  smsContacts: Contact[];
  setSmsContacts: (c: Contact[]) => void;
  ctx: PageCtx;
  onSyncViber: () => void;
  viberDemand: string;
  setViberDemand: (v: string) => void;
}

export default function WhatsAppSmsPage({
  data,
  setData,
  waContacts,
  setWaContacts,
  smsContacts,
  setSmsContacts,
  ctx,
  onSyncViber,
  viberDemand,
  setViberDemand,
}: Props) {
  const set = <K extends keyof WaData>(k: K, v: WaData[K]) =>
    setData((d) => ({ ...d, [k]: v }));
  const setNote = noteSetter<WaData>(setData);
  const rp = { notes: data.notes, setNote };
  const { now, events, setEvents } = ctx;
  const sel = ctx.sel.wa;
  const text = ctx.sms(sel === "sync" ? "waSync" : sel === "shut" ? "waShut" : "waHourly");
  const smsCount = numbersOf(smsContacts).length;
  const wa = (number: string) =>
    ctx.go(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, "WhatsApp", text);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-4">
        <OptionPicker
          value={sel}
          onChange={(k) => ctx.pick("wa", k)}
          options={[
            ["hourly", "1. Hourly SMS"],
            ["sync", "2. Synchronise SMS"],
            ["shut", "3. Shutdown SMS"],
          ]}
        />
        <Card
          title="📝 Data"
          right={
            sel === "hourly" ? (
            <button
              onClick={onSyncViber}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium hover:bg-slate-200"
            >
              ↻ Copy from Viber
            </button>
            ) : undefined
          }
        >
          <div className="space-y-3">
            {sel === "hourly" && (
              <>
            <div className="grid grid-cols-2 gap-2">
              {(["demand", "dispatch"] as const).map((k) => (
                <Row key={k} label={k === "demand" ? "NLDC Demand" : "Dispatch"} noteKey={k} {...rp}>
                  <Num unit="MW" value={data[k]} onChange={(x) => set(k, x)} />
                </Row>
              ))}
            </div>
            <Row label="FGMO" noteKey="fgmo" {...rp}>
              <FgmoSwitch on={data.fgmo} onChange={(v) => set("fgmo", v)} />
            </Row>
            <Optional
              title="Outage reason"
              placeholder="Write outage reason…"
              on={data.outageOn}
              text={data.outageReason}
              onToggle={(v) => set("outageOn", v)}
              onText={(v) => set("outageReason", v)}
            />
            <Optional
              title="N.B"
              placeholder="Write N.B…"
              on={data.nbOn}
              text={data.nb}
              onToggle={(v) => set("nbOn", v)}
              onText={(v) => set("nb", v)}
            />
              </>
            )}
            {(sel === "sync" || sel === "shut") && (
              <TimePick
                value={events[sel]}
                now={now}
                onChange={(e) => setEvents((x) => ({ ...x, [sel]: e }))}
              />
            )}
            {sel === "sync" && (
              <Num label="NLDC Demand (from Viber page)" unit="MW" value={viberDemand} onChange={setViberDemand} />
            )}
          </div>
        </Card>
      </section>

      <section className="space-y-4">
        <Message
          text={text}
          onCopy={() => ctx.copy(text)}
          actions={[
            { label: "WhatsApp (group / chat)", cls: "bg-emerald-600", fn: () => ctx.share(WHATSAPP, text, "WhatsApp", `https://wa.me/?text=${encodeURIComponent(text)}`) },
            ...waContacts
              .filter((c) => c.on)
              .map((c) => ({
                label: `WhatsApp: ${c.name || c.number}`,
                cls: "bg-emerald-500",
                fn: () => wa(intl(c.number)),
              })),
            {
              label: `SMS to ${smsCount} number${smsCount === 1 ? "" : "s"}`,
              cls: "bg-sky-600",
              disabled: smsCount === 0,
              fn: () => ctx.sendSms(numbersOf(smsContacts), text, "SMS"),
            },
          ]}
        />
        <Saved
          title="SMS numbers / groups"
          hint="Group: one name with several numbers separated by commas."
          items={smsContacts}
          onChange={setSmsContacts}
          multi
        />
        <Saved
          title="WhatsApp numbers"
          hint="Use 01XXXXXXXXX or a full international number."
          items={waContacts}
          onChange={setWaContacts}
        />
      </section>
    </div>
  );
}
