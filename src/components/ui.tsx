import { useState } from "react";
import { EventTime, Notes, eventAt, hhmm, isManual, pad } from "../lib/format";
import { Native, isApp } from "../lib/native";
import { Contact, LogItem } from "../lib/storage";

export function Card({
  title,
  children,
  right,
}: {
  title: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export const Input = (
  p: React.InputHTMLAttributes<HTMLInputElement> & { mono?: boolean }
) => {
  const { mono, className, ...rest } = p;
  return (
    <input
      {...rest}
      className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[15px] outline-none focus:border-transparent focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 ${
        mono ? "font-mono" : ""
      } ${className || ""}`}
    />
  );
};

/** small number box with its unit */
export function Num({ label, unit, value, onChange }: {
  label?: string; unit?: string; value: string; onChange: (v: string) => void;
}) {
  return (
    <label className="block min-w-0">
      {label && <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>}
      <span className="flex items-center gap-1.5">
        <Input inputMode="decimal" className="!w-24 min-w-0 text-center font-semibold"
          value={value} onChange={(e) => onChange(e.target.value)} />
        {unit && <span className="text-xs text-slate-500">{unit}</span>}
      </span>
    </label>
  );
}

export function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm transition ${
        on
          ? "border-indigo-600 bg-indigo-600 text-white"
          : "border-slate-300 bg-white text-slate-600"
      }`}
    >
      {on ? "● " : "○ "}
      {children}
    </button>
  );
}

export function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className="flex items-center gap-2 text-sm font-medium"
    >
      <span
        className={`relative h-5 w-9 rounded-full transition ${
          on ? "bg-indigo-600" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
            on ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
      {label}
    </button>
  );
}

/** One report line with an optional "extra note" line under it */
export function Row({
  label,
  noteKey,
  notes,
  setNote,
  children,
}: {
  label: string;
  noteKey: string;
  notes: Notes;
  setNote: (key: string, patch: Partial<{ on: boolean; text: string }>) => void;
  children: React.ReactNode;
}) {
  const n = notes[noteKey] || { on: false, text: "" };
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </span>
        <button
          type="button"
          onClick={() => setNote(noteKey, { on: !n.on })}
          className={`shrink-0 rounded px-1.5 text-[10px] leading-4 ${
            n.on
              ? "bg-amber-100 text-amber-800"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          {n.on ? "✕" : "+"}
        </button>
      </div>
      {children}
      {n.on && (
        <Input
          autoFocus={!n.text}
          className="mt-2 border-amber-300 bg-amber-50"
          placeholder="Extra line under this row…"
          value={n.text}
          onChange={(e) => setNote(noteKey, { text: e.target.value })}
        />
      )}
    </div>
  );
}

/** Optional block (Outage reason / N.B) – hidden until switched on */
export function Optional({
  title,
  placeholder,
  on,
  text,
  onToggle,
  onText,
}: {
  title: string;
  placeholder: string;
  on: boolean;
  text: string;
  onToggle: (v: boolean) => void;
  onText: (v: string) => void;
}) {
  return (
    <div
      className={`rounded-xl border p-3 ${
        on ? "border-indigo-300 bg-indigo-50/50" : "border-dashed border-slate-300"
      }`}
    >
      <Switch on={on} onChange={onToggle} label={title} />
      {on && (
        <textarea
          rows={2}
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[15px] outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder={placeholder}
          value={text}
          onChange={(e) => onText(e.target.value)}
        />
      )}
    </div>
  );
}

/** Saved numbers – stay saved for every hour */
export function ContactList({
  title,
  hint,
  items,
  onChange,
  multi,
}: {
  title: string;
  hint?: string;
  items: Contact[];
  onChange: (c: Contact[]) => void;
  /** true: a group (several numbers) can be saved */
  multi?: boolean;
}) {
  const [name, setName] = useState("");
  const [num, setNum] = useState("");
  const [editId, setEditId] = useState("");
  const [group, setGroup] = useState(false);
  const reset = () => {
    setName("");
    setNum("");
    setEditId("");
  };
  const save = () => {
    const nums = num.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
    if (!nums.length) return;
    const entry = { name: name.trim(), number: group ? nums.join(", ") : nums[0] };
    onChange(
      editId
        ? items.map((x) => (x.id === editId ? { ...x, ...entry } : x))
        : [...items, { id: String(Date.now()), on: true, ...entry }]
    );
    reset();
  };
  const canPick = isApp || ("contacts" in navigator && "ContactsManager" in window);
  const pick = async () => {
    try {
      let c: { name?: string; number?: string };
      if (isApp) c = await Native.pickContact();
      else {
        const [r] = await (navigator as any).contacts.select(["name", "tel"]);
        c = { name: r?.name?.[0], number: r?.tel?.[0] };
      }
      const number = c.number?.replace(/[^\d+]/g, "");
      if (!number) return;
      setNum((old) => (group && old.trim() ? `${old}, ${number}` : number));
      if (!group) setName(c.name || "");
    } catch {
      /* cancelled */
    }
  };
  const btn = "rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium";

  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold">{title}</div>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
      {items.map((c) => (
        <div key={c.id} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-sm">
          <input type="checkbox" className="h-4 w-4" checked={c.on}
            onChange={() => onChange(items.map((x) => (x.id === c.id ? { ...x, on: !x.on } : x)))} />
          <div className="min-w-0 flex-1">
            <div className="font-medium">{c.name || c.number}</div>
            <div className="break-words text-xs text-slate-500">{c.number}</div>
          </div>
          <button className="text-xs text-indigo-600" onClick={() => {
            setEditId(c.id); setName(c.name); setNum(c.number); setGroup(!!multi && c.number.includes(","));
          }}>Edit</button>
          <button className="text-xs text-rose-600" onClick={() => onChange(items.filter((x) => x.id !== c.id))}>
            Delete
          </button>
        </div>
      ))}
      {multi && (
        <div className="flex gap-2">
          {[false, true].map((g) => (
            <button key={String(g)} onClick={() => { setGroup(g); reset(); }}
              className={`${btn} ${group === g ? "bg-indigo-600 text-white" : ""}`}>
              {g ? "Group" : "Single number"}
            </button>
          ))}
        </div>
      )}
      <Input placeholder={group ? "Group name" : "Name"} value={name} onChange={(e) => setName(e.target.value)} />
      <Input inputMode={group ? "text" : "tel"} placeholder={group ? "Numbers: 017…, 018…" : "Number"}
        value={num} onChange={(e) => setNum(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {canPick && <button onClick={pick} className={btn}>📇 Phone contacts</button>}
        <button onClick={save} className={`${btn} bg-indigo-600 text-white`}>{editId ? "Save" : "Add"}</button>
      </div>
    </div>
  );
}

export function OptionPicker({
  options,
  value,
  onChange,
}: {
  options: [string, string][];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="space-y-2">
      {options.map(([key, label]) => (
        <div
          key={key}
          className={`rounded-xl px-3 py-2.5 ${
            value === key
              ? "bg-indigo-50 ring-2 ring-indigo-500"
              : "bg-white ring-1 ring-slate-200"
          }`}
        >
          <Switch on={value === key} onChange={() => onChange(key)} label={label} />
        </div>
      ))}
    </div>
  );
}

const two = (from: number) => Array.from({ length: from }, (_, i) => pad(i));

/** 24-hour time, never AM/PM (the phone's own time box may show AM/PM) */
export function TimeSelect({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const [h = "00", m = "00"] = value.split(":");
  const cls =
    "rounded-lg border border-slate-300 bg-white px-2 py-2 font-mono disabled:bg-slate-100";
  return (
    <span className="inline-flex items-center gap-1">
      <select aria-label="Hour" className={cls} disabled={disabled} value={h}
        onChange={(e) => onChange(`${e.target.value}:${m}`)}>
        {two(24).map((x) => <option key={x}>{x}</option>)}
      </select>
      <b>:</b>
      <select aria-label="Minute" className={cls} disabled={disabled} value={m}
        onChange={(e) => onChange(`${h}:${e.target.value}`)}>
        {two(60).map((x) => <option key={x}>{x}</option>)}
      </select>
      <span className="ml-1 text-sm">hrs</span>
    </span>
  );
}

export function TimePick({
  value,
  now,
  onChange,
}: {
  value: EventTime;
  now: Date;
  onChange: (e: EventTime) => void;
}) {
  const manual = isManual(value, now);
  const fixed = (time: string) => ({ auto: false, time, setAt: Date.now() });
  return (
    <div className="flex flex-wrap items-center gap-3">
      <TimeSelect value={eventAt(value, now)} onChange={(t) => onChange(fixed(t))} />
      <Switch
        on={!manual}
        label="Current time"
        onChange={(auto) =>
          onChange(auto ? { auto: true, time: "", setAt: 0 } : fixed(hhmm(new Date())))
        }
      />
    </div>
  );
}

/** Preview of the selected SMS and its send buttons */
export function Message({
  text,
  actions,
  onCopy,
  note,
}: {
  text: string;
  actions: { label: string; cls: string; fn: () => void; disabled?: boolean }[];
  onCopy: () => void;
  note?: string;
}) {
  return (
    <Card title="👁 Preview">
      <div className="space-y-3">
        <pre className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 font-mono text-sm leading-relaxed ring-1 ring-slate-200">
          {text}
        </pre>
        {note && <p className="text-xs text-slate-500">{note}</p>}
        <div className="flex flex-wrap gap-2">
          {actions.map((a, i) => (
            <button
              key={i}
              disabled={a.disabled}
              onClick={a.fn}
              className={`${a.cls} rounded-lg px-4 py-2 text-sm font-medium text-white shadow-sm active:scale-95 disabled:opacity-40`}
            >
              {a.label}
            </button>
          ))}
          <button
            onClick={onCopy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium"
          >
            📋 Copy
          </button>
        </div>
      </div>
    </Card>
  );
}

/** Saved numbers stay locked; open with Edit only when something changes */
export function Saved(props: React.ComponentProps<typeof ContactList>) {
  const [open, setOpen] = useState(false);
  const picked = props.items.filter((i) => i.on);
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-sm">
          <div className="font-semibold">🔒 {props.title}</div>
          <div className="break-words text-slate-600">
            {picked.length ? picked.map((c) => c.name || c.number).join(", ") : "No number selected"}
          </div>
        </div>
        <button
          onClick={() => setOpen(!open)}
          className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium"
        >
          {open ? "Done" : "✎ Edit"}
        </button>
      </div>
      {open && (
        <div className="mt-3">
          <ContactList {...props} />
        </div>
      )}
    </div>
  );
}

export function Log({
  items,
  onClear,
}: {
  items: LogItem[];
  onClear: () => void;
}) {
  return (
    <Card title="🕘 Sent log">
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">Nothing sent yet.</p>
      ) : (
        <>
          <ul className="max-h-64 space-y-2 overflow-auto text-sm">
            {items.map((l, i) => (
              <li key={i} className="rounded-lg bg-slate-50 p-2">
                <div className="flex justify-between text-xs text-slate-500">
                  <b className="text-slate-700">{l.channel}</b>
                  <span>{l.at}</span>
                </div>
                <pre className="mt-1 whitespace-pre-wrap font-sans text-xs">{l.text}</pre>
              </li>
            ))}
          </ul>
          <button onClick={onClear} className="mt-2 text-xs text-rose-600 underline">
            Clear log
          </button>
        </>
      )}
    </Card>
  );
}
