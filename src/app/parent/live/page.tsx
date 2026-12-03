"use client";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Car, ChevronUp, Maximize2, MessageCircle, Minimize2, Phone, Play, ShieldAlert, TriangleAlert } from "lucide-react";
import { useKairos } from "@/lib/store";
import { isLive, nextRide, nextStopOf, ridesForUser, rideEta, type S } from "@/lib/selectors";
import { fmtTime, todayISO } from "@/lib/dates";
import type { Ride, User } from "@/lib/types";
import { PageHeader } from "@/components/shell/AppShell";
import MockMap from "@/components/map/MockMap";
import ChatThread from "@/components/ride/ChatThread";
import DriverCard from "@/components/ride/DriverCard";
import EtaHero from "@/components/ride/EtaHero";
import RideTimeline from "@/components/ride/RideTimeline";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import NotificationCenter from "@/components/ui/NotificationCenter";
import Segmented from "@/components/ui/Segmented";
import Sheet from "@/components/ui/Sheet";
import StatusPill from "@/components/ui/StatusPill";
import { cx } from "@/components/ui/cx";
import { PageSkeleton, ParentRideCard, fmtDay, kidNames, rideMap, rideTitle, useFlash, useNow, useParent } from "@/components/parent/shared";
import { useWide } from "@/components/system/AppFrame";
import { isDemo } from "@/lib/demo";

const ease = [0.16, 1, 0.3, 1] as const;

function DrivingPanel({ s, ride, onCancel }: { s: S; ride: Ride; onCancel: () => void }) {
  const advance = useKairos((x) => x.advanceRide);
  const pickUp = useKairos((x) => x.markPickedUp);
  const dropOff = useKairos((x) => x.markDroppedOff);
  const eta = rideEta(ride);
  const stop = nextStopOf(ride);
  const kids = ride.passengerIds.map((i) => s.users[i]).filter(Boolean);
  const st = ride.status;
  const primary: { label: string; show: boolean } =
    st === "confirmed" ? { label: "Start ride", show: true }
    : st === "departed" || st === "in_transit" ? { label: `Drive to ${stop?.place.name ?? "next stop"}`, show: true }
    : st === "approaching" ? { label: `Arrive at ${stop?.place.name ?? "stop"}`, show: true }
    : st === "picked_up" ? { label: "Continue", show: true }
    : st === "dropped_off" ? { label: "Complete ride", show: true }
    : { label: "", show: false };
  return (
    <div className="grid gap-4 p-4">
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-aegean"><Car className="size-[18px]" aria-hidden />You&apos;re driving</p>
        <StatusPill status={st} />
      </div>
      {st !== "confirmed" && st !== "dropped_off" && (
        <p className="px-1 text-[15px] text-ink-2">
          Next: <span className="font-semibold text-ink">{eta.nextStop}</span>
          <span className="tnum"> · {eta.minutes < 1 ? "arriving now" : `${eta.minutes} min · ${eta.arrivalLabel}`}</span>
        </p>
      )}
      {primary.show && (
        <Button size="lg" className="h-16 w-full text-[18px]" icon={st === "confirmed" ? <Play className="size-5" aria-hidden /> : undefined} onClick={() => advance(ride.id)}>{primary.label}</Button>
      )}
      <ul className="divide-y divide-line rounded-[22px] border border-line bg-white/70">
        {kids.map((k) => {
          const picked = ride.pickedUpIds.includes(k.id), dropped = ride.droppedOffIds.includes(k.id);
          const ready = ride.readyIds?.includes(k.id);
          return (
            <li key={k.id} className="flex items-center gap-3 p-3">
              <Avatar user={k} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold text-ink">{k.firstName}</p>
                <p className="text-[13px] text-ink-3">{dropped ? "Dropped off" : picked ? "On board" : ready ? "Ready and waiting" : "Waiting"}</p>
              </div>
              {st !== "confirmed" && !dropped && (
                picked
                  ? <Button className="h-12" variant="secondary" onClick={() => dropOff(ride.id, k.id)}>Mark dropped off</Button>
                  : <Button className="h-12" onClick={() => pickUp(ride.id, k.id)}>Mark picked up</Button>
              )}
            </li>
          );
        })}
      </ul>
      {st === "confirmed" && <Button variant="danger" size="lg" icon={<TriangleAlert className="size-5" aria-hidden />} onClick={onCancel}>I can&apos;t drive</Button>}
      <p className="flex items-center justify-center gap-1.5 px-2 text-center text-[13px] text-ink-3"><ShieldAlert className="size-4 shrink-0" aria-hidden />Use only while safely stopped.</p>
    </div>
  );
}

function RiderPanel({ s, ride, driver, onMessage, onCall, now }: { s: S; ride: Ride; driver?: User; onMessage: () => void; onCall: () => void; now: number }) {
  const [open, setOpen] = useState(false);
  const eta = rideEta(ride);
  const vehicle = driver ? s.vehicles[s.families[driver.familyId]?.vehicleId ?? ""] : undefined;
  const ago = ride.live ? Math.max(0, Math.round((now - ride.live.updatedAt) / 1000)) : 0;
  const act = s.activities[ride.activityId];
  const label = ride.status === "arrived" ? `Arrived at ${eta.nextStop}` : ride.status === "dropped_off" ? "Dropped off" : `To ${eta.nextStop}`;
  return (
    <>
      <EtaHero bare minutes={eta.minutes} arrivalLabel={eta.arrivalLabel} label={label} progress={ride.live?.progress} className="pb-3" />
      <div className="px-4">
        {driver && vehicle && (
          <DriverCard
            compact driver={driver} vehicle={vehicle}
            actions={
              <>
                <button type="button" onClick={onMessage} aria-label={`Message ${driver.driverName ?? driver.firstName}`} className="grid size-12 place-items-center rounded-full bg-aegean text-white active:scale-95"><MessageCircle className="size-5" aria-hidden /></button>
                <button type="button" onClick={onCall} aria-label={`Call ${driver.driverName ?? driver.firstName}`} className="grid size-12 place-items-center rounded-full bg-glacier text-aegean active:scale-95"><Phone className="size-5" aria-hidden /></button>
              </>
            }
          />
        )}
      </div>
      <div className="px-4 pt-1">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-11 w-full items-center justify-between rounded-full px-2 text-[14px] font-medium text-ink-2 hover:bg-ink/[0.04]">
          Ride progress · {act.name}
          <ChevronUp className={cx("size-5 transition-transform duration-200", !open && "rotate-180")} aria-hidden />
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease }} className="overflow-hidden">
              <div className="px-2 pb-3 pt-2"><RideTimeline status={ride.status} /></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <p className="px-5 pb-4 pt-1 text-center text-[12px] text-ink-3">Location shared for this ride only · updated {ago < 60 ? `${ago}s` : `${Math.round(ago / 60)}m`} ago</p>
    </>
  );
}

export default function LivePage() {
  const { s, me, family, ready } = useParent();
  const now = useNow(1000);
  const { flash, node } = useFlash("static");
  const [pick, setPick] = useState<string | null>(null);
  const [msgOpen, setMsgOpen] = useState(false);
  const wide = useWide();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [mini, setMini] = useState(false);
  const send = useKairos((x) => x.sendMessage);
  const markRead = useKairos((x) => x.markThreadRead);
  const cancel = useKairos((x) => x.cancelRide);

  const cands = useMemo(() => {
    if (!me) return [];
    const t = todayISO();
    return ridesForUser(s, me.id).filter((r) => isLive(r) || (r.driverId === me.id && r.status === "confirmed" && r.date === t));
  }, [s, me]);
  const ride = cands.find((r) => r.id === pick) ?? cands.find((r) => r.id === s.activeRideId) ?? cands[0];
  const tid = ride ? `t_ride_${ride.id}` : "";
  const thread = ride ? s.threads[tid] : undefined;
  const msgs = useMemo(() => s.messages.filter((m) => m.threadId === tid), [s.messages, tid]);

  useEffect(() => {
    if (msgOpen && thread) markRead(tid);
  }, [msgOpen, thread, tid, msgs.length, markRead]);

  if (!ready || !me || !family) return <PageSkeleton rows={1} />;

  if (!ride) {
    if (isDemo()) return <PageSkeleton rows={1} />; // demo: Friday's pickup starts on the next frame
    const nxt = nextRide(s, me.id);
    return (
      <>
        <PageHeader title="Live" subtitle="Follow a ride as it happens" />
        <div className="card overflow-hidden">
          <EmptyState title="No ride in progress" body="When a driver sets off, you'll see the route, ETA, and who's driving right here." />
          {nxt && (
            <div className="border-t border-line p-4">
              <p className="mb-2.5 px-1 text-[13px] font-medium text-ink-3">Next up · {nxt.date === todayISO() ? "Today" : fmtDay(nxt.date)} · {fmtTime(nxt.time)}</p>
              <ParentRideCard ride={nxt} href="/parent/schedule" className="shadow-none" />
            </div>
          )}
        </div>
        <p className="mt-4 px-2 text-center text-[13px] text-ink-3">Presenting? Press Alt+Shift+D to open the demo panel and start a ride.</p>
      </>
    );
  }

  const act = s.activities[ride.activityId];
  const driver = ride.driverId ? s.users[ride.driverId] : undefined;
  const driving = ride.driverId === me.id;
  const kids = ride.passengerIds.map((i) => s.users[i]).filter(Boolean);
  const map = rideMap(s, ride);

  return (
    <div className="relative -mx-5 -mb-[var(--nav-clear)] -mt-[calc(var(--safe-top)+12px)] h-[var(--app-h)] overflow-hidden bg-map-land @3xl:-mx-8 @5xl:-mb-12 @5xl:-mt-10 @5xl:rounded-[28px] @5xl:shadow-lift">
      <MockMap
        {...map} interactive keep={isDemo()} follow={!!map.vehicle} pitch={60} fitPadding={wide ? 64 : 40} fitTop={wide ? 0 : 150} fitBottom={wide ? 0 : 360} fitLeft={wide ? 450 : 0}
        className="absolute inset-0 h-full w-full" controlsClassName="bottom-auto! top-[calc(var(--safe-top)+96px)]"
      />

      {/* top status */}
      <div className="absolute inset-x-3 top-[calc(var(--safe-top)+12px)] z-[var(--z-sticky)] @5xl:left-4 @5xl:right-auto @5xl:w-[420px]">
        <div className="glass-strong grid gap-2.5 rounded-[22px] p-3">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1 pl-1">
              <p className="truncate text-[17px] font-semibold text-ink">{kidNames(kids)} · {act.name}</p>
              <div className="mt-1 flex items-center gap-2"><StatusPill status={ride.status} /><span className="truncate text-[13px] text-ink-3">{rideTitle(ride, act.name)}</span></div>
            </div>
            <NotificationCenter className="@5xl:hidden" />
          </div>
          {cands.length > 1 && (
            <Segmented
              fullWidth ariaLabel="Active rides" value={ride.id} onChange={setPick}
              options={cands.map((r) => ({ value: r.id, label: kidNames(r.passengerIds.map((i) => s.users[i])) || "Ride" }))}
            />
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 top-[calc(var(--safe-top)+120px)] z-[var(--z-toast)]">{node}</div>

      {/* bottom panel — can be tucked away to see the map */}
      <div className="absolute inset-x-3 bottom-[calc(var(--nav-clear)+8px)] z-[var(--z-sticky)] @5xl:bottom-4 @5xl:left-4 @5xl:right-auto @5xl:w-[420px]">
        <AnimatePresence mode="popLayout" initial={false}>
          {mini ? (
            <motion.button
              key="mini" type="button" onClick={() => setMini(false)} aria-label="Show ride details"
              initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.96 }} transition={{ duration: 0.32, ease }}
              className="glass-strong flex w-full items-center gap-3 rounded-full py-2 pl-2 pr-4 text-left @5xl:w-auto"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[linear-gradient(160deg,#1d6aa3,#0b4f7c)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]">
                {driving ? <Car className="size-5" aria-hidden /> : <span className="text-[17px] font-bold leading-none tnum">{Math.max(0, rideEta(ride).minutes)}<span className="block text-[9px] font-semibold opacity-80">min</span></span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-ink">{driving ? "You're driving" : `To ${rideEta(ride).nextStop}`}</span>
                <span className="block truncate text-[13px] text-ink-3 tnum">{driving ? rideTitle(ride, act.name) : `Arrives ${rideEta(ride).arrivalLabel}`}</span>
              </span>
              <Maximize2 className="size-[18px] shrink-0 text-ink-2" aria-hidden />
            </motion.button>
          ) : (
            <motion.div
              key={ride.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.42, ease }}
              className="glass-strong relative max-h-[calc(var(--app-h)*0.42)] @5xl:max-h-[calc(var(--app-h)-220px)] overflow-y-auto overscroll-contain rounded-[28px]"
            >
              <button type="button" onClick={() => setMini(true)} aria-label="Minimize ride details" title="Minimize" className="absolute right-3 top-3 z-[2] grid size-9 place-items-center rounded-full bg-white/70 text-ink-2 shadow-[inset_0_1px_0_#fff,0_1px_3px_rgb(9_40_62/0.12)] transition-colors hover:bg-white hover:text-ink">
                <Minimize2 className="size-4" aria-hidden />
              </button>
              {driving ? (
                <DrivingPanel s={s} ride={ride} onCancel={() => setCancelOpen(true)} />
              ) : (
                <RiderPanel s={s} ride={ride} driver={driver} now={now} onMessage={() => setMsgOpen(true)} onCall={() => flash("Calling is simulated")} />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Sheet open={msgOpen} onClose={() => setMsgOpen(false)} title={driver ? `Message ${driver.driverName ?? driver.firstName}` : "Messages"}>
        {thread ? (
          <ChatThread embedded className="min-h-[320px]" messages={msgs} users={s.users} meId={me.id} onSend={(b) => send(tid, b)} quickReplies={["Thanks!", "Running a minute late", "We're ready"]} />
        ) : (
          <EmptyState title="Chat opens soon" body="The ride chat is created once the driver confirms." />
        )}
      </Sheet>

      <Sheet open={cancelOpen} onClose={() => setCancelOpen(false)} title="Can't drive this ride?">
        <p className="text-[15px] text-ink-2">We&apos;ll ask other approved drivers in the circle to cover {rideTitle(ride, act.name).toLowerCase()} and let {kidNames(kids)}&apos;s family know. Nothing is confirmed until someone accepts.</p>
        <div className="mt-5 grid gap-2">
          <Button variant="danger" size="lg" onClick={() => { cancel(ride.id); setCancelOpen(false); setPick(null); }}>Yes, I can&apos;t drive</Button>
          <Button variant="ghost" onClick={() => setCancelOpen(false)}>Keep driving</Button>
        </div>
      </Sheet>
    </div>
  );
}
