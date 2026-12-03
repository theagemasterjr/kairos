"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";
import { Aurora } from "@/components/landing/bits";

const R = 52;
const ARC = `M${64 - R} 64A${R} ${R} 0 0 1 ${64 + R} 64`;

/** Thin gold arch that fills as the flow advances. */
function ArchProgress({ step, total }: { step: number; total: number }) {
  const p = (step + 1) / total;
  const a = Math.PI * p;
  return (
    <div className="flex flex-col items-center" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label="Setup progress">
      <svg viewBox="0 0 128 72" className="w-[88px]" fill="none" strokeLinecap="round" aria-hidden>
        <path d={ARC} strokeWidth="4" stroke="var(--color-line-2)" />
        <motion.path d={ARC} strokeWidth="4" stroke="var(--color-gold)" initial={false} animate={{ pathLength: p }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />
        <motion.circle r="5" fill="var(--color-gold)" stroke="#fff" strokeWidth="2" initial={false} animate={{ cx: 64 - R * Math.cos(a), cy: 64 - R * Math.sin(a) }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />
      </svg>
      <p className="-mt-3 text-[12px] text-ink-3 tnum demo:mt-1.5!">Step {step + 1} of {total}</p>
    </div>
  );
}

const variants = {
  enter: (d: number) => ({ opacity: 0, x: d * 40, filter: "blur(8px)" }),
  center: { opacity: 1, x: 0, filter: "blur(0px)" },
  exit: (d: number) => ({ opacity: 0, x: d * -40, filter: "blur(8px)" }),
};

export interface ShellProps {
  step: number; total: number; dir: 1 | -1; stepKey: string;
  title: string; lede?: string; children: ReactNode;
  onBack?: () => void; onNext: () => void; nextLabel?: string; nextLoading?: boolean;
  error?: string | null;
  skipLabel: string; onSkip: () => void;
}

export default function OnboardingShell({ step, total, dir, stepKey, title, lede, children, onBack, onNext, nextLabel = "Continue", nextLoading, error, skipLabel, onSkip }: ShellProps) {
  return (
    <div className="relative isolate flex min-h-[var(--app-h)] flex-col overflow-x-clip">
      <Aurora gold={false} className="opacity-60" />
      <header className="flex items-start justify-between gap-4 px-5 pt-[calc(var(--safe-top)+20px)] @3xl:px-10">
        <Link href="/" aria-label="Kairos home" className="rounded-md py-1"><Logo size={26} /></Link>
        <ArchProgress step={step} total={total} />
        <button type="button" onClick={onSkip} className="min-h-11 max-w-[9.5rem] text-right text-[13px] leading-tight text-ink-3 underline-offset-4 hover:text-aegean hover:underline @3xl:max-w-none demo:invisible">
          {skipLabel}
        </button>
      </header>

      <main className="mx-auto w-full max-w-[560px] flex-1 px-5 pb-6 pt-8 @3xl:pt-14">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div key={stepKey} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
            <h1 className="font-display text-[clamp(2.2rem,3.6cqi,3rem)] font-normal leading-[1.04] tracking-[-0.03em] text-ink">{title}</h1>
            {lede && <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{lede}</p>}
            <div className="mt-8">{children}</div>
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="sticky bottom-0 z-[var(--z-sticky)] bg-linear-to-t from-marble from-70% to-transparent px-5 pb-[calc(var(--safe-bottom)+16px)] pt-8">
        <div className="mx-auto max-w-[560px]">
          {error && <p role="alert" className="mb-3 text-[14px] text-danger">{error}</p>}
          <div className="flex items-center gap-3">
            {onBack && (
              <Button variant="secondary" size="lg" onClick={onBack} aria-label="Back" icon={<ArrowLeft className="size-5" aria-hidden />} className="px-5" />
            )}
            <Button size="lg" className="flex-1" onClick={onNext} loading={nextLoading}>{nextLabel}</Button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function FlowSkeleton() {
  return (
    <div className="grid min-h-[var(--app-h)] place-items-center">
      <div className="h-24 w-24 animate-pulse rounded-t-full bg-ink/[0.06]" />
    </div>
  );
}
