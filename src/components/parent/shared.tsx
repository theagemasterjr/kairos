"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { useHydrated, useKairos } from "@/lib/store";
import { childrenOf, currentFamily, currentUser, isLive, rideVehiclePoint, type S } from "@/lib/selectors";
import type { Ride, User } from "@/lib/types";
import RideCard from "../ride/RideCard";
import type { MapMarker, MapRoute, MapVehicle } from "../map/MockMap";
import { cx } from "../ui/cx";

/** Everything a parent page needs, resolved once. `ready` is false until the store has hydrated. */
export function useParent() {
  const s = useKairos();
  const hydrated = useHydrated();
  const me = currentUser(s);
  const family = currentFamily(s);
  const kids = useMemo(() => (family ? childrenOf(s, family.id) : []), [s, family]);
  return { s, me, family, kids, ready: hydrated && !!me && !!family };
}

/** Ticks `now` every `ms` so "updated Xs ago" labels stay honest. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="animate-pulse">
      <div className="mb-6 h-8 w-48 rounded-lg bg-ink/[0.07]" />
      <div className="grid gap-3">
        <div className="h-44 rounded-[28px] bg-ink/[0.06]" />
        {Array.from({ length: rows }, (_, i) => <div key={i} className="h-24 rounded-[22px] bg-ink/[0.05]" />)}
      </div>
    </div>
  );
}

export function Section({ title, hint, action, children, className }: { title: string; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("min-w-0", className)}>
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="title-display text-[26px] text-ink">{title}</h2>
          {hint && <p className="mt-0.5 text-[14px] text-ink-3">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Small transient confirmation pill (copy-link, simulated call). Render `node` once near the top of the page (sticky rail); pass className="static" inside an absolutely placed wrapper. */
export function useFlash(className?: string) {
  const [msg, setMsg] = useState<{ id: number; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flash = useCallback((text: string) => {
    clearTimeout(timer.current);
    setMsg({ id: Date.now(), text });
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const node = (
    <div className={cx("sticky top-[calc(var(--safe-top)+8px)] z-[var(--z-toast)] h-0", className)} aria-live="polite" role="status"><div className="pointer-events-none absolute inset-x-0 flex justify-center px-4">
      <AnimatePresence>
        {msg && (
          <motion.p
            key={msg.id}
            initial={{ opacity: 0, y: -10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.16 } }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="glass-strong inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-ink"
          >
            <Check className="size-4 text-ok" aria-hidden />
            {msg.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div></div>
  );
  return { flash, node };
}

/** RideCard wired to the store's lookups. */
export function ParentRideCard({ ride, href, className }: { ride: Ride; href?: string; className?: string }) {
  const s = useKairos();
  const activity = s.activities[ride.activityId];
  if (!activity) return null;
  return (
    <RideCard
      ride={ride} activity={activity} className={className}
      driver={ride.driverId ? s.users[ride.driverId] : undefined}
      passengers={ride.passengerIds.map((i) => s.users[i]).filter(Boolean)}
      isMeDriving={ride.driverId === s.currentUserId}
      href={href}
    />
  );
}

export const rideHref = (r: Ride) => (isLive(r) ? "/parent/live" : "/parent/schedule");

export const rideTitle = (r: Ride, activityName: string) => (r.direction === "dropoff" ? `Drop-off to ${activityName}` : `Pickup from ${activityName}`);

/** Map props for a ride: its route, stops, and vehicle (or just the destination before departure). */
export function rideMap(s: S, r: Ride): { routes: MapRoute[]; markers: MapMarker[]; vehicle?: MapVehicle; fit: { x: number; y: number }[] } {
  const live = r.live;
  if (!live) {
    const place = s.activities[r.activityId]?.place;
    return { routes: [], markers: place ? [{ id: "act", point: place.point, kind: "activity", label: place.name }] : [], fit: place ? [place.point] : [] };
  }
  const v = rideVehiclePoint(r);
  return {
    routes: [{ points: live.route, progress: live.progress, tone: "aegean" }],
    markers: live.stops.map((st, i) => ({ id: `stop${i}`, point: st.place.point, kind: st.kind, label: st.place.name })),
    vehicle: v ? { point: v.point, heading: v.heading } : undefined,
    fit: live.route,
  };
}

export const kidNames = (users: (User | undefined)[]) => {
  const n = users.filter(Boolean).map((u) => u!.firstName);
  return n.length > 3 ? `${n.slice(0, 2).join(", ")} +${n.length - 2}` : new Intl.ListFormat("en", { type: "conjunction" }).format(n);
};

export const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts);
};
