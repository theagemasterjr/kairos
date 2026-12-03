"use client";
/* Screens shown only in recording mode (lib/demo): onboarding's circle step, a focused dashboard, and the
   one-question schedule. Built from the app's own components and tokens. */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Car, Check, ChevronRight, CircleCheck, Hourglass, MapPin, Route, Scale, Sparkles } from "lucide-react";
import { useKairos } from "@/lib/store";
import { nextRide, occurrencesFor, recommendedCircles, type S } from "@/lib/selectors";
import { DAYS, addDays, fmtTime } from "@/lib/dates";
import { DEMO_IDS, DRIVE_DAYS, answerYes, demoWeek, joinCircles, rideIds } from "@/lib/demo";
import type { Activity, Ride, User } from "@/lib/types";
import { PageHeader } from "@/components/shell/AppShell";
import { NextHero } from "@/components/parent/home";
import { Section, fmtDay, useParent } from "@/components/parent/shared";
import Avatar, { AvatarStack } from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Sheet from "@/components/ui/Sheet";
import { cx } from "@/components/ui/cx";

const ease = [0.16, 1, 0.3, 1] as const;
const get = useKairos.getState;
const nameOf = (u?: User) => (u ? (u.driverName ?? u.firstName) : "");
const when = (a: Activity) => `${a.days.map((d) => DAYS[d]).join(", ")}s · ${fmtTime(a.start)}–${fmtTime(a.end)}`;
const joined = (s: S): string[] => [DEMO_IDS.fbla, DEMO_IDS.sbt].filter((c) => s.circles[c]?.memberFamilyIds.includes(DEMO_IDS.family));

/** Onboarding step 11 → join the picked circles, then the dashboard. */
export const joinPicked = (ids: string[]) => useKairos.setState(joinCircles(get(), ids));

/* ───────── onboarding: recommended circles ───────── */
export function DemoCircleStep({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const s = useKairos();
  const recs = useMemo(() => {
    const all = recommendedCircles(s, DEMO_IDS.family);
    return ["a_fbla", "a_sbt"].map((a) => all.find((r) => r.activity.id === a)).filter((r) => !!r);
  }, [s]);
  return (
    <ul className="grid gap-4">
      {recs.map((r, i) => {
        const on = value.includes(r.circle.id);
        const fams = r.circle.memberFamilyIds.map((f) => s.families[f]);
        const parents = fams.map((f) => s.users[f.parentIds[0]]);
        const kids = fams.flatMap((f) => f.studentIds.map((k) => s.users[k])).filter((k) => s.enrollments.some((e) => e.studentId === k.id && e.activityId === r.activity.id));
        return (
          <motion.li key={r.circle.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 + i * 0.12, ease }}>
            <button
              type="button" role="checkbox" aria-checked={on} onClick={() => onChange(on ? value.filter((x) => x !== r.circle.id) : [...value, r.circle.id])}
              className={cx("w-full rounded-[22px] border bg-white p-4 text-left transition-colors", on ? "border-aegean shadow-[inset_0_0_0_1px_var(--color-aegean)]" : "border-line-2 hover:bg-marble")}
            >
              <div className="flex items-start gap-3">
                <span className={cx("mt-1 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors", on ? "border-aegean bg-aegean text-white" : "border-line-2")}>{on && <Check className="size-3.5" aria-hidden />}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: `hsl(${r.activity.hue} 60% 32%)` }}>
                      <span className="size-1.5 rounded-full" style={{ background: `hsl(${r.activity.hue} 70% 45%)` }} />{r.activity.name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-0.5 text-[12px] font-medium text-gold-ink"><Sparkles className="size-3" aria-hidden />Best match</span>
                  </div>
                  <p className="mt-1 text-[18px] font-semibold text-ink">{r.circle.name}</p>
                  <p className="mt-0.5 text-[14px] text-ink-2">{when(r.activity)}</p>
                  <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-ink-2">
                    <div className="flex items-center gap-1.5"><MapPin className="size-4 text-aegean" aria-hidden /><dt className="sr-only">Distance</dt><dd><span className="font-semibold text-ink tnum">{r.distanceMi} mi</span> from home</dd></div>
                    <div className="flex items-center gap-1.5"><Route className="size-4 text-aegean" aria-hidden /><dt className="sr-only">Route overlap</dt><dd><span className="font-semibold text-ink tnum">{Math.round(r.overlap * 100)}%</span> route overlap</dd></div>
                  </dl>
                  <div className="mt-3 flex items-center gap-2.5 border-t border-line pt-3">
                    <AvatarStack users={parents} size="sm" max={4} />
                    <p className="min-w-0 text-[13px] leading-snug text-ink-3">
                      <span className="font-medium text-ink-2">{parents.map(nameOf).join(", ")}</span>
                      <span className="block truncate">{kids.map((k) => k.firstName).join(", ")} already go to {r.activity.name}</span>
                    </p>
                  </div>
                </div>
              </div>
            </button>
          </motion.li>
        );
      })}
    </ul>
  );
}

/* ───────── one ride, with who's responsible ───────── */
function RideRow({ s, date, activity, dir, ride, me }: { s: S; date: string; activity: Activity; dir: "dropoff" | "pickup"; ride?: Ride; me: User }) {
  const mine = ride?.driverId === me.id;
  const driver = ride?.driverId ? s.users[ride.driverId] : undefined;
  const kids = (ride?.passengerIds ?? []).map((i) => s.users[i]).filter(Boolean);
  const time = dir === "dropoff" ? activity.start : activity.end;
  return (
    <motion.li layout transition={{ duration: 0.4, ease }}
      className={cx("flex items-center gap-4 rounded-[22px] p-4 ring-1 ring-inset transition-colors duration-500", mine ? "bg-gold-100/70 ring-gold/50" : "bg-white ring-line")}>
      <div className="w-12 shrink-0 text-center">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-3">{fmtDay(date, { weekday: "short" })}</p>
        <p className="text-[24px] font-semibold leading-tight text-ink tnum">{Number(date.slice(8))}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: `hsl(${activity.hue} 60% 32%)` }}>
          <span className="size-1.5 rounded-full" style={{ background: `hsl(${activity.hue} 70% 45%)` }} />{activity.name} · {dir === "dropoff" ? "Drop-off" : "Pickup"}
        </p>
        <p className="mt-0.5 text-[17px] font-semibold text-ink tnum">{fmtTime(time)}</p>
        <p className="truncate text-[13px] text-ink-3">{dir === "dropoff" ? `Home → ${activity.place.name}` : `${activity.place.name} → Home`}{kids.length > 1 ? ` · ${kids.length} students` : ""}</p>
      </div>
      <div className="shrink-0 text-right">
        {mine ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-aegean px-3 py-1.5 text-[13px] font-semibold text-white"><Car className="size-4" aria-hidden />You drive</span>
        ) : driver ? (
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-2"><Avatar user={driver} size="sm" />{nameOf(driver)} drives</span>
        ) : (
          <span className="inline-flex rounded-full bg-warn-100 px-3 py-1.5 text-[13px] font-medium text-warn">Driver needed</span>
        )}
      </div>
    </motion.li>
  );
}

function WeekRides({ s, me }: { s: S; me: User }) {
  const { ws } = demoWeek();
  const rows = useMemo(() => occurrencesFor(s, DEMO_IDS.kid, ws).filter((o) => o.attending).flatMap((o) => [
    ...(o.needsDropoff ? [{ o, dir: "dropoff" as const, ride: o.dropoff }] : []),
    ...(o.needsPickup ? [{ o, dir: "pickup" as const, ride: o.pickup }] : []),
  ]), [s, ws]);
  return (
    <ul className="grid gap-3">
      {rows.map(({ o, dir, ride }) => <RideRow key={o.date + dir} s={s} date={o.date} activity={o.activity} dir={dir} ride={ride} me={me} />)}
    </ul>
  );
}

/* ───────── dashboard ───────── */
const greeting = (h: number) => (h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");

export function DemoDashboard() {
  const { s, me } = useParent();
  const { drop } = rideIds();
  const circles = joined(s);
  const stats = useMemo(() => {
    // estimate: each weekly ride Ava needs, shared across the circle's families, at ~25 min a ride
    const perWeek = circles.length;
    const share = circles.reduce((n, c) => n + (1 - 1 / s.circles[c].memberFamilyIds.length), 0) / Math.max(1, circles.length);
    const hours = Math.round(((perWeek * 4.3 * share * 25) / 60) * 10) / 10;
    const done = Object.values(s.rides).filter((r) => circles.includes(r.circleId) && r.status === "completed").length;
    return { hours, done };
  }, [s, circles]);
  if (!me) return null;
  const next = nextRide(s, me.id);
  const now = new Date();
  const answered = s.rides[drop]?.driverId === me.id;
  return (
    <>
      <PageHeader title={`${greeting(now.getHours())}, ${me.firstName}`} subtitle={now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })} />
      <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">{next && <NextHero ride={next} />}</div>
        <div className="grid content-start gap-3">
          <dl className="grid grid-cols-2 gap-3">
            <div className="card relative overflow-hidden p-4">
              <Hourglass className="absolute -right-3 -top-3 size-16 text-aegean/[0.06]" aria-hidden />
              <dt className="flex items-center gap-1.5 text-[13px] font-medium text-ink-3"><Hourglass className="size-3.5 text-aegean" aria-hidden />Time saved</dt>
              <dd className="mt-2 text-ink tnum"><span className="text-[30px] font-semibold tracking-[-0.03em]">{stats.hours}</span> <span className="text-[14px] text-ink-3">hrs</span></dd>
              <dd className="mt-1 text-[12px] text-ink-3">every month, estimated</dd>
            </div>
            <div className="card relative overflow-hidden p-4">
              <CircleCheck className="absolute -right-3 -top-3 size-16 text-ok/[0.08]" aria-hidden />
              <dt className="flex items-center gap-1.5 text-[13px] font-medium text-ink-3"><CircleCheck className="size-3.5 text-ok" aria-hidden />Rides completed</dt>
              <dd className="mt-2 text-[30px] font-semibold tracking-[-0.03em] text-ink tnum">{stats.done}</dd>
              <dd className="mt-1 text-[12px] text-ink-3">by your circles so far</dd>
            </div>
          </dl>
          <div className="card p-4">
            <p className="mb-2 text-[13px] font-medium text-ink-3">Your circles</p>
            <ul className="divide-y divide-line">
              {circles.map((c) => {
                const ci = s.circles[c], a = s.activities[ci.activityId];
                return (
                  <li key={c}>
                    <Link href={`/parent/circles/${c}`} className="flex items-center gap-3 py-2.5">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: `hsl(${a.hue} 70% 45%)` }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-ink">{ci.name}</span>
                        <span className="block text-[13px] text-ink-3">{ci.memberFamilyIds.length} families · {DAYS[a.days[0]]}s</span>
                      </span>
                      <AvatarStack users={ci.memberFamilyIds.map((f) => s.users[s.families[f].parentIds[0]])} size="xs" max={4} />
                      <ChevronRight className="size-4 text-ink-3" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
      <Section title="This week" className="mt-8" action={!answered ? <Button size="sm" href="/parent/schedule" icon={<Car className="size-4" aria-hidden />}>Plan my driving</Button> : undefined}>
        <WeekRides s={s} me={me} />
      </Section>
    </>
  );
}

/* ───────── schedule: one question, then the shared week ───────── */
export function DemoSchedule() {
  const { s, me } = useParent();
  const { drop, pick } = rideIds();
  const { ws, wed } = demoWeek();
  const answered = s.rides[drop]?.driverId === me?.id;
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (answered) return;
    const t = setTimeout(() => setAsk(true), 450);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- first visit only
  if (!me) return null;

  const fbla = s.activities.a_fbla;
  const dropRide = s.rides[drop];
  const riders = (dropRide?.passengerIds ?? []).map((i) => s.users[i]).filter(Boolean);
  const yes = () => {
    useKairos.setState(answerYes(get()));
    setAsk(false);
    setTimeout(() => { if (get().rides[pick]?.status === "scheduled") get().confirmAssignment(pick); }, 1600);
  };
  const ours = [s.rides[drop], s.rides[pick]].filter((r) => r?.driverId);
  const mineN = ours.filter((r) => r.driverId === me.id).length, othersN = ours.length - mineN;
  const days = DRIVE_DAYS.map((d) => DAYS[d]).join(" and ");

  return (
    <>
      <PageHeader title="Schedule" subtitle={`Week of ${fmtDay(ws, { month: "short", day: "numeric" })} – ${fmtDay(addDays(ws, 6), { month: "short", day: "numeric" })}`} />
      <div className="grid gap-6">
        <div className="card flex flex-wrap items-center gap-4 p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gold-100 text-gold-ink"><Scale className="size-5" aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-semibold text-ink">{answered ? `You drive ${mineN}, the circle covers ${othersN}` : "Your circles take turns driving"}</p>
            <p className="mt-0.5 text-[14px] text-ink-2">{answered ? `You're available ${days}. ` : ""}Kairos asks whoever is free and has driven least, so every family gives about as much as it gets.</p>
          </div>
          {answered && (
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-ink/[0.06] @3xl:w-48" aria-hidden>
              <motion.span className="bg-gold" initial={{ width: 0 }} animate={{ width: `${(mineN / Math.max(1, ours.length)) * 100}%` }} transition={{ duration: 0.8, ease }} />
              <motion.span className="bg-aegean" initial={{ width: 0 }} animate={{ width: `${(othersN / Math.max(1, ours.length)) * 100}%` }} transition={{ duration: 0.8, delay: 0.15, ease }} />
            </div>
          )}
        </div>
        <WeekRides s={s} me={me} />
        {!answered && <Button size="lg" className="w-full @3xl:w-fit" icon={<Car className="size-5" aria-hidden />} onClick={() => setAsk(true)}>Share when I can drive</Button>}
      </div>

      <Sheet open={ask} onClose={() => setAsk(false)} title="Driving this week">
        <div className="pt-1">
          <span className="grid size-12 place-items-center rounded-full bg-glacier text-aegean"><Car className="size-6" aria-hidden /></span>
          <p className="mt-4 font-display text-[28px] leading-[1.1] text-ink">Are you available to drive on {days}?</p>
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-[18px] bg-marble/80 ring-1 ring-inset ring-line">
            <li className="flex items-center gap-3 px-3.5 py-3">
              <span className="w-10 shrink-0 text-[13px] font-semibold uppercase text-ink-3">{fmtDay(wed, { weekday: "short" })}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium text-ink tnum">FBLA drop-off · {fmtTime(fbla.start)}</p>
                <p className="truncate text-[13px] text-ink-3">{new Intl.ListFormat("en", { type: "conjunction" }).format(riders.map((k) => k.firstName))} · {fbla.place.name}</p>
              </div>
              <AvatarStack users={riders} size="xs" max={4} />
            </li>
            <li className="flex items-center gap-3 px-3.5 py-3">
              <span className="w-10 shrink-0 text-[13px] font-semibold uppercase text-ink-3">{fmtDay(addDays(wed, 1), { weekday: "short" })}</span>
              <p className="min-w-0 flex-1 text-[15px] text-ink-2">Open to help if the circle needs a driver</p>
            </li>
          </ul>
          <Button size="lg" className="mt-6 w-full" icon={<Check className="size-5" aria-hidden />} onClick={yes}>Yes, I&apos;m available</Button>
        </div>
      </Sheet>
    </>
  );
}
