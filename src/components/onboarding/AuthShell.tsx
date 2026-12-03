"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { BellRing } from "lucide-react";
import Logo from "@/components/ui/Logo";
import { useKairos } from "@/lib/store";
import type { Role } from "@/lib/types";
import { Aurora, Dial, EASE } from "@/components/landing/bits";

/** Two-pane auth layout: form left, Aegean atmosphere right (wide only). */
export default function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="relative isolate grid min-h-[var(--app-h)] overflow-hidden @3xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] demo:@3xl:grid-cols-1!">
      <Aurora gold={false} className="opacity-70" />
      <div className="flex flex-col px-5 pb-8 pt-[calc(var(--safe-top)+20px)] @3xl:px-12">
        <Link href="/" aria-label="Kairos home" className="w-fit rounded-md"><Logo size={28} /></Link>
        <motion.div
          initial={{ opacity: 0, y: 14, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.8, ease: EASE }}
          className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10 demo:max-w-[480px]!"
        >
          <h1 className="font-display text-[clamp(2.4rem,3.6cqi,3.25rem)] font-normal leading-[1.02] tracking-[-0.03em] text-ink">{title}</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{subtitle}</p>
          <div className="glass-strong mt-8 rounded-[28px] p-5">{children}</div>
          <div className="mt-6 px-1 text-[14px] text-ink-2">{footer}</div>
        </motion.div>
      </div>
      <div className="relative isolate m-3 hidden overflow-hidden rounded-[36px] bg-[linear-gradient(170deg,#e4f0fb,#f3f7fa_50%,#f6eedd)] ring-1 ring-inset ring-white @3xl:block demo:hidden!">
        <Aurora />
        <Dial className="absolute left-1/2 top-[60%] -z-10 size-[760px] -translate-x-1/2 -translate-y-1/2" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <p className="max-w-[14ch] font-display text-[clamp(2.2rem,3.6cqi,3.5rem)] leading-[1.02] tracking-[-0.03em] text-ink">
            Discover. Coordinate. <span className="italic text-aegean">Track.</span>
          </p>
          <motion.div
            animate={{ y: [0, -8, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="glass-strong flex w-[290px] items-start gap-3 self-end rounded-[22px] p-4"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-glacier text-aegean"><BellRing className="size-4" aria-hidden /></span>
            <div>
              <p className="text-[14px] font-semibold text-ink">Theo was dropped off</p>
              <p className="mt-0.5 text-[13px] text-ink-2">Stevenson High · 5:49 PM</p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/** Discreet "Continue with demo account" → small parent/student choice → loadDemo. */
export function DemoLink() {
  const router = useRouter();
  const loadDemo = useKairos((s) => s.loadDemo);
  const [open, setOpen] = useState(false);
  const go = (role: Role) => { loadDemo(role); router.push(role === "parent" ? "/parent" : "/student"); };
  return (
    <div className="mt-6 border-t border-line pt-5 demo:hidden!">
      <AnimatePresence mode="wait" initial={false}>
        {open ? (
          <motion.div key="choice" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[13px] text-ink-3">Explore as</span>
            <button type="button" onClick={() => go("parent")} className="h-10 rounded-full border border-line-2 bg-white px-4 text-[14px] font-medium text-ink hover:bg-marble">Parent</button>
            <button type="button" onClick={() => go("student")} className="h-10 rounded-full border border-line-2 bg-white px-4 text-[14px] font-medium text-ink hover:bg-marble">Student</button>
          </motion.div>
        ) : (
          <motion.button key="link" type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(true)} className="min-h-11 text-[14px] font-medium text-ink-3 underline-offset-4 hover:text-aegean hover:underline">
            Continue with demo account
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
