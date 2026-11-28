"use client";
import { useEffect, useState } from "react";
import MockMap from "@/components/map/MockMap";
import EtaHero from "@/components/ride/EtaHero";
import DriverCard from "@/components/ride/DriverCard";
import { fractionAt, ll, pointAt, routeThrough } from "@/lib/geo";
import type { RideStatus } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { CAR, DRIVER } from "./sample";

const START = ll(42.196, -87.925), PICK = ll(42.1925, -87.9305), SCHOOL = ll(42.1988, -87.9443); // Patel home → Alvarez home → Stevenson
export const ROUTE = routeThrough([START, PICK, SCHOOL]);
const PA = fractionAt(ROUTE, PICK);

export interface Frame { p: number; status: RideStatus; label: string; minutes: number; arrival: string }

/** One scripted ride, ~30s: approach → arrived → picked up → in transit → dropped off. */
export const FRAMES: Frame[] = (() => {
  const f: Frame[] = [];
  for (let k = 0; k < 9; k++) f.push({ p: (PA * k) / 9, status: k < 6 ? "departed" : "approaching", label: "Arriving at pickup", minutes: Math.max(1, Math.ceil((9 - k) * 0.7)), arrival: "5:34 PM" });
  for (let k = 0; k < 2; k++) f.push({ p: PA, status: "arrived", label: "Arrived at pickup", minutes: 0, arrival: "5:34 PM" });
  for (let k = 0; k < 2; k++) f.push({ p: PA, status: "picked_up", label: "Theo is aboard", minutes: 15, arrival: "5:49 PM" });
  for (let k = 1; k <= 16; k++) f.push({ p: PA + ((1 - PA) * k) / 17, status: "in_transit", label: "Heading to Stevenson High", minutes: Math.ceil((17 - k) * 0.9), arrival: "5:49 PM" });
  for (let k = 0; k < 4; k++) f.push({ p: 1, status: "dropped_off", label: "Dropped off at school", minutes: 0, arrival: "5:49 PM" });
  return f;
})();

/** First frame index for a status — used by stage pickers. */
export const frameOf = (s: RideStatus) => FRAMES.findIndex((x) => x.status === s);

/** Steps the scripted ride every 900ms while `active`. `loop` changes on wrap so the map can remount. */
export function useRide(active: boolean, start = 4) {
  const [s, setS] = useState({ i: start, loop: 0 });
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setS((c) => (c.i + 1 >= FRAMES.length ? { i: 0, loop: c.loop + 1 } : { ...c, i: c.i + 1 })), 900);
    return () => clearInterval(id);
  }, [active]);
  const jump = (i: number) => setS((c) => ({ ...c, i }));
  return { i: s.i, loop: s.loop, frame: FRAMES[s.i], jump };
}

export function RideMap({ frame, loop, className, children }: { frame: Frame; loop: number; className?: string; children?: React.ReactNode }) {
  const v = pointAt(ROUTE, frame.p);
  return (
    <MockMap
      key={loop}
      className={className}
      routes={[{ points: ROUTE, progress: frame.p }]}
      markers={[
        { id: "pick", point: PICK, kind: "pickup", label: "Theo" },
        { id: "drop", point: SCHOOL, kind: "dropoff", label: "Stevenson High" },
      ]}
      vehicle={{ point: v.point, heading: v.heading }}
      fit={ROUTE}
      fitPadding={44}
    >
      {children}
    </MockMap>
  );
}

/** The live mini product used inside phone frames: map, ETA, driver. */
export default function RideScreen({ frame, loop, mapClass, className }: { frame: Frame; loop: number; mapClass?: string; className?: string }) {
  return (
    <div className={className}>
      <RideMap frame={frame} loop={loop} className={cx("h-[260px]", mapClass)} />
      <div className="relative -mt-8 grid gap-2.5 px-2.5 pb-3">
        <EtaHero minutes={frame.minutes} arrivalLabel={frame.arrival} label={frame.label} status={frame.status} progress={frame.p} />
        <div className="card rounded-[22px] p-3">
          <DriverCard driver={DRIVER} vehicle={CAR} compact />
        </div>
      </div>
    </div>
  );
}
