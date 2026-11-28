"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useKairos } from "@/lib/store";
import { addDays, todayISO } from "@/lib/dates";
import { statusLabel } from "@/lib/selectors";
import type { RideStatus } from "@/lib/types";

/** Hidden dev panel (Alt+Shift+D). Also owns the simulation ticker, so it is mounted app-wide and always ticking. */
const TICK_MS = 250;
const STEP = TICK_MS / 45000; // a full ride takes ~45 s of driving
const PAUSE_MS = 2000; // dwell at each stop

const btn = "rounded-lg bg-aegean px-2 py-1 text-[11px] font-medium text-white transition-colors hover:bg-aegean-700 disabled:opacity-40";
const btnGhost = "rounded-lg border border-line-2 bg-surface px-2 py-1 text-[11px] font-medium text-ink transition-colors hover:bg-glacier disabled:opacity-40";

export default function DemoPanel() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const pauseUntil = useRef(0);
  const waiting = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === "KeyD") { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // simulation ticker
  useEffect(() => {
    const id = setInterval(() => {
      const s = useKairos.getState();
      if (!s.simPlaying) { waiting.current = false; return; }
      const r = s.activeRideId ? s.rides[s.activeRideId] : undefined;
      if (!r || r.status === "completed" || r.status === "needs_driver" || r.status === "uncovered") { s.setSimPlaying(false); return; }
      if (r.status === "confirmed" || r.status === "scheduled") { s.advanceRide(r.id); return; }
      if (!r.live || Date.now() < pauseUntil.current) return;
      if (r.status === "arrived" || r.status === "dropped_off") {
        if (!waiting.current) { waiting.current = true; pauseUntil.current = Date.now() + PAUSE_MS; return; }
        waiting.current = false;
        s.advanceRide(r.id); // pick everyone up / drop everyone off at this stop, or complete
        if (r.status === "dropped_off") s.setSimPlaying(false);
        return;
      }
      s.setRideProgress(r.id, r.live.progress + STEP);
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  const rides = useKairos((s) => s.rides);
  const activeRideId = useKairos((s) => s.activeRideId);
  const simPlaying = useKairos((s) => s.simPlaying);
  const users = useKairos((s) => s.users);
  const act = useKairos((s) => s.activities);
  const me = useKairos((s) => (s.currentUserId ? s.users[s.currentUserId] : undefined));
  if (!open) return null;

  const st = useKairos.getState();
  const ride = activeRideId ? rides[activeRideId] : undefined;
  const today = todayISO(), soon = addDays(today, 2);
  const options = Object.values(rides)
    .filter((r) => r.id === activeRideId || (r.driverId && r.status !== "completed" && r.date >= today && r.date <= soon))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const advanceTo = (target: RideStatus) => {
    if (!ride) return;
    for (let i = 0; i < 14; i++) {
      const cur = useKairos.getState().rides[ride.id];
      if (!cur || cur.status === target || cur.status === "completed") break;
      useKairos.getState().advanceRide(ride.id);
    }
  };
  const switchPortal = () => {
    st.switchPortal();
    router.push(useKairos.getState().currentUserId === st.demoStudentId ? "/student" : "/parent");
  };
  const canCancel = ride && (ride.status === "confirmed" || ride.status === "scheduled") && !!ride.driverId;

  return (
    <div className="glass-strong fixed bottom-4 left-4 w-72 space-y-2.5 rounded-2xl p-3 text-ink" style={{ zIndex: "var(--z-dev)" }} role="region" aria-label="Demo controls">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gold-ink">Simulated data</span>
        <button className="text-[11px] text-ink-3 hover:text-ink" onClick={() => setOpen(false)}>Close</button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs text-ink-2">Viewing as {me ? `${me.firstName} (${me.role})` : "signed out"}</span>
        <button className={btn} onClick={switchPortal}>{me?.role === "student" ? "To parent" : "To student"}</button>
      </div>

      <select
        className="w-full rounded-lg border border-line-2 bg-surface px-2 py-1 text-xs"
        value={activeRideId ?? ""}
        onChange={(e) => { st.setSimPlaying(false); st.setActiveRide(e.target.value || null); }}
        aria-label="Active ride"
      >
        <option value="">No active ride</option>
        {options.map((r) => (
          <option key={r.id} value={r.id}>
            {r.date.slice(5)} {r.time} {act[r.activityId]?.name} {r.direction} · {r.driverId ? users[r.driverId]?.driverName ?? users[r.driverId]?.firstName : "no driver"}
          </option>
        ))}
      </select>
      {ride && <p className="text-xs text-ink-2">{statusLabel(ride.status)}{ride.live ? ` · ${Math.round(ride.live.progress * 100)}%` : ""}</p>}

      <div className="grid grid-cols-3 gap-1.5">
        <button className={btn} disabled={!ride || (ride.status !== "confirmed" && ride.status !== "scheduled")} onClick={() => advanceTo("departed")}>Depart</button>
        <button className={btn} disabled={!ride?.live} onClick={() => advanceTo("approaching")}>Approaching</button>
        <button className={btn} disabled={!ride?.live} onClick={() => advanceTo("arrived")}>Arrive</button>
        <button className={btn} disabled={!ride?.live} onClick={() => advanceTo("picked_up")}>Pick up</button>
        <button className={btn} disabled={!ride?.live} onClick={() => advanceTo("dropped_off")}>Drop off</button>
        <button className={btn} disabled={!ride?.live} onClick={() => advanceTo("completed")}>Complete</button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button className={btnGhost} disabled={!ride?.live} onClick={() => ride && st.setRideProgress(ride.id, (ride.live?.progress ?? 0) + 0.1)}>Advance route +10%</button>
        <button className={btnGhost} disabled={!ride} onClick={() => st.setSimPlaying(!simPlaying)}>{simPlaying ? "Pause ride" : "Play full ride"}</button>
        <button className={btnGhost} disabled={!ride} onClick={() => { if (ride) { st.setSimPlaying(false); st.resetRide(ride.id); } }}>Reset ride</button>
        <button className={btnGhost} disabled={!canCancel} onClick={() => ride && st.cancelRide(ride.id)}>Driver cancels</button>
      </div>

      <button
        className="w-full rounded-lg border border-danger/30 bg-danger-100 px-2 py-1 text-[11px] font-medium text-danger"
        onClick={() => { st.setSimPlaying(false); st.resetDemo(); router.push("/parent"); }}
      >
        Reset all demo data
      </button>
    </div>
  );
}
