import type { RideStatus } from "@/lib/types";
import { cx } from "./cx";

export type Tone = "ok" | "warn" | "danger" | "live" | "neutral";

const MAP: Record<RideStatus, { label: string; tone: Tone }> = {
  unassigned: { label: "Unassigned", tone: "neutral" },
  scheduled: { label: "Awaiting confirmation", tone: "warn" },
  confirmed: { label: "Confirmed", tone: "ok" },
  departed: { label: "On the way", tone: "live" },
  approaching: { label: "Arriving", tone: "live" },
  arrived: { label: "Arrived", tone: "live" },
  picked_up: { label: "Picked up", tone: "live" },
  in_transit: { label: "In transit", tone: "live" },
  dropped_off: { label: "Dropped off", tone: "ok" },
  completed: { label: "Completed", tone: "ok" },
  needs_driver: { label: "Needs driver", tone: "danger" },
  uncovered: { label: "Uncovered", tone: "danger" },
};

export const statusTone = (s: RideStatus): Tone => MAP[s].tone;
export const statusLabel = (s: RideStatus): string => MAP[s].label;

const BOX: Record<Tone, string> = {
  ok: "bg-ok-100 text-ok", warn: "bg-warn-100 text-warn", danger: "bg-danger-100 text-danger",
  live: "bg-glacier text-aegean", neutral: "bg-ink/[0.06] text-ink-2",
};
const DOT: Record<Tone, string> = {
  ok: "bg-ok", warn: "bg-warn", danger: "bg-danger", live: "bg-live", neutral: "bg-ink-3",
};

export default function StatusPill({ status, className }: { status: RideStatus; className?: string }) {
  const { label, tone } = MAP[status];
  return (
    <span className={cx("inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium", BOX[tone], className)}>
      <span className="relative grid size-2 place-items-center">
        {tone === "live" && <span className={cx("kx-ping absolute inset-0 rounded-full", DOT[tone])} />}
        <span className={cx("relative size-2 rounded-full", DOT[tone])} />
      </span>
      {label}
    </span>
  );
}
