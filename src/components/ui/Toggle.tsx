"use client";
import { motion } from "motion/react";
import { cx } from "./cx";

export default function Toggle({
  checked, onChange, label, disabled, className,
}: { checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx("inline-flex h-11 w-[60px] shrink-0 items-center justify-center rounded-full disabled:opacity-50", className)}
    >
      <span className={cx("relative h-8 w-[52px] rounded-full transition-colors duration-200", checked ? "bg-aegean" : "bg-ink/[0.16]")}>
        <motion.span
          className="absolute left-0.5 top-0.5 size-7 rounded-full bg-white shadow-[0_1px_3px_rgb(9_40_62/0.3)]"
          animate={{ x: checked ? 20 : 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
        />
      </span>
    </button>
  );
}
