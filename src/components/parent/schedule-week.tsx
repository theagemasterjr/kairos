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
import StatusPill from "../ui/StatusPill";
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

/* ───────── desktop week calendar (Cron / Google Calendar style) ───────── */
const H0 = 8, H1 = 20, ROW = 46;
const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
function WeekGrid({ days, occ, today, selected, onPick, onDay }: { days: string[]; occ: Occ[]; today: string; selected: string; onPick: (o: Occ) => void; onDay: (d: string) => void }) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const top = (m: number) => ((m - H0 * 60) / 60) * ROW;
  return (
    <div className="card hidden overflow-hidden @5xl:block">
      <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-line bg-[linear-gradient(180deg,#fff,#fbfcfd)]">
        <span />
        {days.map((d) => {
          const on = d === selected, isToday = d === today;
          return (
            <button key={d} type="button" onClick={() => onDay(d)} className={cx("flex flex-col items-center gap-0.5 border-l border-line py-3 transition-colors hover:bg-glacier/40", on && "bg-glacier/60")}>
              <span className="text-[12px] font-semibold uppercase tracking-wide text-ink-3">{fmtDay(d, { weekday: "short" })}</span>
              <span className={cx("grid size-9 place-items-center rounded-full text-[18px] font-semibold tnum", isToday ? "bg-[linear-gradient(180deg,#1b6699,#0b4f7c)] text-white shadow-[0_6px_14px_-6px_rgb(11_79_124/0.7)]" : "text-ink")}>{parseISO(d).getDate()}</span>
            </button>
          );
        })}
      </div>
      <div className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]" style={{ height: (H1 - H0) * ROW }}>
        {/* hour labels + lines */}
        <div className="relative">
          {Array.from({ length: H1 - H0 }, (_, i) => (
            <span key={i} className="absolute right-2 -translate-y-1/2 text-[11px] text-ink-3 tnum" style={{ top: i * ROW }}>{i === 0 ? "" : `${((H0 + i - 1) % 12) + 1} ${H0 + i < 12 ? "AM" : "PM"}`}</span>
          ))}
        </div>
        {days.map((d) => {
          // one block per activity per day, listing every child attending it
          const groups = new Map<string, Occ & { kidsLabel: string }>();
          for (const o of occ.filter((x) => x.date === d && x.attending)) {
            const g = groups.get(o.activity.id);
            if (g) { g.kidsLabel += ` & ${o.kid.firstName}`; g.needsDropoff ||= o.needsDropoff; g.needsPickup ||= o.needsPickup; }
            else groups.set(o.activity.id, { ...o, kidsLabel: o.kid.firstName });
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
          return (
            <div key={d} className={cx("relative border-l border-line", d === today && "bg-[linear-gradient(180deg,rgb(234_244_255/0.55),rgb(234_244_255/0.15))]")}>
              {Array.from({ length: H1 - H0 }, (_, i) => <span key={i} className="absolute inset-x-0 border-t border-line/70" style={{ top: i * ROW }} />)}
              {placed.map(({ o, s0, e0, lane }) => (
                <button
                  key={`${o.kid.id}-${o.activity.id}`} type="button" onClick={() => onPick(o)}
                  className="group absolute overflow-hidden rounded-[10px] px-2 py-1.5 text-left shadow-[0_1px_2px_rgb(9_40_62/0.08)] ring-1 ring-inset transition-[transform,box-shadow] duration-200 hover:z-10 hover:-translate-y-px hover:shadow-[0_8px_18px_-8px_rgb(9_40_62/0.35)]"
                  style={{
                    top: top(s0) + 2, height: Math.max(30, top(e0) - top(s0) - 4),
                    left: `calc(${(lane / n) * 100}% + 3px)`, width: `calc(${100 / n}% - 6px)`,
                    background: `linear-gradient(180deg, hsl(${o.activity.hue} 80% 96%), hsl(${o.activity.hue} 70% 92%))`,
                    color: `hsl(${o.activity.hue} 60% 24%)`, ["--tw-ring-color" as string]: `hsl(${o.activity.hue} 60% 60% / 0.35)`,
                  }}
                >
                  <span className="absolute inset-y-1.5 left-1 w-[3px] rounded-full" style={{ background: `hsl(${o.activity.hue} 70% 50%)` }} />
                  <span className="block truncate pl-1.5 text-[12px] font-semibold">{o.activity.name}</span>
                  <span className="block truncate pl-1.5 text-[11px] opacity-80">{o.kidsLabel}</span>
                  {n === 1 ? (
                    <span className="mt-0.5 flex gap-1 pl-1.5 text-[10px] font-semibold opacity-80">
                      {o.needsDropoff && <span className="rounded-full bg-white/70 px-1.5">Drop-off</span>}
                      {o.needsPickup && <span className="rounded-full bg-white/70 px-1.5">Pickup</span>}
                    </span>
                  ) : (
                    <span className="block truncate pl-1.5 text-[10px] font-semibold opacity-70 tnum">{o.activity.start}–{o.activity.end}</span>
                  )}
                </button>
              ))}
              {d === today && nowMin > H0 * 60 && nowMin < H1 * 60 && (
                <span className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: top(nowMin) }}>
                  <span className="-ml-1 size-2 rounded-full bg-gold shadow-[0_0_0_3px_rgb(212_175_106/0.3)]" />
                  <span className="h-px flex-1 bg-gold" />
                </span>
              )}
            </div>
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

  const occ = useMemo<Occ[]>(() => kids.flatMap((k) => occurrencesFor(s, k.id, ws).map((o) => ({ ...o, kid: k }))), [s, kids, ws]);
  const dayOcc = occ.filter((o) => o.date === date);
  const editing = edit ? occ.find((o) => o.kid.id === edit.kid && o.activity.id === edit.act && o.date === edit.date) : undefined;
  const enr = editing ? s.enrollments.find((e) => e.studentId === editing.kid.id && e.activityId === editing.activity.id) : undefined;

  const save = (o: Occ, patch: { attending?: boolean; needsDropoff?: boolean; needsPickup?: boolean }) =>
    setException({ studentId: o.kid.id, activityId: o.activity.id, date: o.date, attending: o.attending, needsDropoff: o.needsDropoff, needsPickup: o.needsPickup, ...patch });

  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[17px] font-semibold text-ink">{off === 0 ? "This week" : off === 1 ? "Next week" : off === -1 ? "Last week" : "Week of"} <span className="font-normal text-ink-3">· {range(ws)}</span></p>
        <div className="flex gap-1">
          <button type="button" aria-label="Previous week" onClick={() => setOff(off - 1)} className="grid size-11 place-items-center rounded-full text-ink-2 hover:bg-ink/[0.06]"><ChevronLeft className="size-5" aria-hidden /></button>
          <button type="button" aria-label="Next week" onClick={() => setOff(off + 1)} className="grid size-11 place-items-center rounded-full text-ink-2 hover:bg-ink/[0.06]"><ChevronRight className="size-5" aria-hidden /></button>
        </div>
      </div>

      <WeekGrid days={days} occ={occ} today={today} selected={date} onPick={(o) => { setSel(o.date); setEdit({ kid: o.kid.id, act: o.activity.id, date: o.date }); }} onDay={setSel} />

      <div role="tablist" aria-label="Day of week" className="grid grid-cols-7 gap-1.5 @5xl:hidden">
        {days.map((d) => {
          const on = d === date;
          const list = occ.filter((o) => o.date === d && o.attending);
          const hues = [...new Set(list.map((o) => o.activity.hue))].slice(0, 3);
          return (
            <button
              key={d} type="button" role="tab" aria-selected={on} onClick={() => setSel(d)}
              className={cx("flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-[16px] py-2 transition-colors", on ? "bg-aegean text-white shadow-soft" : "border border-line bg-white text-ink hover:bg-marble")}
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

      <div className="grid gap-6" role="tabpanel">
        <h2 className="sr-only">{fmtDay(date, { weekday: "long", month: "long", day: "numeric" })}</h2>
        <p className="px-1 text-[15px] text-ink-2">{fmtDay(date, { weekday: "long", month: "long", day: "numeric" })}{date === today ? " · Today" : ""}</p>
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
                <h3 className="text-[17px] font-semibold text-ink">{k.firstName}</h3>
              </div>
              <ul className="grid gap-3 @3xl:grid-cols-2">
                {dayOcc.filter((o) => o.kid.id === k.id).map((o) => (
                  <li key={o.activity.id}>
                    <button
                      type="button" onClick={() => setEdit({ kid: k.id, act: o.activity.id, date: o.date })}
                      className={cx("card block w-full p-4 text-left transition-shadow hover:shadow-lift", !o.attending && "opacity-70")}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-[17px] font-semibold text-ink">
                            <span className="size-2.5 shrink-0 rounded-full" style={{ background: `hsl(${o.activity.hue} 70% 52%)` }} aria-hidden />
                            <span className="truncate">{o.activity.name}</span>
                          </p>
                          <p className="mt-1 text-[14px] text-ink-2 tnum">{fmtTime(o.activity.start)} – {fmtTime(o.activity.end)}{o.exception ? " · edited for today" : ""}</p>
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
