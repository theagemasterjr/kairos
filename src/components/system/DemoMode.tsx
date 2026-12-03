"use client";
/* Hidden recording mode (see lib/demo). Typing "demo" anywhere outside a text field starts it; inside it,
   "resetdemo" restarts, "ride" replays Friday's live pickup, "exitdemo" leaves. Opening Live plays the ride
   (~14 s, accelerated). Nothing here renders outside demo mode. */
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ShieldCheck } from "lucide-react";
import { useKairos } from "@/lib/store";
import { nextStopOf, type S } from "@/lib/selectors";
import { pathLength, UNITS_PER_MIN } from "@/lib/geo";
import { fmtClock } from "@/lib/dates";
import type { Notification } from "@/lib/types";
import { DEMO_IDS, adoptSignup, advanceToFriday, exitDemo, isDemo, jumpToFriday, nudgeClock, rideIds, startDemo, withCircleRides } from "@/lib/demo";
import Button from "@/components/ui/Button";
import Sheet from "@/components/ui/Sheet";
import MockMap from "@/components/map/MockMap";

// whole route ≈ 12 s of driving; with stops the ride runs ~14 s. Progress is saved every 400 ms; the map animates
// the car smoothly between saves, so fewer saves means less work for the page while it moves.
const TICK = 400, DRIVE_MS = 12000;
const ease = [0.16, 1, 0.3, 1] as const;
const get = useKairos.getState;

/** false until the first route effect of this page load — a browser refresh resets it */
let pageLoaded = false;

function restart() { startDemo(isDemo() ? (st) => useKairos.setState(st) : undefined); }

/** Friday's SBT pickup, already under way: Mrs. Patel heading to Stevenson. `replay` starts it over. */
function playRide(replay = false) {
  const { pick } = rideIds(), r = get().rides[pick];
  const finished = r?.status === "dropped_off" || r?.status === "completed";
  const started = r?.live || finished;
  // still under way: just show it. Already finished: play it again
  if (started && !replay && !finished) { if (get().activeRideId !== pick) get().setActiveRide(pick); return; }
  if (started) get().resetRide(pick);
  useKairos.setState(advanceToFriday(get()));
  jumpToFriday();
  get().setActiveRide(pick);
  get().advanceRide(pick); // departed
  get().setRideProgress(pick, 0.1);
}

/** Keep the recording uncluttered: only the moments that tell the story raise a toast. */
function quiet(s: S, n: Notification) {
  const { pick } = rideIds();
  if (n.kind === "assignment") return true;
  if (s.activeRideId !== pick) return false;
  if (n.kind === "departed" || n.kind === "dropped_off") return true;
  if (n.kind === "approaching" || n.kind === "arrived") { const st = s.rides[pick] && nextStopOf(s.rides[pick]); return st?.kind !== "pickup"; }
  return false;
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="size-20 text-ok" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <motion.circle cx="12" cy="12" r="10" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease }} />
      <motion.path d="M7.5 12.5l3 3 6-6.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.35, ease }} />
    </svg>
  );
}

type Done = { kid: string; driver: string; at: string; place: string };

function ArrivedSheet({ done, onClose }: { done: Done | null; onClose: () => void }) {
  const [last, setLast] = useState(done);
  if (done && done !== last) setLast(done);
  const d = done ?? last;
  return (
    <Sheet open={!!done} onClose={onClose} title="Arrived safely">
      {d && (
        <div className="flex flex-col items-center pb-2 pt-2 text-center">
          <Check />
          <p className="mt-4 font-display text-[34px] leading-tight text-ink">{d.kid} is home safe</p>
          <p className="mt-2 text-[16px] text-ink-2">{d.driver} dropped {d.kid} off at {d.place} at <span className="tnum">{d.at}</span>.</p>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-ok-100 px-3.5 py-1.5 text-[14px] font-medium text-ok">
            <ShieldCheck className="size-4" aria-hidden />Location sharing has ended
          </p>
          <Button size="lg" className="mt-7 w-full" onClick={onClose}>Done</Button>
        </div>
      )}
    </Sheet>
  );
}

export default function DemoMode() {
  const pathname = usePathname();
  const [on, setOn] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  // typed shortcuts — ignored while typing in a field
  useEffect(() => {
    let buf = "", at = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
      const el = e.target as HTMLElement | null;
      if (el?.isContentEditable || el?.closest?.("input, textarea, select")) return;
      const t = performance.now();
      buf = ((t - at > 2500 ? "" : buf) + e.key.toLowerCase()).slice(-12);
      at = t;
      const hit = (w: string) => { if (!buf.endsWith(w)) return false; buf = ""; return true; };
      if (hit("exitdemo")) { if (isDemo()) exitDemo(); }
      else if (hit("demo")) restart(); // also "resetdemo"
      else if (isDemo() && hit("ride")) { setDone(null); playRide(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // opening Live plays Friday's pickup; reloading the Live page starts the ride over
  useEffect(() => {
    const reload = !pageLoaded;
    pageLoaded = true;
    if (isDemo() && pathname === "/parent/live" && get().currentUserId) playRide(reload);
  }, [pathname]);

  useEffect(() => {
    if (!isDemo()) return;
    setOn(true); // eslint-disable-line react-hooks/set-state-in-effect -- sessionStorage only exists client-side
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)); };
    const { family, kid } = DEMO_IDS;

    const unsub = useKairos.subscribe((s, p) => {
      const { pick } = rideIds();
      // onboarding finished → continue as the prepared family
      if (s.currentUserId && s.currentUserId !== p.currentUserId && !p.users[s.currentUserId] && s.users[s.currentUserId]?.role === "parent") {
        useKairos.setState(adoptSignup(s, s.currentUserId));
        return;
      }
      // a join request from Circles → approved a moment later
      for (const m of s.memberships) {
        if (m.familyId !== family || m.status !== "pending" || p.memberships.some((x) => x.id === m.id)) continue;
        later(() => { get().voteMembership(m.id, true); useKairos.setState(withCircleRides(get())); }, 2400);
      }
      if (s.toasts !== p.toasts) for (const id of s.toasts) {
        if (p.toasts.includes(id)) continue;
        const n = s.notifications.find((x) => x.id === id);
        if (n && quiet(s, n)) get().dismissToast(id);
      }
      // Ava is home → safe-arrival confirmation
      const r = s.rides[pick];
      if (r?.status === "dropped_off" && p.rides[pick]?.status !== "dropped_off") {
        later(() => {
          const st = get(), ride = st.rides[pick];
          if (ride?.status !== "dropped_off" || !ride.driverId) return;
          const drv = st.users[ride.driverId];
          for (const t of st.toasts) st.dismissToast(t);
          setDone({ kid: st.users[kid].firstName, driver: drv.driverName ?? drv.firstName, at: fmtClock(Date.now()), place: "home" });
        }, 900);
      }
    });

    // ride playback: smooth progress, a dwell at each stop, demo clock advancing with the car
    let pauseUntil = 0, waiting = false;
    const tick = window.setInterval(() => {
      const s = get(), { pick } = rideIds(), r = s.rides[pick];
      if (s.activeRideId !== pick || !r?.live || r.status === "dropped_off" || r.status === "completed") { waiting = false; return; }
      const t = performance.now();
      if (t < pauseUntil) return;
      if (window.location.pathname === "/parent/live" && !document.querySelector("[data-map-ready]")) return; // car waits for the map
      if (r.status === "arrived") {
        const pickup = nextStopOf(r)?.kind === "pickup";
        if (!waiting) { waiting = true; pauseUntil = t + (pickup ? 2200 : 600); return; }
        waiting = false;
        if (pickup) nudgeClock(150_000); // students walk out
        s.advanceRide(pick);
        return;
      }
      const step = TICK / DRIVE_MS;
      nudgeClock(((step * pathLength(r.live.route)) / UNITS_PER_MIN) * 60_000);
      s.setRideProgress(pick, r.live.progress + step);
    }, TICK);

    return () => { unsub(); window.clearInterval(tick); timers.forEach((x) => window.clearTimeout(x)); };
  }, []);

  if (!on) return null;
  return (
    <>
      <ArrivedSheet done={done} onClose={() => setDone(null)} />
      {pathname !== "/parent/live" && <MapWarmup />}
    </>
  );
}

/** Opening Live for the first time used to stall while the map engine, style and street tiles downloaded.
    In demo mode an invisible map over the same area stays loaded on every other page; Live adopts that map
    (MockMap `keep`) and hands it back when you leave. */
function MapWarmup() {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [fit] = useState(() => {
    const s = get(), c = s.circles[DEMO_IDS.sbt];
    if (!c) return [];
    const homes = c.memberFamilyIds.map((f) => s.families[f]?.home.point).filter((p) => !!p);
    const act = s.activities[c.activityId]?.place.point;
    return act ? [...homes, act] : homes;
  });
  useEffect(() => {
    router.prefetch("/parent/live");
    fetch("/parent/live").catch(() => {}); // dev server: compile the page now, not on first click
    const a = window.setTimeout(() => setShow(true), 600);
    return () => window.clearTimeout(a);
  }, [router]);
  if (!show) return null;
  // roughly the Live map's size (window minus the desktop sidebar), so handing it over needs little or no resize
  const w = window.innerWidth >= 1024 ? window.innerWidth - 288 : window.innerWidth;
  return (
    <div aria-hidden inert style={{ width: w, height: window.innerHeight }} className="pointer-events-none absolute -left-[10000px] top-0 opacity-0">
      <MockMap fit={fit} pitch={60} interactive keep className="h-full" />
    </div>
  );
}
