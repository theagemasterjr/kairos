"use client";
import { useId, type KeyboardEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import { cx } from "./cx";

export interface SegmentedOption<T extends string> { value: T; label: string; icon?: ReactNode }

export default function Segmented<T extends string>({
  options, value, onChange, ariaLabel, fullWidth, className,
}: {
  options: SegmentedOption<T>[]; value: T; onChange: (v: T) => void;
  ariaLabel: string; fullWidth?: boolean; className?: string;
}) {
  const id = useId();
  const onKey = (e: KeyboardEvent) => {
    const i = options.findIndex((o) => o.value === value);
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    onChange(options[(i + d + options.length) % options.length].value);
  };
  return (
    <div
      role="radiogroup" aria-label={ariaLabel} onKeyDown={onKey}
      className={cx("glass inline-flex gap-0.5 rounded-full p-1", fullWidth && "flex w-full", className)}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cx(
              "relative inline-flex h-9 min-w-11 items-center justify-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition-colors duration-150",
              fullWidth && "flex-1", on ? "text-ink" : "text-ink-3 hover:text-ink-2",
            )}
          >
            {on && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-full bg-white shadow-[0_1px_2px_rgb(9_40_62/0.12),0_4px_10px_-4px_rgb(9_40_62/0.18)]"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">{o.icon}{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
