"use client";
import { useEffect } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import type { RideStatus } from "@/lib/types";
import StatusPill from "../ui/StatusPill";
import { cx } from "../ui/cx";

function Count({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => String(Math.max(0, Math.round(v))));
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

const R = 52, CX = 64, CY = 64;

export interface EtaHeroProps {
  minutes: number;
  /** e.g. "5:42 PM" */
  arrivalLabel: string;
  /** e.g. "Arriving at pickup" */
  label: string;
  status?: RideStatus;
  /** 0–1 journey progress drawn on the gold/aegean arch */
  progress?: number;
  tone?: "light" | "aegean";
  /** no surface of its own: for placing inside an existing glass/card container */
  bare?: boolean;
  className?: string;
}

/** Flighty-style hero: huge tabular ETA, arrival time on a progress arch. */
export default function EtaHero({ minutes, arrivalLabel, label, status, progress, tone = "light", bare, className }: EtaHeroProps) {
  const dark = tone === "aegean";
  const p = Math.min(1, Math.max(0, progress ?? 0));
  const hx = CX - R * Math.cos(p * Math.PI), hy = CY - R * Math.sin(p * Math.PI);
  const soon = minutes < 1;
  return (
    <section
      aria-label={`${label}: ${soon ? "now" : `${minutes} minutes`}, arriving ${arrivalLabel}`}
      className={cx(bare ? "p-5" : cx("rounded-[28px] p-5", dark ? "glass-aegean" : "card"), className)}
    >
      <div className="flex items-center justify-between gap-3">
        <p className={cx("text-[15px] font-medium", dark ? "text-white/80" : "text-ink-2")}>{label}</p>
        {status && <StatusPill status={status} />}
      </div>
      <div className="mt-2 flex items-end justify-between gap-4">
        <p className={cx("flex items-baseline gap-1.5 font-bold leading-none tnum", dark ? "text-white" : "text-ink")} style={{ letterSpacing: "-0.03em" }}>
          <span className="text-[64px]">{soon ? "Now" : <Count value={minutes} />}</span>
          {!soon && <span className={cx("text-[22px] font-semibold", dark ? "text-white/70" : "text-ink-3")}>min</span>}
        </p>
        <div className="relative -mb-1 w-[128px] shrink-0">
          <svg viewBox="0 0 128 72" className="block w-full" aria-hidden fill="none" strokeLinecap="round">
            <path d={`M${CX - R} ${CY}A${R} ${R} 0 0 1 ${CX + R} ${CY}`} strokeWidth="5" stroke={dark ? "rgb(255 255 255 / 0.18)" : "var(--color-line-2)"} />
            <motion.path
              d={`M${CX - R} ${CY}A${R} ${R} 0 0 1 ${CX + R} ${CY}`} strokeWidth="5"
              stroke={dark ? "var(--color-gold)" : "var(--color-aegean)"}
              initial={false} animate={{ pathLength: p }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
            {p > 0 && (
              <motion.circle
                r="5.5" fill="var(--color-gold)" stroke={dark ? "var(--color-aegean-700)" : "#fff"} strokeWidth="2"
                initial={false} animate={{ cx: hx, cy: hy }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              />
            )}
          </svg>
          <div className="absolute inset-x-0 bottom-0 text-center">
            <p className={cx("text-[12px]", dark ? "text-white/70" : "text-ink-3")}>Arrives</p>
            <p className={cx("text-[17px] font-semibold leading-tight tnum", dark ? "text-white" : "text-ink")}>{arrivalLabel}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
