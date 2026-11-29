"use client";
import type { ReactNode } from "react";
import Image from "next/image";
import EtaHero from "@/components/ride/EtaHero";
import DriverCard from "@/components/ride/DriverCard";
import { fractionAt, ll, routeThrough } from "@/lib/geo";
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

/** The frame the phone previews show (in transit, matches /landing/ride-phone.png). */
export const PHONE_FRAME = FRAMES[18];

/** A pre-rendered still of the 3D map (captured from MockMap; maps on the landing page never change, so no live WebGL). */
export function MapShot({ src, alt, className, sizes = "(min-width: 1024px) 50vw, 100vw", priority, children }: { src: string; alt: string; className?: string; sizes?: string; priority?: boolean; children?: ReactNode }) {
  return (
    <div className={cx("relative isolate overflow-hidden bg-map-land", className)}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(140%_120%_at_50%_40%,transparent_62%,rgb(9_40_62/0.12))]" />
      {children}
      <span className="pointer-events-none absolute bottom-1 right-2 text-[8px] text-ink-3/80">© OpenStreetMap · OpenFreeMap</span>
    </div>
  );
}

/** The mini product used inside phone frames: map, ETA, driver. Static. */
export default function RideScreen({ mapClass, className, priority }: { mapClass?: string; className?: string; priority?: boolean }) {
  const frame = PHONE_FRAME;
  return (
    <div className={className}>
      <MapShot src="/landing/ride-phone.png" alt="Map: Mrs. Patel's car heading to Stevenson High with Theo" sizes="340px" priority={priority} className={cx("h-[260px]", mapClass)} />
      <div className="relative -mt-8 grid gap-2.5 px-2.5 pb-3">
        <EtaHero minutes={frame.minutes} arrivalLabel={frame.arrival} label={frame.label} status={frame.status} progress={frame.p} />
        <div className="card rounded-[22px] p-3">
          <DriverCard driver={DRIVER} vehicle={CAR} compact />
        </div>
      </div>
    </div>
  );
}
