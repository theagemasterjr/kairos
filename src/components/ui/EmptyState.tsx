"use client";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cx } from "./cx";

/** Calm empty state: a glowing arch "doorway" with a breathing Aegean sun and a slow gold orbit. */
export default function EmptyState({
  title, body, action, className,
}: { title: string; body?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cx("relative isolate flex flex-col items-center overflow-hidden px-6 py-12 text-center", className)}>
      <div aria-hidden className="absolute left-1/2 top-4 -z-10 size-[260px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgb(127_178_214/0.35),rgb(212_175_106/0.12)_45%,transparent_70%)] blur-xl" />
      <div className="relative h-[112px] w-[140px]" aria-hidden>
        <svg width="140" height="112" viewBox="0 0 140 112" fill="none" className="absolute inset-0">
          <defs>
            <linearGradient id="es-arch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eaf4ff" /><stop offset="1" stopColor="#d7e9f6" /></linearGradient>
          </defs>
          <path d="M16 104V62a54 54 0 0 1 108 0v42" stroke="var(--color-gold)" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M28 104V62a42 42 0 0 1 84 0v42z" fill="url(#es-arch)" />
          <path d="M40 104V64a30 30 0 0 1 60 0v40z" fill="#fff" opacity=".7" />
          <path d="M6 104.5h128" stroke="var(--color-line-2)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <motion.span
          className="absolute left-1/2 top-[54px] size-6 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#2d74a6,#0b4f7c)] shadow-[0_0_0_8px_rgb(11_79_124/0.08),0_8px_20px_-4px_rgb(11_79_124/0.6)]"
          animate={{ y: [0, -4, 0], scale: [1, 1.06, 1] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.span className="absolute inset-x-[28px] top-[20px] h-[84px]" animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: "linear" }}>
          <span className="absolute left-1/2 top-0 size-2 -translate-x-1/2 rounded-full bg-gold shadow-[0_0_10px_2px_rgb(212_175_106/0.6)]" />
        </motion.span>
      </div>
      <h3 className="mt-5 font-display text-[24px] leading-tight text-ink">{title}</h3>
      {body && <p className="mt-2 max-w-[32ch] text-[15px] leading-relaxed text-ink-2">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
