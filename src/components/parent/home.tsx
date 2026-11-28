"use client";
import Link from "next/link";
import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, CalendarDays, Car, CircleCheck, Radio, TriangleAlert, UserPlus } from "lucide-react";
import { useKairos } from "@/lib/store";
import { pendingAssignments, rideEta, ridesForUser, type S } from "@/lib/selectors";
import { addDays, atMs, fmtTime, todayISO, weekStart } from "@/lib/dates";
import { routeBetween } from "@/lib/geo";
import type { Ride, User } from "@/lib/types";
import MockMap from "../map/MockMap";
import EtaHero from "../ride/EtaHero";
import Avatar, { AvatarStack } from "../ui/Avatar";
import Button from "../ui/Button";
import StatusPill from "../ui/StatusPill";
import { cx } from "../ui/cx";
import { fmtDay, kidNames, rideMap, rideTitle, useNow } from "./shared";

/* ───────── hero: a ride is live right now ───────── */
export function LiveHero({ ride }: { ride: Ride }) {
  const s = useKairos();
  const act = s.activities[ride.activityId];
  const driver = ride.driverId ? s.users[ride.driverId] : undefined;
  const mine = ride.driverId === s.currentUserId;
  const eta = rideEta(ride);
  const map = rideMap(s, ride);
  const kids = ride.passengerIds.map((i) => s.users[i]);
  return (
    <section aria-label="Ride in progress" className="glass-aegean relative flex h-full flex-col overflow-hidden rounded-[30px]">
      <div className="relative h-[190px] @3xl:h-[250px] @5xl:h-auto @5xl:min-h-[260px] @5xl:flex-1">
        <MockMap {...map} interactive={false} fitPadding={44} className="absolute inset-0 h-full w-full" />
        <div className="absolute left-3 top-3"><StatusPill status={ride.status} className="shadow-soft" /></div>
      </div>
      <div className="relative z-[2]">
        <SkyArcs />
        <EtaHero
          bare tone="aegean" minutes={eta.minutes} arrivalLabel={eta.arrivalLabel} status={undefined}
          label={eta.nextStop ? `${ride.status === "arrived" ? "At" : "To"} ${eta.nextStop}` : act.name}
          progress={ride.live?.progress}
        />
      </div>
      <div className="relative z-[2] flex items-center gap-3 border-t border-white/15 px-5 py-4">
        {driver && <Avatar user={driver} size="md" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-white">{mine ? "You're driving" : driver ? `${driver.driverName ?? driver.firstName} is driving` : "Driver pending"}</p>
          <p className="truncate text-[14px] text-white/75">{kidNames(kids)} · {act.name}</p>
        </div>
        <Button href="/parent/live" variant="secondary" icon={<Radio className="size-4" aria-hidden />}>Open live</Button>
      </div>
    </section>
  );
}

/* ───────── hero: next ride (nothing live) ───────── */
export function NextHero({ ride }: { ride: Ride }) {
  const s = useKairos();
  const now = useNow(30_000);
  const act = s.activities[ride.activityId];
  const driver = ride.driverId ? s.users[ride.driverId] : undefined;
  const mine = ride.driverId === s.currentUserId;
  const kids = ride.passengerIds.map((i) => s.users[i]).filter(Boolean);
  const [h, m] = ride.time.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  const mins = Math.round((atMs(ride.date, ride.time) - now) / 60000);
  const when = ride.date === todayISO() ? "Today" : fmtDay(ride.date, { weekday: "long" });
  const away = mins <= 0 ? null : mins < 90 ? `in ${mins} min` : mins < 24 * 60 ? `in ${Math.round(mins / 6) / 10} h` : null;
  const drop = ride.direction === "dropoff";
  return (
    <Link href="/parent/schedule" className="glass-aegean group flex h-full flex-col justify-center overflow-hidden rounded-[30px] transition-transform duration-500 [transition-timing-function:var(--ease-out-expo)] hover:-translate-y-0.5">
      <SkyArcs />
      <div className="relative z-[2] p-5 @3xl:p-7">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[14px] font-medium text-white/75">Next ride · {when}{away ? ` · ${away}` : ""}</p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white ring-1 ring-inset ring-white/20 backdrop-blur">
            <span className={cx("size-1.5 rounded-full", ride.status === "confirmed" ? "bg-[#7ee2b0]" : "bg-gold")} />
            {ride.status === "confirmed" ? "Confirmed" : ride.status === "scheduled" ? "Awaiting confirmation" : ride.status === "uncovered" ? "No driver" : "Planned"}
          </span>
        </div>
        <motion.p
          initial={{ opacity: 0, y: 12, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="mt-4 flex items-baseline gap-2 leading-none text-white tnum"
        >
          <span className="text-[68px] font-semibold tracking-[-0.045em] @3xl:text-[84px]">{h % 12 || 12}:{String(m).padStart(2, "0")}</span>
          <span className="text-[22px] font-semibold text-white/60">{ap}</span>
        </motion.p>
        <p className="mt-2 font-display text-[24px] leading-tight text-white">{rideTitle(ride, act.name)}</p>
        <div className="mt-4 flex items-center gap-2.5 text-[13px] font-medium text-white/70">
          <span className="truncate">{drop ? "Home" : act.place.name}</span>
          <span className="relative h-px min-w-10 flex-1 bg-[linear-gradient(90deg,rgb(255_255_255/0.2),rgb(212_175_106/0.9))]">
            <span className="absolute -top-[3px] right-0 size-[7px] rounded-full bg-gold shadow-[0_0_10px_rgb(212_175_106)]" />
          </span>
          <span className="truncate">{drop ? act.place.name : "Home"}</span>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 rounded-[18px] bg-white/10 px-3.5 py-3 ring-1 ring-inset ring-white/15 backdrop-blur">
          <p className="flex min-w-0 items-center gap-2.5 text-[15px] text-white">
            {mine ? (
              <><span className="grid size-8 place-items-center rounded-full bg-white text-aegean"><Car className="size-4" aria-hidden /></span><span className="font-semibold">You&apos;re driving</span></>
            ) : driver ? (
              <><Avatar user={driver} size="sm" /><span className="truncate"><b className="font-semibold">{driver.driverName ?? driver.firstName}</b> <span className="text-white/70">drives {kidNames(kids)}</span></span></>
            ) : (
              <span className="text-white/75">No driver yet</span>
            )}
          </p>
          <AvatarStack users={kids} size="sm" />
        </div>
      </div>
    </Link>
  );
}

/* ───────── This week at a glance ───────── */
export function WeekGlance({ s, me }: { s: S; me: User }) {
  const today = todayISO();
  const days = useMemo(() => {
    const ws = weekStart(today);
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(ws, i);
      const rides = ridesForUser(s, me.id, date);
      return { date, rides, mine: rides.filter((r) => r.driverId === me.id).length };
    });
  }, [s, me.id, today]);
  const total = days.reduce((n, d) => n + d.rides.length, 0);
  const mine = days.reduce((n, d) => n + d.mine, 0);
  return (
    <Link href="/parent/schedule" className="card block p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="title-display text-[24px] text-ink">This week</p>
        <p className="text-[13px] text-ink-3 tnum">{total} rides · you drive {mine}</p>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const [, , dd] = d.date.split("-");
          const on = d.date === today;
          return (
            <div key={d.date} className={cx("flex flex-col items-center gap-1.5 rounded-[14px] py-2.5 transition-colors", on ? "bg-[linear-gradient(180deg,#1b6699,#0b4f7c)] text-white shadow-[0_8px_18px_-8px_rgb(11_79_124/0.7)]" : "bg-marble/80 text-ink ring-1 ring-inset ring-line")}>
              <span className={cx("text-[11px] font-semibold uppercase tracking-wide", on ? "text-white/75" : "text-ink-3")}>{fmtDay(d.date, { weekday: "narrow" })}</span>
              <span className="text-[17px] font-semibold leading-none tnum">{Number(dd)}</span>
              <span className="flex h-2 items-center gap-0.5">
                {d.rides.slice(0, 4).map((r) => (
                  <span key={r.id} className={cx("size-1.5 rounded-full", r.driverId === me.id && "ring-1 ring-gold ring-offset-1 ring-offset-transparent")} style={{ background: on ? "#fff" : `hsl(${s.activities[r.activityId].hue} 70% 50%)` }} />
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </Link>
  );
}

/* ───────── carpool map: home, activities, the usual routes ───────── */
export function CarpoolMap({ s, familyId }: { s: S; familyId: string }) {
  const fam = s.families[familyId];
  const data = useMemo(() => {
    const ids = [...new Set(s.enrollments.filter((e) => fam.studentIds.includes(e.studentId)).map((e) => e.activityId))];
    const acts = ids.map((i) => s.activities[i]).filter(Boolean);
    const places = [...new Map(acts.map((a) => [a.place.name, a])).values()];
    return {
      markers: [
        { id: "home", point: fam.home.point, kind: "home" as const, label: "Home" },
        ...places.map((a) => ({ id: a.id, point: a.place.point, kind: "activity" as const, label: a.place.name })),
      ],
      routes: places.map((a) => ({ points: routeBetween(fam.home.point, a.place.point), tone: "muted" as const })),
      fit: [fam.home.point, ...places.map((a) => a.place.point)],
      count: acts.length,
    };
  }, [s, fam]);
  return (
    <div className="card overflow-hidden">
      <div className="flex items-baseline justify-between gap-3 px-5 pb-3 pt-4">
        <p className="title-display text-[24px] text-ink">Your carpool map</p>
        <p className="text-[13px] text-ink-3">{data.count} activities</p>
      </div>
      <MockMap markers={data.markers} routes={data.routes} fit={data.fit} fitPadding={56} className="h-[280px] @5xl:h-[360px]" interactive />
    </div>
  );
}

/** Slowly turning champagne arcs — Kairos' "right moment" dial, behind hero modules. */
export function SkyArcs() {
  return (
    <motion.svg
      viewBox="0 0 400 400" aria-hidden className="pointer-events-none absolute -right-28 -top-24 z-[1] size-[380px] opacity-70"
      animate={{ rotate: 360 }} transition={{ duration: 120, repeat: Infinity, ease: "linear" }}
    >
      {[190, 150, 112, 78].map((r, i) => (
        <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="rgb(212 175 106)" strokeOpacity={0.5 - i * 0.08}
          strokeWidth={i ? 0.8 : 1.4} strokeDasharray={i % 2 ? "2 7" : `${r * 2.2} ${r * 4}`} strokeLinecap="round" />
      ))}
    </motion.svg>
  );
}

/* ───────── "Needs you" ───────── */
function Row({ icon, tone = "aegean", title, body, children }: { icon: React.ReactNode; tone?: "aegean" | "warn" | "danger"; title: string; body?: string; children?: React.ReactNode }) {
  const t = { aegean: "bg-glacier text-aegean", warn: "bg-warn-100 text-warn", danger: "bg-danger-100 text-danger" }[tone];
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
      <div className="flex gap-3.5 px-4 py-4">
        <span className={cx("grid size-10 shrink-0 place-items-center rounded-full", t)}>{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-snug text-ink">{title}</p>
          {body && <p className="mt-0.5 text-[14px] leading-snug text-ink-2">{body}</p>}
          {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
        </div>
      </div>
    </motion.li>
  );
}

const rideWhen = (r: Ride) => `${r.date === todayISO() ? "Today" : fmtDay(r.date)} · ${fmtTime(r.time)}`;

export function NeedsYou({ s, me, familyId, kidFilter }: { s: S; me: User; familyId: string; kidFilter: string }) {
  const confirm = useKairos((x) => x.confirmAssignment);
  const decline = useKairos((x) => x.declineAssignment);
  const vote = useKairos((x) => x.voteMembership);
  const cover = useKairos((x) => x.acceptReplacement);
  const markRead = useKairos((x) => x.markNotificationRead);
  const fam = s.families[familyId];

  const data = useMemo(() => {
    const today = todayISO();
    const kids = fam.studentIds;
    const assignments = pendingAssignments(s, me.id);
    const covers = s.notifications.filter((n) => n.userId === me.id && !n.read && n.action?.type === "accept_replacement" && n.action.rideId && s.rides[n.action.rideId]?.status === "needs_driver");
    const gaps = Object.values(s.rides)
      .filter((r) => r.date >= today && (r.status === "uncovered" || r.status === "needs_driver") && r.passengerIds.some((p) => kids.includes(p) && (kidFilter === "all" || p === kidFilter)))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const memberships = s.memberships.filter((m) => m.status === "pending" && m.familyId !== familyId && s.circles[m.circleId]?.memberFamilyIds.includes(familyId));
    const needsAvail = !(s.submittedWeeks[me.id] ?? []).includes(weekStart(today));
    return { assignments, covers, gaps, memberships, needsAvail };
  }, [s, me.id, fam, familyId, kidFilter]);

  const empty = !data.assignments.length && !data.covers.length && !data.gaps.length && !data.memberships.length && !data.needsAvail;
  const kidsOf = (r: Ride) => kidNames(r.passengerIds.map((i) => s.users[i]));

  return (
    <div className="card overflow-hidden">
      {empty ? (
        <div className="flex items-center gap-3.5 px-4 py-5">
          <span className="grid size-10 place-items-center rounded-full bg-ok-100 text-ok"><CircleCheck className="size-5" aria-hidden /></span>
          <div>
            <p className="text-[15px] font-semibold text-ink">You&apos;re all set</p>
            <p className="text-[14px] text-ink-2">Nothing needs you right now.</p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          <AnimatePresence initial={false}>
            {data.gaps.map((r) => (
              <Row key={`gap-${r.id}`} tone="danger" icon={<TriangleAlert className="size-5" aria-hidden />}
                title={r.status === "uncovered" ? `No driver for ${kidsOf(r)}` : `Finding a driver for ${kidsOf(r)}`}
                body={`${rideTitle(r, s.activities[r.activityId].name)} · ${rideWhen(r)}. ${r.status === "uncovered" ? "Please arrange another way." : "We're asking the circle."}`}>
                <Button size="sm" variant="secondary" href="/parent/schedule">Open schedule</Button>
              </Row>
            ))}
            {data.assignments.map((r) => (
              <Row key={`as-${r.id}`} icon={<Car className="size-5" aria-hidden />} title="Can you drive?"
                body={`${rideTitle(r, s.activities[r.activityId].name)} · ${rideWhen(r)} · ${kidsOf(r)}`}>
                <Button size="sm" onClick={() => confirm(r.id)}>Confirm</Button>
                <Button size="sm" variant="secondary" onClick={() => decline(r.id)}>Decline</Button>
              </Row>
            ))}
            {data.covers.map((n) => {
              const r = s.rides[n.action!.rideId!];
              return (
                <Row key={`cv-${n.id}`} tone="warn" icon={<Car className="size-5" aria-hidden />} title="Can you cover a ride?"
                  body={`${rideTitle(r, s.activities[r.activityId].name)} · ${rideWhen(r)} · ${kidsOf(r)}`}>
                  <Button size="sm" onClick={() => cover(r.id)}>I can cover it</Button>
                  <Button size="sm" variant="secondary" onClick={() => markRead(n.id)}>Not now</Button>
                </Row>
              );
            })}
            {data.memberships.map((m) => {
              const fm = s.families[m.familyId], c = s.circles[m.circleId];
              return (
                <Row key={`m-${m.id}`} icon={<UserPlus className="size-5" aria-hidden />} title={`The ${fm.name} family wants to join`}
                  body={`${c.name} · ${fm.neighborhood}`}>
                  <Button size="sm" onClick={() => vote(m.id, true)}>Approve</Button>
                  <Button size="sm" variant="secondary" onClick={() => vote(m.id, false)}>Decline</Button>
                </Row>
              );
            })}
            {data.needsAvail && (
              <Row key="avail" tone="warn" icon={<CalendarClock className="size-5" aria-hidden />} title="Share your driving availability"
                body="Tell your circles when you can drive this week so rides can be arranged.">
                <Button size="sm" href="/parent/schedule?tab=availability" icon={<CalendarDays className="size-4" aria-hidden />}>Set availability</Button>
              </Row>
            )}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
