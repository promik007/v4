export const pad = (n: number) => String(n).padStart(2, "0");

export interface Note {
  on: boolean;
  text: string;
}
export type Notes = Record<string, Note>;

export interface Extras {
  outageOn: boolean;
  outageReason: string;
  nbOn: boolean;
  nb: string;
  notes: Notes;
}

export interface ViberData extends Extras {
  demand: string;
  dispatch: string;
  vars: string;
  dg: number[];
  egb: number[];
  auxKw: string;
  auxPctManual: string;
  voltage: string;
  frequency: string;
  fgmo: boolean;
  outage: string;
}

export interface WaData extends Extras {
  demand: string;
  dispatch: string;
  fgmo: boolean;
}

export interface NldcData {
  time: string;
  auto: boolean;
  dispatch: string;
  vars: string;
  totalKwh: string; // daily total, manual entry
}

/** time of a sync / shutdown event, shared by all three pages */
export interface EventTime {
  auto: boolean;
  time: string;
  setAt: number;
}
export interface Events {
  sync: EventTime;
  shut: EventTime;
}
export const DEFAULT_EVENTS: Events = {
  sync: { auto: true, time: "", setAt: 0 },
  shut: { auto: true, time: "", setAt: 0 },
};

export const DG_COUNT = 12;
export const EGB_COUNT = 6;

const extras: Extras = {
  outageOn: false,
  outageReason: "",
  nbOn: false,
  nb: "",
  notes: {},
};

export const DEFAULT_VIBER: ViberData = {
  ...extras,
  demand: "100",
  dispatch: "72",
  vars: "40",
  dg: [1, 2, 3, 5],
  egb: [2],
  auxKw: "920",
  auxPctManual: "",
  voltage: "130",
  frequency: "50.12",
  fgmo: true,
  outage: "2.30",
};

export const DEFAULT_WA: WaData = {
  ...extras,
  demand: "100",
  dispatch: "72",
  fgmo: true,
};

export const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** hourly reports always use :00 (11:10 -> 11:00) */
export const hourOf = (d: Date) => `${pad(d.getHours())}:00`;
export const nowHM = () => hhmm(new Date());

// a hand-set event time expires after 12 h, so yesterday's time is never reused
export const isManual = (e: EventTime, now: Date) =>
  !e.auto && !!e.time && now.getTime() - e.setAt < 12 * 3600 * 1000;
export const eventAt = (e: EventTime, now: Date) =>
  isManual(e, now) ? e.time : hhmm(now);

export const DEFAULT_NLDC: NldcData = {
  time: nowHM(),
  auto: true,
  dispatch: "72",
  vars: "40",
  totalKwh: "",
};

export const calcAuxPct = (kwS: string, mwS: string, manual = ""): string => {
  if (manual.trim() !== "") return manual.trim();
  const kw = parseFloat(kwS);
  const mw = parseFloat(mwS);
  if (!isFinite(kw) || !isFinite(mw) || mw <= 0) return "";
  return ((kw / (mw * 1000)) * 100).toFixed(2);
};

const v = (x: string) => x.trim() || "--";
const onOff = (b: boolean) => (b ? "Enabled" : "Disabled");
export const isZero = (x: string) => x.trim() !== "" && Number(x) === 0;
const list = (l: number[]) => [...l].sort((a, b) => a - b).map(pad).join(",");
const verb = (l: number[]) => (l.length > 1 ? "are" : "is");
const L = (...x: string[]) => x.join("\n");

export const DEFAULT_TPL = {
  viberHourly: L("Dear sir,", "At {time} hrs", "Now NLDC Demand :{demand} MW",
    "Dispatch:{dispatch} MW/{mvar} Mvar", "DG#{dg} {dgIs} Running", "EGB#{egb} {egbIs} Running",
    "Auxiliary Consumption :{auxKw} kw ({auxPct}%)", "Voltage :{voltage}KV",
    "Frequency :{frequency} Hz", "*FGMO {fgmo}*", "Outage this month :{outage} hrs"),
  viberDemand: L("Dear sir,", "Now NLDC Demand is {demand} MW", "Frequency:{frequency} Hz", "*FGMO {fgmo}*"),
  viberSync: L("Dear sir,", "Plant is Synchronized at {time} hrs"),
  viberShut: L("Dear sir,", "Plant is Shutdown at {time} hrs"),
  viberOff: L("Dear Sir,", "At {time} hrs", "Frequency :{frequency} Hz", "Grid Voltage :{voltage} KV"),
  waHourly: L("At {time} hrs", "Now NLDC Demand :{demand} MW", "Dispatch:{dispatch} MW", "FGMO {fgmo}"),
  waSync: L("Dear sir,", "Plant is Synchronized at {time} hrs as NLDC demand is {demand} MW"),
  waShut: L("Dear sir,", "Plant is Shutdown at {time} hrs as NLDC demand is Zero"),
  nldcHourly: "{time} hrs/MW:{dispatch}/MVAR:{mvar}",
  nldcSync: "{time} hrs/Sync",
  nldcShut: "{time} hrs/Sd",
  nldcTotal: "00:00 hrs/MW:{dispatch}/MVAR:{mvar}/kwh:{kwh}",
  noDg: "No DG Running",
  noEgb: "No EGB Running",
  outageReason: "Outage reason :{text}",
  nb: "N.B :{text}",
};
export type TplKey = keyof typeof DEFAULT_TPL;
export type Templates = Record<TplKey, string>;

export interface Src {
  viber: ViberData;
  wa: WaData;
  nldc: NldcData;
  events: Events;
  now: Date;
}

const NOTE_OF: Record<string, string> = {
  demand: "demand", dispatch: "dispatch", dg: "dg", egb: "egb", auxKw: "aux",
  voltage: "voltage", frequency: "freq", fgmo: "fgmo", outage: "outage",
};
const fill = (line: string, vals: Record<string, string>) =>
  line.replace(/\{(\w+)\}/g, (m, k) => vals[k] ?? m);

export const compose = (key: TplKey, src: Src, tpl: Templates): string => {
  const { viber: d, wa, nldc: n, events, now } = src;
  const hour = hourOf(now);
  const sync = eventAt(events.sync, now);
  const shut = eventAt(events.shut, now);
  const zero = isZero(n.dispatch);
  const values: Partial<Record<TplKey, Record<string, string>>> = {
    viberHourly: {
      time: hour, demand: v(d.demand), dispatch: v(d.dispatch), mvar: v(d.vars),
      dg: list(d.dg), dgIs: verb(d.dg), egb: list(d.egb), egbIs: verb(d.egb),
      auxKw: v(d.auxKw), auxPct: calcAuxPct(d.auxKw, d.dispatch, d.auxPctManual),
      voltage: v(d.voltage), frequency: v(d.frequency), fgmo: onOff(d.fgmo), outage: v(d.outage),
    },
    viberDemand: { demand: v(d.demand), frequency: v(d.frequency), fgmo: onOff(d.fgmo) },
    viberSync: { time: sync },
    viberShut: { time: shut },
    viberOff: { time: hour, frequency: v(d.frequency), voltage: v(d.voltage) },
    waHourly: { time: hour, demand: v(wa.demand), dispatch: v(wa.dispatch), fgmo: onOff(wa.fgmo) },
    waSync: { time: sync, demand: v(d.demand) },
    waShut: { time: shut },
    nldcHourly: { time: n.auto ? hour : n.time, dispatch: v(n.dispatch), mvar: v(n.vars) },
    nldcSync: { time: sync },
    nldcShut: { time: shut },
    nldcTotal: { dispatch: zero ? "00" : v(n.dispatch), mvar: zero ? "00" : v(n.vars), kwh: v(n.totalKwh) },
  };
  const vals = values[key] || {};
  const extra: Extras | undefined =
    key === "viberHourly" ? d : key === "waHourly" ? wa : undefined;
  const pending = Object.entries(extra?.notes || {})
    .filter(([, x]) => x.on && x.text.trim());
  const out: string[] = [];
  const addNote = (id: string) => {
    const i = pending.findIndex(([k]) => k === id);
    if (i >= 0) out.push(pending.splice(i, 1)[0][1].text.trim());
  };

  for (let line of tpl[key].split("\n")) {
    const keys = [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    if (key === "viberDemand" && isZero(d.demand)) {
      if (keys.includes("fgmo")) continue;
      line = line.replace(/(\{demand\})\s*MW/, "$1");
    }
    if (keys.includes("dg") && vals.dg === "") line = tpl.noDg;
    if (keys.includes("egb") && vals.egb === "") line = tpl.noEgb;
    if (vals.auxPct === "") line = line.replace(/\s*\(\{auxPct\}%\)/, "");
    let text = fill(line, vals);
    // Viber: the FGMO line is always bold
    if (key.startsWith("viber") && keys.includes("fgmo"))
      text = `*${text.replace(/^\*+|\*+$/g, "")}*`;
    out.push(text);
    keys.forEach((k) => NOTE_OF[k] && addNote(NOTE_OF[k]));
  }
  pending.forEach(([, x]) => out.push(x.text.trim()));
  if (extra?.outageOn && extra.outageReason.trim())
    out.push(fill(tpl.outageReason, { text: extra.outageReason.trim() }));
  if (extra?.nbOn && extra.nb.trim()) out.push(fill(tpl.nb, { text: extra.nb.trim() }));
  return out.join("\n");
};
