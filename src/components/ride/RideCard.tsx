"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { Car, MapPin, Users } from "lucide-react";
import type { Activity, Ride, RideStatus, User } from "@/lib/types";
import Avatar, { AvatarStack } from "../ui/Avatar";
import StatusPill from "../ui/StatusPill";
import { cx } from "../ui/cx";

function fmtTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return { t: `${h % 12 || 12}:${String(m).padStart(2, "0")}`, ap: h >= 12 ? "PM" : "AM" };
}

const STAGE: Partial<Record<RideStatus, number>> = { departed: 0.12, approaching: 0.28, arrived: 0.38, picked_up: 0.45, dropped_off: 1, completed: 1 };
const progressOf = (r: Ride) => (r.status === "in_transit" ? Math.max(0.45, r.live?.progress ?? 0.6) : STAGE[r.status] ?? 0);
const LIVE: RideStatus[] = ["departed", "approaching", "arrived", "picked_up", "in_transit"];

/** Flighty-style origin → destination line with the car sitting at the ride's progress. */
export function RouteLine({ progress, live, className }: { progress: number; live?: boolean; className?: string }) {
  const pct = `${Math.round(progress * 100)}%`;
  return (
    <div className={cx("relative h-7", className)} aria-hidden>
      <span className="absolute inset-x-1 top-1/2 h-0 -translate-y-1/2 border-t-[1.5px] border-dashed border-aegean/25" />
      <motion.span
        className="absolute left-1 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-[linear-gradient(90deg,#7fb2d6,#0b4f7c)]"
        initial={false} animate={{ width: `calc(${pct} - 4px)` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      />
      <span className="absolute left-0 top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-aegean bg-white" />
      <span className="absolute right-0 top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-aegean ring-4 ring-aegean/10" />
      <motion.span
        className="absolute top-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-aegean shadow-[0_2px_8px_-2px_rgb(11_79_124/0.45),0_0_0_0.5px_rgb(11_79_124/0.2)]"
        initial={false} animate={{ left: `clamp(14px, ${pct}, calc(100% - 14px))` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        {live && <span className="kx-ping absolute inset-0 rounded-full bg-live/30" />}
        <Car className="relative size-3.5" strokeWidth={2.2} />
      </motion.span>
    </div>
  );
}

export interface RideCardProps {
  ride: Ride;
  activity: Activity;
  driver?: User;
  passengers: User[];
  isMeDriving?: boolean;
  expanded?: boolean;
  onClick?: () => void;
  href?: string;
  className?: string;
}

export default function RideCard({ ride, activity, driver, passengers, isMeDriving, expanded, onClick, href, className }: RideCardProps) {
  const { t, ap } = fmtTime(ride.time);
  const drop = ride.direction === "dropoff";
  const from = drop ? "Home" : activity.place.name;
  const to = drop ? activity.place.name : "Home";
  const driverName = driver ? (driver.driverName ?? driver.firstName) : undefined;
  const live = LIVE.includes(ride.status);
  const cls = cx("card group block w-full overflow-hidden text-left active:scale-[0.99]", className);

  const body = (
    <>
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <span
          className="inline-flex min-w-0 items-center gap-2 rounded-full py-1 pl-2 pr-3 text-[13px] font-semibold"
          style={{ background: `hsl(${activity.hue} 70% 52% / 0.1)`, color: `hsl(${activity.hue} 60% 30%)` }}
        >
          <span className="size-2 shrink-0 rounded-full" style={{ background: `hsl(${activity.hue} 70% 50%)` }} />
          <span className="truncate">{activity.name} · {drop ? "Drop-off" : "Pickup"}</span>
        </span>
        <StatusPill status={ride.status} />
      </div>

      <div className="grid grid-cols-[auto_minmax(48px,1fr)_auto] items-center gap-3 px-4 pb-4 pt-3">
        <div>
          <p className="leading-none text-ink tnum">
            <span className="text-[30px] font-semibold tracking-[-0.03em]">{t}</span>
            <span className="ml-1 text-[13px] font-semibold text-ink-3">{ap}</span>
          </p>
          <p className="mt-1.5 max-w-[110px] truncate text-[12px] font-medium text-ink-3">{from}</p>
        </div>
        <RouteLine progress={progressOf(ride)} live={live} />
        <div className="text-right">
          <MapPin className="ml-auto size-[18px] text-aegean" aria-hidden />
          <p className="mt-1.5 max-w-[110px] truncate text-[12px] font-medium text-ink-3">{to}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line bg-[linear-gradient(180deg,rgb(234_244_255/0.35),transparent)] px-4 py-3">
        <p className="flex min-w-0 items-center gap-2 text-[14px] text-ink-2">
          {isMeDriving ? (
            <><span className="grid size-6 place-items-center rounded-full bg-aegean text-white"><Car className="size-3.5" aria-hidden /></span><span className="font-semibold text-aegean">You&apos;re driving</span></>
          ) : driver ? (
            <><Avatar user={driver} size="xs" /><span className="truncate font-medium text-ink">{driverName}</span></>
          ) : (
            <span className="text-ink-3">No driver yet</span>
          )}
        </p>
        {passengers.length > 0 && <AvatarStack users={passengers} size="sm" />}
      </div>

      {expanded && (
        <dl className="grid gap-2.5 border-t border-line px-4 py-4 text-[14px]">
          <div className="flex items-center gap-2.5 text-ink-2">
            <MapPin className="size-4 shrink-0 text-ink-3" aria-hidden />
            <dt className="sr-only">Place</dt><dd>{activity.place.name}</dd>
          </div>
          <div className="flex items-center gap-2.5 text-ink-2">
            <Users className="size-4 shrink-0 text-ink-3" aria-hidden />
            <dt className="sr-only">Riders</dt>
            <dd>{passengers.length ? passengers.map((p) => p.firstName).join(", ") : "No riders yet"}</dd>
          </div>
        </dl>
      )}
    </>
  );

  if (href) return <Link href={href} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}
