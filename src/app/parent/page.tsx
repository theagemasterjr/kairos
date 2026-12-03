"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Hourglass, Scale } from "lucide-react";
import { activeRideFor, isLive, nextRide, timeSavedHours, todayRides } from "@/lib/selectors";
import { fmtTime } from "@/lib/dates";
import { PageHeader } from "@/components/shell/AppShell";
import Segmented from "@/components/ui/Segmented";
import { CarpoolMap, LiveHero, NeedsYou, NextHero, WeekGlance } from "@/components/parent/home";
import { PageSkeleton, ParentRideCard, Section, fmtDay, rideHref, useParent } from "@/components/parent/shared";
import { DemoDashboard } from "@/components/system/DemoScreens";
import { isDemo } from "@/lib/demo";

const greeting = (h: number) => (h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");

export default function ParentHome() {
  const [kid, setKid] = useState("all");
  const { s, me, family, kids, ready } = useParent();

  const data = useMemo(() => {
    if (!me) return null;
    const active = activeRideFor(s, me.id);
    return { live: active && isLive(active) ? active : undefined, next: nextRide(s, me.id), today: todayRides(s, me.id) };
  }, [s, me]);

  if (!ready || !me || !family || !data) return <PageSkeleton />;
  if (isDemo()) return <DemoDashboard />;

  const now = new Date();
  const shown = data.today.filter((r) => kid === "all" || r.passengerIds.includes(kid));
  const nextLabel = data.next && !shown.length ? `Next: ${fmtDay(data.next.date, { weekday: "long" })} at ${fmtTime(data.next.time)}` : "";
  const saved = timeSavedHours(s, family.id);
  const bal = family.balance;

  return (
    <>
      <PageHeader
        title={`${greeting(now.getHours())}, ${me.firstName}`}
        subtitle={now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
      />

      <div className="grid gap-7 @5xl:grid-cols-[minmax(0,1fr)_400px] @5xl:gap-x-8 @5xl:gap-y-6 @5xl:[grid-template-areas:'hero_needs''hero_stats''hero_week''today_today''map_map'] @5xl:[grid-template-rows:auto_auto_1fr_auto_auto]">
        <div className="min-w-0 @5xl:h-full @5xl:[grid-area:hero]">
          {data.live ? (
            <LiveHero ride={data.live} />
          ) : data.next ? (
            <NextHero ride={data.next} />
          ) : (
            <div className="card p-6 text-center">
              <p className="text-[17px] font-semibold text-ink">No rides coming up</p>
              <p className="mt-1 text-[15px] text-ink-2">
                Add an activity in your <Link href="/parent/schedule" className="font-medium text-aegean">schedule</Link> and Kairos will line up drivers.
              </p>
            </div>
          )}
        </div>

        <Section title="Needs you" className="@5xl:[grid-area:needs]">
          <NeedsYou s={s} me={me} familyId={family.id} kidFilter={kid} />
        </Section>

        <Section
          title="Today's rides" className="@5xl:[grid-area:today]"
          action={kids.length > 1 ? (
            <Segmented ariaLabel="Filter by child" value={kid} onChange={setKid}
              options={[{ value: "all", label: "All" }, ...kids.map((k) => ({ value: k.id, label: k.firstName }))]} />
          ) : undefined}
        >
          {shown.length ? (
            <ul className="grid gap-3 @3xl:grid-cols-2 @min-[1180px]:grid-cols-3">
              {shown.map((r) => <li key={r.id}><ParentRideCard ride={r} href={rideHref(r)} /></li>)}
            </ul>
          ) : (
            <div className="rounded-[22px] border border-dashed border-line-2 px-5 py-8 text-center">
              <p className="text-[15px] font-medium text-ink">{kid === "all" ? "No rides today" : "No rides today for this child"}</p>
              {nextLabel && <p className="mt-1 text-[14px] text-ink-2">{nextLabel}</p>}
            </div>
          )}
        </Section>

        <dl className="grid grid-cols-2 gap-3 self-start @5xl:[grid-area:stats]">
          <Link href="/parent/profile" className="card relative overflow-hidden p-4">
            <Hourglass className="absolute -right-3 -top-3 size-16 text-aegean/[0.06]" aria-hidden />
            <dt className="flex items-center gap-1.5 text-[13px] font-medium text-ink-3"><Hourglass className="size-3.5 text-aegean" aria-hidden />Time saved</dt>
            <dd className="mt-2 text-ink tnum"><span className="text-[30px] font-semibold tracking-[-0.03em]">{saved}</span> <span className="text-[14px] text-ink-3">hours</span></dd>
            <dd className="mt-1 text-[12px] text-ink-3">not spent driving</dd>
          </Link>
          <Link href="/parent/profile" className="card relative overflow-hidden p-4">
            <Scale className="absolute -right-3 -top-3 size-16 text-gold/20" aria-hidden />
            <dt className="flex items-center gap-1.5 text-[13px] font-medium text-ink-3"><Scale className="size-3.5 text-gold-ink" aria-hidden />Ride Balance</dt>
            <dd className="mt-2 text-[30px] font-semibold tracking-[-0.03em] text-ink tnum">{bal > 0 ? `+${bal}` : bal}</dd>
            <dd className="mt-1 text-[12px] text-ink-3">{bal >= 0 ? "giving more than you get" : "the circle's got you"}</dd>
          </Link>
        </dl>

        <div className="min-w-0 @5xl:[grid-area:week]"><WeekGlance s={s} me={me} /></div>
        <div className="min-w-0 @5xl:[grid-area:map]"><CarpoolMap s={s} familyId={family.id} /></div>
      </div>
    </>
  );
}
