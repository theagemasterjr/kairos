"use client";
import { motion } from "motion/react";
import type { RideStatus } from "@/lib/types";
import { cx } from "../ui/cx";

const STEPS: { key: RideStatus; label: string }[] = [
  { key: "scheduled", label: "Scheduled" },
  { key: "confirmed", label: "Confirmed" },
  { key: "departed", label: "Departed" },
  { key: "approaching", label: "Arriving" },
  { key: "picked_up", label: "Picked up" },
  { key: "in_transit", label: "In transit" },
  { key: "dropped_off", label: "Dropped off" },
];

/** index of the step the ride is currently at (-1 = none, STEPS.length = all done) */
function rank(s: RideStatus): number {
  switch (s) {
    case "scheduled": return 0;
    case "confirmed": return 1;
    case "departed": return 2;
    case "approaching": case "arrived": return 3;
    case "picked_up": return 4;
    case "in_transit": return 5;
    case "dropped_off": return 6;
    case "completed": return STEPS.length;
    default: return -1;
  }
}

export interface RideTimelineProps {
  status: RideStatus;
  /** display times per step, e.g. { confirmed: "3:02 PM" } */
  times?: Partial<Record<RideStatus, string>>;
  orientation?: "vertical" | "horizontal";
  className?: string;
}

const ease = [0.16, 1, 0.3, 1] as const;

function Dot({ state }: { state: "done" | "current" | "todo" }) {
  if (state === "done") {
    return (
      <span className="grid size-6 place-items-center rounded-full bg-aegean text-white">
        <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, ease }} />
        </svg>
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="relative grid size-6 place-items-center">
        <span className="kx-ping absolute inset-0 rounded-full bg-live/40" />
        <span className="relative size-6 rounded-full border-[6px] border-aegean bg-white" />
      </span>
    );
  }
  return <span className="size-6 rounded-full border-2 border-line-2 bg-white" />;
}

export default function RideTimeline({ status, times, orientation = "vertical", className }: RideTimelineProps) {
  const at = rank(status);
  const stateOf = (i: number) => (i < at ? "done" : i === at ? "current" : "todo") as "done" | "current" | "todo";
  const label = (i: number) => (STEPS[i].key === "approaching" && status === "arrived" ? "Arrived" : STEPS[i].label);
  const time = (i: number) => {
    const k = STEPS[i].key;
    return times?.[k] ?? (k === "approaching" && status === "arrived" ? times?.arrived : undefined);
  };

  if (orientation === "horizontal") {
    const i = Math.min(Math.max(at, 0), STEPS.length - 1);
    return (
      <div className={className} role="group" aria-label={`Ride progress: ${at >= 0 ? label(i) : "not started"}`}>
        <div className="flex gap-1">
          {STEPS.map((s, n) => (
            <span key={s.key} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.08]">
              <motion.span
                className="absolute inset-0 origin-left rounded-full bg-aegean"
                initial={false} animate={{ scaleX: n < at ? 1 : n === at ? 0.5 : 0 }} transition={{ duration: 0.5, ease }}
              />
            </span>
          ))}
        </div>
        <p className="mt-2 flex items-baseline justify-between text-[13px]">
          <span className="font-medium text-ink">{at >= 0 ? label(i) : "Not started"}</span>
          <span className="text-ink-3 tnum">{time(i) ?? `Step ${i + 1} of ${STEPS.length}`}</span>
        </p>
      </div>
    );
  }

  return (
    <ol className={className} aria-label="Ride progress">
      {STEPS.map((s, i) => {
        const st = stateOf(i);
        const last = i === STEPS.length - 1;
        return (
          <li key={s.key} className="relative flex gap-3.5 pb-5 last:pb-0" aria-current={st === "current" ? "step" : undefined}>
            {!last && (
              <span className="absolute left-3 top-6 -ml-px h-[calc(100%-1.5rem)] w-0.5 overflow-hidden rounded-full bg-ink/[0.08]" aria-hidden>
                <motion.span
                  className="absolute inset-0 origin-top bg-aegean"
                  initial={false} animate={{ scaleY: i < at ? 1 : 0 }} transition={{ duration: 0.5, ease }}
                />
              </span>
            )}
            <Dot state={st} />
            <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 pt-0.5">
              <span className={cx("text-[15px]", st === "current" ? "font-semibold text-ink" : st === "done" ? "font-medium text-ink" : "text-ink-3")}>
                {label(i)}
              </span>
              {time(i) && <span className="text-[13px] text-ink-3 tnum">{time(i)}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
