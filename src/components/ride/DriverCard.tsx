import type { ReactNode } from "react";
import type { User, Vehicle } from "@/lib/types";
import Avatar from "../ui/Avatar";
import { cx } from "../ui/cx";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** License-plate styled chip. */
export function PlateChip({ plate, className }: { plate: string; className?: string }) {
  return (
    <span
      className={cx(
        "inline-block rounded-[7px] border-[1.5px] border-ink/70 bg-white px-2 py-0.5 text-[13px] font-semibold uppercase leading-tight text-ink tnum",
        "shadow-[inset_0_0_0_1.5px_#fff,0_1px_1px_rgb(9_40_62/0.1)]",
        className,
      )}
      style={{ letterSpacing: "0.12em" }}
    >
      {plate}
    </span>
  );
}

export interface DriverCardProps {
  driver: User;
  vehicle: Vehicle;
  /** message / call buttons */
  actions?: ReactNode;
  compact?: boolean;
  className?: string;
}

export default function DriverCard({ driver, vehicle, actions, compact, className }: DriverCardProps) {
  const name = driver.driverName ?? `${driver.firstName} ${driver.lastName}`;
  const car = `${cap(vehicle.color)} ${vehicle.make} ${vehicle.model}`;
  return (
    <div className={cx("flex items-center gap-3", !compact && "card p-4", className)}>
      <Avatar user={driver} size={compact ? "md" : "lg"} />
      <div className="min-w-0 flex-1">
        <p className={cx("truncate font-semibold text-ink", compact ? "text-[15px]" : "text-[17px]")}>{name}</p>
        <p className="truncate text-[14px] text-ink-2">{car}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <PlateChip plate={vehicle.plate} />
          {!compact && <span className="text-[13px] text-ink-3">{vehicle.seats} seats</span>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
