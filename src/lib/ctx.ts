import { Contact } from "./storage";
import { Events, Extras, TplKey } from "./format";

/** the one SMS type that is ON on each page */
export interface Selected {
  viber: string;
  wa: string;
  nldc: string;
}

export interface PageCtx {
  go: (url: string, channel: string, text: string) => void;
  copy: (text: string) => Promise<void> | void;
  flash: (msg: string) => void;
  sendSms: (numbers: string[], text: string, channel: string) => void;
  share: (packages: string[], text: string, channel: string, webUrl: string) => void;
  now: Date;
  sms: (key: TplKey) => string;
  events: Events;
  setEvents: (f: (e: Events) => Events) => void;
  sel: Selected;
  pick: (page: keyof Selected, key: string) => void;
}

export const noteSetter =
  <T extends Extras>(setData: (f: (d: T) => T) => void) =>
  (key: string, patch: Partial<{ on: boolean; text: string }>) =>
    setData((d) => ({
      ...d,
      notes: {
        ...d.notes,
        [key]: {
          ...(d.notes[key] || { on: false, text: "" }),
          ...patch,
        } as { on: boolean; text: string },
      },
    }));

/** all numbers of the ticked entries (a group entry holds several) */
export const numbersOf = (list: Contact[]) =>
  list
    .filter((c) => c.on)
    .flatMap((c) => c.number.split(/[,;\n]+/))
    .map((n) => n.replace(/[^\d+]/g, ""))
    .filter(Boolean);

export const smsUrl = (list: Contact[], text: string) =>
  `sms:${numbersOf(list).join(",")}?&body=${encodeURIComponent(text)}`;
