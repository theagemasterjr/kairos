import type { Weekday } from "./types";

const p2 = (n: number) => String(n).padStart(2, "0");
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const toISO = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const parseISO = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const todayISO = () => toISO(new Date());
export const addDays = (iso: string, n: number) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
/** 0 = Monday … 6 = Sunday */
export const weekdayOf = (iso: string) => ((parseISO(iso).getDay() + 6) % 7) as Weekday;
/** Monday of the week containing `iso`. */
export const weekStart = (iso: string) => addDays(iso, -weekdayOf(iso));
export const dayName = (iso: string) => DAYS[weekdayOf(iso)];

export const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export const fromMin = (n: number) => `${p2(Math.floor(n / 60))}:${p2(n % 60)}`;
/** "15:30" → "3:30 PM" */
export const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${p2(m)} ${h < 12 ? "AM" : "PM"}`;
};
/** epoch ms → "5:34 PM" */
export const fmtClock = (ms: number) => {
  const d = new Date(ms);
  return fmtTime(fromMin(d.getHours() * 60 + d.getMinutes()));
};
/** epoch ms of a date + "HH:MM" */
export const atMs = (iso: string, t: string) => parseISO(iso).getTime() + toMin(t) * 60000;
