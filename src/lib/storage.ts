import { useEffect, useState } from "react";

export function useLocal<T>(key: string, initial: T) {
  const [val, setVal] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key);
      if (!s) return initial;
      const p = JSON.parse(s);
      return Array.isArray(initial) ? p : { ...(initial as object), ...p };
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(val));
  }, [key, val]);
  return [val, setVal] as const;
}

export interface Contact {
  id: string;
  name: string;
  number: string;
  on: boolean;
}

export interface Contacts {
  viber: Contact[];
  wa: Contact[];
  sms: Contact[];
  nldc: Contact[];
}

const mk = (list: string): Contact[] =>
  list
    .split(/[,\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((number, i) => ({
      id: `m${Date.now()}${i}`,
      name: "",
      number,
      on: true,
    }));

// bring numbers saved by the first version of the app
export const initialContacts = (): Contacts => {
  let old: any = {};
  try {
    old = JSON.parse(localStorage.getItem("rpt.contacts") || "{}");
  } catch {
    /* ignore */
  }
  return {
    viber: [],
    wa: mk(old.waNumber || ""),
    sms: mk(old.smsNumbers || ""),
    nldc: mk(old.nldcNumbers || ""),
  };
};

export const digits = (s: string) => s.replace(/[^\d]/g, "");

// Bangladesh mobile: 01XXXXXXXXX -> 8801XXXXXXXXX
export const intl = (s: string) => {
  const d = digits(s);
  if (d.length === 11 && d.startsWith("01")) return "88" + d;
  return d;
};

export interface LogItem {
  at: string;
  channel: string;
  text: string;
}
