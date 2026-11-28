"use client";
import { useMemo } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/shell/AppShell";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import Button from "@/components/ui/Button";
import { useHydrated, useKairos } from "@/lib/store";
import { activeRideFor, currentUser, nextRide, ridesForUser } from "@/lib/selectors";
import { fmtTime, todayISO } from "@/lib/dates";
import RideHero from "@/components/student/HomeRide";
import MockMap from "@/components/map/MockMap";
import { rideMap } from "@/components/parent/shared";
import { dayLabel, rideView } from "@/components/student/shared";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

export default function StudentHome() {
  const hydrated = useHydrated();
  const s = useKairos();
  const me = currentUser(s);
  const data = useMemo(() => {
    if (!me) return null;
    const ride = activeRideFor(s, me.id) ?? nextRide(s, me.id);
    const today = todayISO();
    const more = ridesForUser(s, me.id).filter((r) => r.id !== ride?.id && r.date >= today && r.status !== "completed" && r.status !== "dropped_off").slice(0, 5);
    return { ride: ride && rideView(s, ride, me.id), more };
  }, [s, me]);

  if (!hydrated || !me || !data) {
    return <div className="space-y-4" aria-busy="true"><div className="h-8 w-48 animate-pulse rounded-xl bg-ink/[0.06]" /><div className="h-72 animate-pulse rounded-[28px] bg-ink/[0.06]" /></div>;
  }

  return (
    <div className="mx-auto w-full max-w-[640px] @5xl:grid @5xl:max-w-none @5xl:grid-cols-[minmax(0,1fr)_420px] @5xl:items-start @5xl:gap-x-8">
      <PageHeader className="@5xl:col-span-2" title={`${greeting()}, ${me.firstName}`} subtitle="Here's how you're getting around." />
      <div className="min-w-0 space-y-5">
        {data.ride ? (
          <RideHero v={data.ride} meId={me.id} />
        ) : (
          <div className="card">
            <EmptyState title="No rides coming up" body="When your parent confirms a ride for one of your activities, it shows up here." action={<Button href="/student/schedule" variant="secondary">See your schedule</Button>} />
          </div>
        )}
        {data.ride && (
          <Link href="/student/live" className="card relative hidden overflow-hidden @5xl:block">
            <MockMap {...rideMap(s, data.ride.ride)} fitPadding={60} className="h-[340px]" />
            <span className="glass-strong absolute left-4 top-4 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-ink">Open live map →</span>
          </Link>
        )}
      </div>

      {data.more.length > 0 && (
        <section className="mt-8 @5xl:mt-0" aria-label="Upcoming rides">
          <h2 className="title-display mb-3 px-1 text-[26px] text-ink">Coming up</h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {data.more.map((r) => {
              const a = s.activities[r.activityId];
              const d = r.driverId ? s.users[r.driverId] : undefined;
              const [t, ap] = fmtTime(r.time).split(" ");
              return (
                <li key={r.id}>
                  <Link href="/student/schedule" className="flex items-center gap-3.5 p-4 transition-colors hover:bg-glacier/40 active:bg-ink/[0.03]">
                    <div className="grid w-[62px] shrink-0 place-items-center rounded-[14px] bg-glacier/70 py-2 ring-1 ring-inset ring-aegean/10">
                      <p className="text-[17px] font-semibold leading-none tracking-[-0.02em] text-ink tnum">{t}</p>
                      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-ink-3">{ap} · {dayLabel(r.date).split(",")[0].slice(0, 3)}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-ink">{r.direction === "dropoff" ? `To ${a.name}` : `Home from ${a.name}`}</p>
                      <p className="truncate text-[13px] text-ink-3">{d ? `with ${d.driverName ?? d.firstName}` : "Driver not set yet"}</p>
                      <StatusPill status={r.status} className="mt-1.5" />
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
