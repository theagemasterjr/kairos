"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Logo from "@/components/ui/Logo";
import { Aurora, Dial, LinkPill, Magnetic, Reveal, WordsReveal } from "./bits";
import { motion } from "motion/react";

export function FinalCta() {
  return (
    <section className="px-3 pb-3 @3xl:px-5">
      <div className="relative isolate overflow-hidden rounded-[36px] bg-[linear-gradient(180deg,#f2f8fd,#f8f7f4)] px-6 py-24 ring-1 ring-inset ring-white @3xl:rounded-[48px] @5xl:py-36">
        <Aurora />
        <Dial className="absolute left-1/2 top-[58%] -z-10 size-[900px] -translate-x-1/2 -translate-y-1/2 opacity-80" />
        <div className="relative mx-auto max-w-[900px] text-center">
          <motion.h2
            initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true, margin: "-20%" }}
            className="font-display text-[clamp(2.75rem,7cqi,5.75rem)] font-normal leading-[0.98] tracking-[-0.035em] text-ink"
          >
            <WordsReveal text="Give your evenings" /> <WordsReveal text="back." delay={0.3} wordClass="italic text-aegean" />
          </motion.h2>
          <Reveal>
            <p className="mx-auto mt-6 max-w-[30rem] text-[18px] leading-relaxed text-ink-2">
              Set up your family in a few minutes, or explore with demo data first.
            </p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <Magnetic><LinkPill href="/signup" tone="solid" className="h-14 px-8 text-[16px]">Get started <ArrowRight className="size-4" aria-hidden /></LinkPill></Magnetic>
              <Magnetic strength={0.18}><LinkPill href="/login" tone="glass" className="h-14 px-8 text-[16px]">Log in</LinkPill></Magnetic>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="px-5 pb-10 pt-12 @3xl:px-8">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-6 @3xl:flex-row @3xl:items-center @3xl:justify-between">
        <Logo size={24} />
        <p className="max-w-[28rem] text-[13px] leading-relaxed text-ink-3">
          Kairos is a prototype built for a competition. Everything you see runs on demo data, and no payments are involved.
        </p>
        <nav aria-label="Footer" className="flex gap-5 text-[14px] text-ink-2">
          <Link href="/login" className="hover:text-ink">Log in</Link>
          <Link href="/signup" className="hover:text-ink">Get started</Link>
        </nav>
      </div>
    </footer>
  );
}
