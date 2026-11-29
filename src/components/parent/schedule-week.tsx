"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight, CircleCheck, Hand, Send } from "lucide-react";
import { useKairos } from "@/lib/store";
import { occurrencesFor, slotsForWeek, type S } from "@/lib/selectors";
import { addDays, fmtTime, todayISO, weekStart, parseISO } from "@/lib/dates";
import type { Ride, User } from "@/lib/types";
import Button from "../ui/Button";
import Sheet from "../ui/Sheet";
import StatusPill, { statusLabel, statusTone, type Tone } from "../ui/StatusPill";
import Toggle from "../ui/Toggle";
import Avatar from "../ui/Avatar";
import { cx } from "../ui/cx";
import { Section, fmtDay, rideTitle } from "./shared";

type Occ = ReturnType<typeof occurrencesFor>[number] & { kid: User };

const range = (ws: string) => `${fmtDay(ws, { month: "short", day: "numeric" })} – ${fmtDay(addDays(ws, 6), { month: "short", day: "numeric" })}`;

/* ───────────── Week ───────────── */
function NeedLine({ s, label, needed, ride }: { s: S; label: string; needed: boolean; ride?: Ride }) {
  const driver = ride?.driverId ? s.users[ride.driverId] : undefined;
  return (
    <div className="flex items-center justify-between gap-3 text-[14px]">
      <span className="text-ink-2">{label}</span>
      {!needed ? (
        <span className="text-ink-3">Not needed</span>
      ) : ride ? (
        <span className="flex min-w-0 items-center gap-2">
          {driver && <span className="truncate text-ink-2">{ride.driverId === s.currentUserId ? "You" : (driver.driverName ?? driver.firstName)}</span>}
          <StatusPill status={ride.status} />
        </span>
      ) : (
        <span className="font-medium text-warn">Not arranged yet</span>
      )}
    </div>
  );
}

/* ───────── desktop week calendar ───────── */
const H0 = 7, H1 = 20, ROW = 56;
const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;
const TONE_DOT: Record<Tone, string> = { ok: "bg-ok", warn: "bg-warn", danger: "bg-danger", live: "bg-live", neutral: "bg-ink-3" };

/** One leg (drop-off / pickup) inside an event block: who drives + a status dot. */
function Leg({ s, label, needed, ride }: { s: S; label: string; needed: boolean; ride?: Ride }) {
  if (!needed) return null;
  const d = ride?.driverId ? s.users[ride.driverId] : undefined;
  const tone: Tone = ride ? statusTone(ride.status) : "warn";
  return (
    <span className="flex min-w-0 items-center gap-1.5 rounded-full bg-white/75 py-0.5 pl-0.5 pr-2 text-[10.5px] font-semibold text-ink shadow-[inset_0_1px_0_#fff,0_1px_2px_rgb(9_40_62/0.08)]">
      {d ? <Avatar user={d} size="xs" className="!size-[18px] !text-[8px]" /> : <span className="grid size-[18px] place-items-center rounded-full bg-warn-100 text-[10px] text-warn">?</span>}
      <span className="truncate">{label}</span>
      <span className={cx("ml-auto size-1.5 shrink-0 rounded-full", TONE_DOT[tone])} aria-label={ride ? statusLabel(ride.status) : "Not arranged"} />
    </span>
  );
}

function WeekGrid({ s, days, occ, today, selected, onPick, onDay }: { s: S; days: string[]; occ: Occ[]; today: string; selected: string; onPick: (o: Occ) => void; onDay: (d: string) => void }) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const top = (m: number) => ((m - H0 * 60) / 60) * ROW;
  return (
    <div className="card hidden overflow-hidden @5xl:block">
      <div className="grid grid-cols-[60px_repeat(7,minmax(0,1fr))] border-b border-line bg-[linear-gradient(180deg,#fff,rgb(255_255_255/0.7))]">
        <span />
        {days.map((d) => {
          const on = d === selected, isToday = d === today;
          const n = new Set(occ.filter((o) => o.date === d && o.attending).map((o) => o.activity.id)).size;
          return (
            <button key={d} type="button" onClick={() => onDay(d)} aria-pressed={on} className="group relative flex flex-col items-center gap-1 py-3">
              {on && <motion.span layoutId="wk-day" transition={{ type: "spring", stiffness: 500, damping: 40 }} className="absolute inset-x-1.5 inset-y-1.5 rounded-[16px] bg-glacier shadow-[inset_0_0_0_1px_rgb(11_79_124/0.1)]" />}
              <span className={cx("relative text-[12px] font-medium", isToday ? "text-aegean" : "text-ink-3")}>{fmtDay(d, { weekday: "short" })}</span>
              <span className={cx("relative grid size-10 place-items-center rounded-full text-[20px] font-semibold tracking-[-0.02em] tnum transition-colors", isToday ? "bg-[linear-gradient(160deg,#2a7bb6,#0b4f7c_60%,#083a5c)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_8px_16px_-8px_rgb(11_79_124/0.9)]" : "text-ink group-hover:bg-ink/[0.05]")}>{parseISO(d).getDate()}</span>
              <span className="relative h-3 text-[10px] font-medium text-ink-3">{n ? `${n} ${n === 1 ? "activity" : "activities"}` : ""}</span>
            </button>
          );
        })}
      </div>
      <div className="relative grid grid-cols-[60px_repeat(7,minmax(0,1fr))]" style={{ height: (H1 - H0) * ROW }}>
        <div className="relative">
          {Array.from({ length: H1 - H0 }, (_, i) => (
            <span key={i} className="absolute right-2.5 -translate-y-1/2 text-[11px] font-medium text-ink-3 tnum" style={{ top: i * ROW }}>{i === 0 ? "" : hourLabel(H0 + i)}</span>
          ))}
        </div>
        {days.map((d, di) => {
          // one block per activity per day, listing every child attending it
          const groups = new Map<string, Occ & { kids: User[] }>();
          for (const o of occ.filter((x) => x.date === d && x.attending)) {
            const g = groups.get(o.activity.id);
            if (g) { g.kids.push(o.kid); g.needsDropoff ||= o.needsDropoff; g.needsPickup ||= o.needsPickup; }
            else groups.set(o.activity.id, { ...o, kids: [o.kid] });
          }
          const list = [...groups.values()].sort((a, b) => mins(a.activity.start) - mins(b.activity.start));
          const lanes: number[] = [];
          const placed = list.map((o) => {
            const s0 = mins(o.activity.start), e0 = mins(o.activity.end);
            let lane = lanes.findIndex((end) => end <= s0);
            if (lane < 0) { lane = lanes.length; lanes.push(e0); } else lanes[lane] = e0;
            return { o, s0, e0, lane };
          });
          const n = Math.max(1, lanes.length);
          const weekend = di >= 5;
          return (
            <div key={d} className={cx("relative border-l border-line", d === today ? "bg-[linear-gradient(180deg,rgb(234_244_255/0.8),rgb(234_244_255/0.25))]" : weekend && "bg-[repeating-linear-gradient(135deg,transparent_0_9px,rgb(9_40_62/0.018)_9px_10px)]")}>
              {Array.from({ length: H1 - H0 }, (_, i) => (
                <span key={i}>
                  <span className="absolute inset-x-0 border-t border-line" style={{ top: i * ROW }} />
                  <span className="absolute inset-x-0 border-t border-dashed border-line/60" style={{ top: i * ROW + ROW / 2 }} />
                </span>
              ))}
              {placed.map(({ o, s0, e0, lane }, k) => {
                const h = Math.max(40, top(e0) - top(s0) - 4);
                const hue = o.activity.hue;
                return (
                  <motion.button
                    key={o.activity.id} type="button" onClick={() => onPick(o)}
                    initial={{ opacity: 0, y: 6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, delay: di * 0.03 + k * 0.04, ease: [0.16, 1, 0.3, 1] }}
                    className="group absolute flex flex-col gap-1 overflow-hidden rounded-[14px] p-2 text-left transition-[box-shadow,transform] duration-300 hover:z-10 hover:-translate-y-0.5"
                    style={{
                      top: top(s0) + 2, height: h,
                      zIndex: lane + 1,
                      // overlapping activities cascade (each lane shifts right) so titles stay readable
                      left: `calc(${n === 1 ? 0 : (lane * 30) / (n - 1)}% + 4px)`, width: `calc(${n === 1 ? 100 : 70}% - 8px)`,
                      background: `radial-gradient(120% 70% at 0% 0%, rgb(255 255 255 / 0.75), transparent 60%), linear-gradient(165deg, hsl(${hue} 85% 95%), hsl(${hue} 65% 88%))`,
                      color: `hsl(${hue} 55% 22%)`,
                      boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.9), inset 0 0 0 1px hsl(${hue} 55% 55% / 0.28), 0 1px 2px rgb(9 40 62 / 0.06), 0 10px 20px -12px hsl(${hue} 60% 35% / 0.55)`,
                    }}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-full ring-2 ring-white/80" style={{ background: `hsl(${hue} 70% 48%)` }} />
                      <span className="truncate text-[12.5px] font-semibold leading-tight">{o.activity.name}</span>
                    </span>
                    <span className="truncate pl-3.5 text-[11px] font-medium opacity-75 tnum">{fmtTime(o.activity.start)} – {fmtTime(o.activity.end)}</span>
                    {h > 60 && <span className="truncate pl-3.5 text-[11px] font-semibold opacity-90">{o.kids.map((x) => x.firstName).join(" & ")}</span>}
                    {h > 84 && n === 1 && (
                      <span className="mt-auto grid gap-1">
                        <Leg s={s} label="Drop-off" needed={o.needsDropoff} ride={o.dropoff} />
                        <Leg s={s} label="Pickup" needed={o.needsPickup} ride={o.pickup} />
                      </span>
                    )}
                  </motion.button>
                );
              })}
              {d === today && nowMin > H0 * 60 && nowMin < H1 * 60 && (
                <span className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: top(nowMin) }}>
                  <span className="-ml-1.5 size-3 rounded-full bg-gold shadow-[0_0_0_4px_rgb(212_175_106/0.28)]" />
                  <span className="h-[2px] flex-1 bg-[linear-gradient(90deg,var(--color-gold),rgb(212_175_106/0.2))]" />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Compact month for jumping around; dots show activity colours per day. */
function MiniMonth({ s, kids, date, today, onPick }: { s: S; kids: User[]; date: string; today: string; onPick: (d: string) => void }) {
  const [view, setView] = useState(() => date.slice(0, 7));
  const [y, m] = view.split("-").map(Number);
  const first = `${view}-01`;
  const start = weekStart(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const hues = new Map<string, number[]>();
  {
    const map = hues;
    for (let w = 0; w < 6; w++) {
      for (const k of kids) for (const o of occurrencesFor(s, k.id, addDays(start, w * 7))) {
        if (!o.attending) continue;
        const l = map.get(o.date) ?? [];
        if (!l.includes(o.activity.hue)) l.push(o.activity.hue);
        map.set(o.date, l);
      }
    }
  }
  const shift = (d: number) => { const t = new Date(y, m - 1 + d, 1); setView(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`); };
  return (
    <div className="glass rounded-[24px] p-4">
      <div className="flex items-center justify-between">
        <p className="font-display text-[20px] text-ink">{new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>
        <div className="flex">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="grid size-8 place-items-center rounded-full text-ink-2 hover:bg-ink/[0.06]"><ChevronLeft className="size-4" aria-hidden /></button>
          <button type="button" aria-label="Next month" onClick={() => shift(1)} className="grid size-8 place-items-center rounded-full text-ink-2 hover:bg-ink/[0.06]"><ChevronRight className="size-4" aria-hidden /></button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 text-center text-[11px] font-medium text-ink-3">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-y-0.5">
        {cells.map((d) => {
          const inMonth = d.slice(0, 7) === view, on = d === date, isToday = d === today;
          const hs = hues.get(d) ?? [];
          return (
            <button key={d} type="button" onClick={() => onPick(d)} aria-label={fmtDay(d, { weekday: "long", month: "long", day: "numeric" })} aria-pressed={on}
              className={cx("relative mx-auto flex h-10 w-9 flex-col items-center justify-center rounded-[12px] text-[13px] font-medium tnum transition-colors",
                on ? "bg-[linear-gradient(160deg,#2a7bb6,#0b4f7c)] text-white shadow-[0_6px_14px_-6px_rgb(11_79_124/0.8)]" : isToday ? "text-aegean ring-1 ring-inset ring-aegean/30" : inMonth ? "text-ink hover:bg-white/80" : "text-ink-3/60 hover:bg-white/60")}>
              {parseISO(d).getDate()}
              <span className="absolute bottom-1 flex gap-[2px]">{hs.slice(0, 3).map((h) => <span key={h} className="size-1 rounded-full" style={{ background: on ? "#fff" : `hsl(${h} 70% 50%)` }} />)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WeekTab({ s, kids }: { s: S; kids: User[] }) {
  const setException = useKairos((x) => x.setException);
  const today = todayISO();
  const [off, setOff] = useState(0);
  const [sel, setSel] = useState(today);
  const [edit, setEdit] = useState<{ kid: string; act: string; date: string } | null>(null);
  const ws = addDays(weekStart(today), off * 7);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(ws, i)), [ws]);
  const date = days.includes(sel) ? sel : days.includes(today) ? today : ws;
  const jump = (d: string) => { setSel(d); setOff(Math.round((parseISO(weekStart(d)).getTime() - parseISO(weekStart(today)).getTime()) / (7 * 864e5))); };

  const occ = useMemo<Occ[]>(() => kids.flatMap((k) => occurrencesFor(s, k.id, ws).map((o) => ({ ...o, kid: k }))), [s, kids, ws]);
  const dayOcc = occ.filter((o) => o.date === date);
  const editing = edit ? occ.find((o) => o.kid.id === edit.kid && o.activity.id === edit.act && o.date === edit.date) : undefined;
  const enr = editing ? s.enrollments.find((e) => e.studentId === editing.kid.id && e.activityId === editing.activity.id) : undefined;
  const legs = occ.filter((o) => o.attending).flatMap((o) => [o.needsDropoff ? o.dropoff : null, o.needsPickup ? o.pickup : null].filter((x) => x !== null));
  const open = legs.filter((r) => !r).length, mineCount = legs.filter((r) => r?.driverId === s.currentUserId).length;

  const save = (o: Occ, patch: { attending?: boolean; needsDropoff?: boolean; needsPickup?: boolean }) =>
    setException({ studentId: o.kid.id, activityId: o.activity.id, date: o.date, attending: o.attending, needsDropoff: o.needsDropoff, needsPickup: o.needsPickup, ...patch });

  return (
    <div className="grid gap-6 @min-[100rem]:grid-cols-[minmax(0,1fr)_330px] @min-[100rem]:items-start">
      <div className="grid min-w-0 gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-display text-[26px] leading-tight text-ink @5xl:text-[32px]">{off === 0 ? "This week" : off === 1 ? "Next week" : off === -1 ? "Last week" : `Week of ${fmtDay(ws, { month: "short", day: "numeric" })}`}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-3">
              <span className="tnum">{range(ws)}</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-aegean" />{legs.length} rides</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-gold" />{mineCount} you drive</span>
              {open > 0 && <span className="inline-flex items-center gap-1.5 text-warn"><span className="size-1.5 rounded-full bg-warn" />{open} not arranged</span>}
            </p>
          </div>
          <div className="liquid flex items-center gap-0.5 rounded-full p-1">
            <button type="button" aria-label="Previous week" onClick={() => setOff(off - 1)} className="grid size-10 place-items-center rounded-full text-ink-2 transition-colors hover:bg-white/70 hover:text-ink"><ChevronLeft className="size-5" aria-hidden /></button>
            <button type="button" onClick={() => { setOff(0); setSel(today); }} disabled={off === 0} className="h-10 rounded-full px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-white/70 disabled:text-ink-3">Today</button>
            <button type="button" aria-label="Next week" onClick={() => setOff(off + 1)} className="grid size-10 place-items-center rounded-full text-ink-2 transition-colors hover:bg-white/70 hover:text-ink"><ChevronRight className="size-5" aria-hidden /></button>
          </div>
        </div>

        <WeekGrid s={s} days={days} occ={occ} today={today} selected={date} onPick={(o) => { setSel(o.date); setEdit({ kid: o.kid.id, act: o.activity.id, date: o.date }); }} onDay={setSel} />

        <div role="tablist" aria-label="Day of week" className="grid grid-cols-7 gap-1.5 @5xl:hidden">
          {days.map((d) => {
            const on = d === date;
            const list = occ.filter((o) => o.date === d && o.attending);
            const hues = [...new Set(list.map((o) => o.activity.hue))].slice(0, 3);
            return (
              <button
                key={d} type="button" role="tab" aria-selected={on} onClick={() => setSel(d)}
                className={cx("flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-[16px] py-2 transition-colors", on ? "bg-[linear-gradient(160deg,#2a7bb6,#0b4f7c)] text-white shadow-[0_8px_18px_-8px_rgb(11_79_124/0.8)]" : "glass text-ink")}
              >
                <span className={cx("text-[12px] font-medium", on ? "text-white/80" : "text-ink-3")}>{fmtDay(d, { weekday: "short" })}</span>
                <span className={cx("text-[17px] font-semibold leading-none tnum", d === today && !on && "text-aegean")}>{parseISO(d).getDate()}</span>
                <span className="flex h-1.5 gap-0.5" aria-label={`${list.length} activities`}>
                  {hues.map((h) => <span key={h} className="size-1.5 rounded-full" style={{ background: on ? "#fff" : `hsl(${h} 70% 52%)` }} />)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <aside className="grid gap-6 @5xl:grid-cols-[330px_minmax(0,1fr)] @5xl:items-start @min-[100rem]:sticky @min-[100rem]:top-6 @min-[100rem]:grid-cols-1">
        <div className="hidden @5xl:block"><MiniMonth s={s} kids={kids} date={date} today={today} onPick={jump} /></div>
        <div className="grid gap-5" role="tabpanel">
          <h2 className="sr-only">{fmtDay(date, { weekday: "long", month: "long", day: "numeric" })}</h2>
          <div className="flex items-baseline justify-between px-1">
            <p className="text-[17px] font-semibold text-ink">{fmtDay(date, { weekday: "long" })}<span className="font-normal text-ink-3"> · {fmtDay(date, { month: "long", day: "numeric" })}</span></p>
            {date === today && <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-[12px] font-semibold text-gold-ink">Today</span>}
          </div>
          {dayOcc.length === 0 ? (
            <div className="rounded-[22px] border border-dashed border-line-2 px-5 py-9 text-center">
              <p className="text-[15px] font-medium text-ink">Nothing scheduled</p>
              <p className="mt-1 text-[14px] text-ink-2">No activities for {kids.map((k) => k.firstName).join(" or ")} on this day.</p>
            </div>
          ) : (
            kids.filter((k) => dayOcc.some((o) => o.kid.id === k.id)).map((k) => (
              <section key={k.id} aria-label={k.firstName}>
                <div className="mb-2.5 flex items-center gap-2.5 px-1">
                  <Avatar user={k} size="sm" />
                  <h3 className="text-[16px] font-semibold text-ink">{k.firstName}</h3>
                </div>
                <ul className="grid gap-3 @3xl:grid-cols-2 @min-[100rem]:grid-cols-1">
                  {dayOcc.filter((o) => o.kid.id === k.id).map((o) => (
                    <li key={o.activity.id}>
                      <button
                        type="button" onClick={() => setEdit({ kid: k.id, act: o.activity.id, date: o.date })}
                        className={cx("card block w-full overflow-hidden p-4 text-left transition-shadow hover:shadow-lift", !o.attending && "opacity-70")}
                        style={{ backgroundImage: `radial-gradient(90% 60% at 100% 0%, hsl(${o.activity.hue} 80% 94% / 0.9), transparent 60%)` }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 text-[16px] font-semibold text-ink">
                              <span className="size-2.5 shrink-0 rounded-full" style={{ background: `hsl(${o.activity.hue} 70% 52%)` }} aria-hidden />
                              <span className="truncate">{o.activity.name}</span>
                            </p>
                            <p className="mt-1 text-[13px] text-ink-2 tnum">{fmtTime(o.activity.start)} – {fmtTime(o.activity.end)}{o.exception ? " · edited for this day" : ""}</p>
                          </div>
                          <ChevronRight className="mt-1 size-5 shrink-0 text-ink-3" aria-hidden />
                        </div>
                        {o.attending ? (
                          <div className="mt-3.5 grid gap-2 border-t border-line pt-3.5">
                            <NeedLine s={s} label="Drop-off" needed={o.needsDropoff} ride={o.dropoff} />
                            <NeedLine s={s} label="Pickup" needed={o.needsPickup} ride={o.pickup} />
                          </div>
                        ) : (
                          <p className="mt-3.5 border-t border-line pt-3.5 text-[14px] font-medium text-ink-3">Not attending</p>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </aside>

      <Sheet open={!!editing} onClose={() => setEdit(null)} title={editing ? `${editing.kid.firstName} · ${editing.activity.name}` : "Edit"}>
        {editing && (
          <div className="grid gap-1">
            <p className="mb-2 text-[14px] text-ink-2">{fmtDay(editing.date, { weekday: "long", month: "long", day: "numeric" })}. Changes apply to this day only; the usual schedule stays the same.</p>
            {[
              { k: "attending", label: "Attending", sub: "Turn off if they're skipping this day", v: editing.attending },
              { k: "needsDropoff", label: "Needs a drop-off", sub: "Home to activity", v: editing.needsDropoff },
              { k: "needsPickup", label: "Needs a pickup", sub: "Activity to home", v: editing.needsPickup },
            ].map((t) => (
              <div key={t.k} className="flex items-center justify-between gap-4 border-b border-line py-2.5 last:border-0">
                <div>
                  <p className="text-[15px] font-medium text-ink">{t.label}</p>
                  <p className="text-[13px] text-ink-3">{t.sub}</p>
                </div>
                <Toggle label={t.label} checked={t.v} disabled={t.k !== "attending" && !editing.attending} onChange={(v) => save(editing, { [t.k]: v })} />
              </div>
            ))}
            {editing.exception && enr && (
              <Button variant="ghost" className="mt-3 self-start" onClick={() => save(editing, { attending: true, needsDropoff: enr.needsDropoff, needsPickup: enr.needsPickup })}>Reset to usual</Button>
            )}
            <Button className="mt-4" size="lg" onClick={() => setEdit(null)}>Done</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/* ───────────── Availability ───────────── */
export function AvailabilityTab({ s, me, kids }: { s: S; me: User; kids: User[] }) {
  const setAvailability = useKairos((x) => x.setAvailability);
  const submit = useKairos((x) => x.submitAvailability);
  const confirm = useKairos((x) => x.confirmAssignment);
  const decline = useKairos((x) => x.declineAssignment);
  const today = todayISO();
  const [next, setNext] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const ws = addDays(weekStart(today), next ? 7 : 0);
  const submitted = (s.submittedWeeks[me.id] ?? []).includes(ws);

  const slots = useMemo(() => slotsForWeek(s, me.id, ws), [s, me.id, ws]);
  const byDay = useMemo(() => {
    const m = new Map<string, typeof slots>();
    for (const sl of slots) m.set(sl.date, [...(m.get(sl.date) ?? []), sl]);
    return [...m.entries()];
  }, [slots]);
  const needs = useMemo(
    () => kids.flatMap((k) => occurrencesFor(s, k.id, ws).filter((o) => o.attending).flatMap((o) => [
      ...(o.needsDropoff ? [{ o, k, dir: "dropoff" as const, ride: o.dropoff }] : []),
      ...(o.needsPickup ? [{ o, k, dir: "pickup" as const, ride: o.pickup }] : []),
    ])).sort((a, b) => (a.o.date + a.o.activity.start).localeCompare(b.o.date + b.o.activity.start)),
    [s, kids, ws],
  );
  const mine = useMemo(
    () => Object.values(s.rides).filter((r) => r.driverId === me.id && r.date >= ws && r.date < addDays(ws, 7) && r.status !== "completed").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    [s.rides, me.id, ws],
  );

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] text-ink-2">Week of {range(ws)}</p>
        <div role="group" aria-label="Week" className="glass inline-flex gap-0.5 rounded-full p-1">
          {[{ v: false, l: "This week" }, { v: true, l: "Next week" }].map((o) => (
            <button key={o.l} type="button" aria-pressed={next === o.v} onClick={() => setNext(o.v)}
              className={cx("h-9 rounded-full px-4 text-[14px] font-medium transition-colors", next === o.v ? "bg-white text-ink shadow-soft" : "text-ink-3 hover:text-ink-2")}>{o.l}</button>
          ))}
        </div>
      </div>

      <Section title="My kids need a ride" hint="Set from your schedule. Edit a day in the Week tab.">
        {needs.length === 0 ? (
          <p className="rounded-[22px] border border-dashed border-line-2 px-5 py-7 text-center text-[14px] text-ink-2">No rides needed this week.</p>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {needs.map(({ o, k, dir, ride }) => (
              <li key={`${k.id}${o.activity.id}${o.date}${dir}`} className="flex items-center gap-3 px-4 py-3.5">
                <div className="w-12 shrink-0 text-center">
                  <p className="text-[12px] font-medium text-ink-3">{fmtDay(o.date, { weekday: "short" })}</p>
                  <p className="text-[17px] font-semibold leading-tight text-ink tnum">{parseISO(o.date).getDate()}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-ink">{k.firstName} · {dir === "dropoff" ? "Drop-off to" : "Pickup from"} {o.activity.name}</p>
                  <p className="truncate text-[13px] text-ink-3 tnum">{fmtTime(dir === "dropoff" ? o.activity.start : o.activity.end)}{ride?.driverId ? ` · ${ride.driverId === me.id ? "You drive" : (s.users[ride.driverId]?.driverName ?? "Driver")}` : ""}</p>
                </div>
                {ride ? <StatusPill status={ride.status} /> : <span className="text-[13px] font-medium text-warn">Not arranged</span>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="I can drive" hint="Slots in your circles. Prefilled from your usual pattern; switch off any you can't do.">
        {byDay.length === 0 ? (
          <p className="rounded-[22px] border border-dashed border-line-2 px-5 py-7 text-center text-[14px] text-ink-2">No driving slots this week. Join a circle to start sharing rides.</p>
        ) : (
          <div className="grid gap-4">
            {byDay.map(([d, list]) => (
              <div key={d}>
                <p className="mb-1.5 px-1 text-[14px] font-medium text-ink-2">{fmtDay(d, { weekday: "long", month: "short", day: "numeric" })}</p>
                <ul className="card divide-y divide-line overflow-hidden">
                  {list.map((sl) => {
                    const locked = d < today || sl.ride.status === "completed" || !!sl.ride.live;
                    return (
                      <li key={sl.slotId} className="flex items-center gap-3 py-1.5 pl-4 pr-1.5">
                        <div className="min-w-0 flex-1 py-1.5">
                          <p className="truncate text-[15px] font-medium text-ink">{rideTitle(sl.ride, sl.activity.name)}</p>
                          <p className="truncate text-[13px] text-ink-3"><span className="tnum">{fmtTime(sl.time)}</span> · {sl.circle?.name}{sl.mine ? " · You're assigned" : ""}</p>
                        </div>
                        <Toggle label={`Can drive ${rideTitle(sl.ride, sl.activity.name)} on ${fmtDay(d)}`} checked={sl.available} disabled={locked} onChange={(v) => setAvailability(sl.slotId, v)} />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
        <div className="mt-5">
          <Button size="lg" className="w-full" icon={<Send className="size-[18px]" aria-hidden />} onClick={() => { submit(ws); setDone(ws); }}>
            {submitted ? "Update availability" : "Submit availability"}
          </Button>
          <AnimatePresence>
            {done === ws && (
              <motion.div
                role="status" initial={{ opacity: 0, y: 8, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0 }}
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden"
              >
                <div className="mt-3 flex items-center gap-3 rounded-[22px] bg-ok-100 px-4 py-3.5 text-ok">
                  <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <motion.circle cx="12" cy="12" r="10" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />
                    <motion.path d="M7.5 12.5l3 3 6-6.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.3, ease: [0.16, 1, 0.3, 1] }} />
                  </svg>
                  <p className="text-[15px] font-medium">Availability sent. Rides are matched below.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {submitted && done !== ws && <p className="mt-3 flex items-center justify-center gap-1.5 text-[14px] text-ink-3"><CircleCheck className="size-4 text-ok" aria-hidden />Submitted for this week</p>}
        </div>
      </Section>

      {(submitted || mine.length > 0) && (
        <Section title="Your driving assignments" hint={mine.length ? undefined : "Nothing assigned to you this week."}>
          {mine.length > 0 && (
            <ul className="card divide-y divide-line overflow-hidden">
              <AnimatePresence initial={false}>
                {mine.map((r) => (
                  <motion.li key={r.id} layout exit={{ opacity: 0, height: 0 }} className="px-4 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold text-ink">{rideTitle(r, s.activities[r.activityId].name)}</p>
                        <p className="mt-0.5 text-[13px] text-ink-3"><span className="tnum">{fmtDay(r.date)} · {fmtTime(r.time)}</span> · {r.passengerIds.map((i) => s.users[i]?.firstName).join(", ")}</p>
                      </div>
                      <StatusPill status={r.status} />
                    </div>
                    {r.status === "scheduled" && (
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" icon={<Hand className="size-4" aria-hidden />} onClick={() => confirm(r.id)}>Confirm</Button>
                        <Button size="sm" variant="secondary" onClick={() => decline(r.id)}>Decline</Button>
                      </div>
                    )}
                    {r.status === "confirmed" && <p className="mt-2 flex items-center gap-1 text-[13px] text-ok"><ArrowRight className="size-3.5" aria-hidden />Confirmed. Families have been notified.</p>}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Section>
      )}
    </div>
  );
}
