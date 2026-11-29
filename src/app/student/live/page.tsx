"use client";
import { useMemo, useState } from "react";
import { CheckCircle2, LocateFixed, Maximize2, MessageCircle, Minimize2, ThumbsUp } from "lucide-react";
import MockMap from "@/components/map/MockMap";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import DriverCard from "@/components/ride/DriverCard";
import EtaHero from "@/components/ride/EtaHero";
import RideTimeline from "@/components/ride/RideTimeline";
import { PageHeader } from "@/components/shell/AppShell";
import { useHydrated, useKairos } from "@/lib/store";
import { activeRideFor, currentUser, nextRide, rideEta, rideVehiclePoint } from "@/lib/selectors";
import { fmtTime } from "@/lib/dates";
import { phaseOf } from "@/components/student/HomeRide";
import { dayLabel, RideChatSheet, rideView } from "@/components/student/shared";

export default function StudentLive() {
  const hydrated = useHydrated();
  const s = useKairos();
  const me = currentUser(s);
  const [chat, setChat] = useState(false);
  const [follow, setFollow] = useState(true);
  const [mini, setMini] = useState(false);

  const v = useMemo(() => {
    if (!me) return null;
    const r = activeRideFor(s, me.id);
    return r && r.live ? rideView(s, r, me.id) : null;
  }, [s, me]);
  const upcoming = useMemo(() => {
    if (!me || v) return null;
    const r = activeRideFor(s, me.id) ?? nextRide(s, me.id);
    return r ? rideView(s, r, me.id) : null;
  }, [s, me, v]);

  if (!hydrated || !me) {
    return <div className="-mx-5 h-[calc(var(--app-h)-var(--nav-clear))] animate-pulse bg-ink/[0.06]" aria-busy="true" />;
  }

  if (!v) {
    return (
      <div className="mx-auto w-full max-w-[640px]">
        <PageHeader title="Live" subtitle="Follow your ride in real time." />
        <div className="card">
          <EmptyState
            title={upcoming ? "Your ride hasn't started yet" : "No ride to follow"}
            body={upcoming
              ? `${dayLabel(upcoming.ride.date)} at ${fmtTime(upcoming.ride.time)}${upcoming.driver ? `, ${upcoming.driver.driverName ?? upcoming.driver.firstName} will meet you at ${upcoming.pickupName}` : ""}. You'll see them on the map once they set off.`
              : "When a driver is on the way, you'll see them here."}
            action={<Button href="/student" variant="secondary">Back to home</Button>}
          />
        </div>
      </div>
    );
  }

  const { ride, driver, vehicle } = v;
  const live = ride.live!;
  const phase = phaseOf(v, me.id);
  const e = rideEta(ride);
  const vp = rideVehiclePoint(ride);
  const pickup = live.stops.find((x) => x.kind === "pickup" && x.studentIds.includes(me.id));
  const drop = live.stops.find((x) => x.kind === "dropoff" && x.studentIds.includes(me.id));
  const markers = [
    ...(pickup ? [{ id: "pickup", point: pickup.place.point, kind: "pickup" as const, label: pickup.place.name }] : []),
    ...(drop ? [{ id: "dropoff", point: drop.place.point, kind: "dropoff" as const, label: drop.place.name }] : []),
  ];
  const label = phase === "coming" ? `Arriving at ${v.pickupName}` : phase === "arrived" ? `Your ride is here: head to ${v.pickupName}` : `On the way to ${v.destName}`;

  return (
    <div className="relative -mx-5 -mt-[calc(var(--safe-top)+12px)] h-[calc(var(--app-h)-var(--nav-clear))] overflow-hidden @3xl:-mx-8 @5xl:-mt-10 @5xl:h-[calc(var(--app-h)-3rem)] @5xl:rounded-[28px]">
      <MockMap
        className="absolute inset-0"
        interactive follow={follow} fitTop={110} fitBottom={330}
        routes={[{ points: live.route, progress: live.progress, tone: "aegean" }]}
        markers={markers}
        vehicle={vp ? { point: vp.point, heading: vp.heading, label: driver?.driverName ?? driver?.firstName } : undefined}
        fit={live.route}
        controlsClassName="top-[calc(var(--safe-top)+72px)] bottom-auto"
      >
        <div className="glass-strong absolute inset-x-3 top-[calc(var(--safe-top)+12px)] @5xl:right-auto @5xl:w-[420px] flex items-center gap-2 rounded-full p-1.5 pl-3">
          <StatusPill status={ride.status} />
          <p className="min-w-0 flex-1 truncate text-[12px] text-ink-2">Simulated location · ride-only</p>
          <button
            type="button" aria-pressed={follow} onClick={() => setFollow((f) => !f)}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors ${follow ? "bg-aegean text-white" : "bg-ink/[0.06] text-ink"}`}
          >
            <LocateFixed className="size-4" aria-hidden />Follow
          </button>
        </div>

        {mini ? (
          <button type="button" onClick={() => setMini(false)} aria-label="Show ride details" className="glass-strong absolute bottom-3 left-3 right-3 flex items-center gap-3 rounded-full py-2 pl-2 pr-4 text-left @5xl:right-auto">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[linear-gradient(160deg,#1d6aa3,#0b4f7c)] text-white"><span className="text-[17px] font-bold leading-none tnum">{Math.max(0, e.minutes)}<span className="block text-[9px] font-semibold opacity-80">min</span></span></span>
            <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold text-ink">{label}</span><span className="block truncate text-[13px] text-ink-3 tnum">Arrives {e.arrivalLabel}</span></span>
            <Maximize2 className="size-[18px] shrink-0 text-ink-2" aria-hidden />
          </button>
        ) : (
        <div className="glass-strong absolute inset-x-3 bottom-3 space-y-3 rounded-[28px] p-4 @5xl:right-auto @5xl:w-[420px]">
          <button type="button" onClick={() => setMini(true)} aria-label="Minimize ride details" title="Minimize" className="absolute right-3 top-3 z-[2] grid size-9 place-items-center rounded-full bg-white/70 text-ink-2 shadow-[inset_0_1px_0_#fff,0_1px_3px_rgb(9_40_62/0.12)] hover:bg-white hover:text-ink"><Minimize2 className="size-4" aria-hidden /></button>
          {phase === "done" ? (
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ok-100 text-ok"><CheckCircle2 className="size-6" aria-hidden /></span>
              <div>
                <p className="text-[20px] font-semibold text-ink">You&apos;re there</p>
                <p className="text-[15px] text-ink-2">Dropped off at {v.destName}.</p>
              </div>
            </div>
          ) : (
            <EtaHero className="!rounded-none !border-0 !bg-transparent !p-0 !shadow-none" minutes={e.minutes} arrivalLabel={e.arrivalLabel} label={label} progress={live.progress} />
          )}
          {driver && vehicle && <DriverCard compact driver={driver} vehicle={vehicle} />}
          <div className="flex gap-2.5">
            {(phase === "coming" || phase === "arrived") && (
              <Button className="flex-1" disabled={v.ready} onClick={() => s.markReady(ride.id)} icon={<ThumbsUp className="size-[18px]" />}>
                {v.ready ? "Ready" : "I'm ready"}
              </Button>
            )}
            {v.hasThread && (
              <Button variant="secondary" className="flex-1" onClick={() => setChat(true)} icon={<MessageCircle className="size-[18px]" />}>Message</Button>
            )}
          </div>
          <RideTimeline status={ride.status} orientation="horizontal" />
        </div>
        )}
      </MockMap>
      <RideChatSheet threadId={v.threadId} title={v.activity.name} open={chat} onClose={() => setChat(false)} />
    </div>
  );
}
