"use client";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cx } from "./cx";

/** Selectable day/option chip. */
export default function Chip({
  selected, onClick, children, icon, disabled, className, ...aria
}: {
  selected?: boolean; onClick?: () => void; children: ReactNode; icon?: ReactNode;
  disabled?: boolean; className?: string; "aria-label"?: string;
}) {
  return (
    <motion.button
      type="button" aria-pressed={!!selected} disabled={disabled} onClick={onClick}
      whileTap={{ scale: 0.96 }} transition={{ duration: 0.16 }}
      className={cx(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-4 text-[15px] font-medium transition-colors duration-150 disabled:opacity-50",
        selected ? "bg-aegean text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16)]" : "border border-line-2 bg-white text-ink-2 hover:bg-marble",
        className,
      )}
      {...aria}
    >
      {icon}
      {children}
    </motion.button>
  );
}
