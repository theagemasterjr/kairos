"use client";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { ArrowRight, BellRing, Check, MapPinOff, Sparkles } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";
import { Aurora, Dial, EASE, LinkPill, Magnetic, WordsReveal, scrollToId } from "./bits";
import Phone from "./Phone";
import RideScreen, { useRide } from "./RideScreen";
import { DRIVER } from "./sample";

/** Floating glass notification at a parallax depth. */
function Float({ mx, my, depth, className, delay, children }: { mx: MotionValue<number>; my: MotionValue<number>; depth: number; className?: string; delay: number; children: ReactNode }) {
  const x = useTransform(mx, (v) => v * depth * 34);
  const y = useTransform(my, (v) => v * depth * 26);
  return (
    <motion.div style={{ x, y }} className={cx("absolute z-20", className)}>
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 18, filter: "blur(8px)" }}
        animate={{ opacity: 1, scale: 1, y: [0, -7, 0], filter: "blur(0px)" }}
        transition={{ opacity: { delay, duration: 0.7 }, scale: { delay, duration: 0.7, ease: EASE }, filter: { delay, duration: 0.7 }, y: { delay: delay + 0.7, duration: 5 + depth * 2, repeat: Infinity, ease: "easeInOut" } }}
        className="glass-strong flex w-[236px] items-start gap-3 rounded-[22px] p-3.5"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

const ib = "grid size-9 shrink-0 place-items-center rounded-full";

export default function Hero() {
  const stage = useRef<HTMLDivElement>(null);
  const inView = useInView(stage, { margin: "100px" });
  const reduce = useReducedMotion();
  const { frame, loop } = useRide(inView && !reduce, 3);
  const [confirmed, setConfirmed] = useState(false);

  // cursor parallax, normalised to -1…1
  const mx = useSpring(useMotionValue(0), { stiffness: 70, damping: 18 });
  const my = useSpring(useMotionValue(0), { stiffness: 70, damping: 18 });
  const rotY = useTransform(mx, (v) => v * 9);
  const rotX = useTransform(my, (v) => v * -7);
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
    my.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };

  return (
    <section onPointerMove={onMove} onPointerLeave={() => { mx.set(0); my.set(0); }} className="relative isolate overflow-hidden">
      <Aurora />
      <div className="mx-auto grid max-w-[1200px] items-center gap-6 px-5 pb-20 pt-[calc(var(--safe-top)+104px)] @3xl:px-10 @5xl:min-h-[min(900px,var(--app-h))] @5xl:grid-cols-[1.05fr_1fr] @5xl:gap-0 @5xl:pb-16 @5xl:pt-28">
        <div className="relative z-10">
          <motion.p
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}
            className="glass inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[13px] font-medium text-ink-2"
          >
            <span className="grid size-6 place-items-center rounded-full bg-[linear-gradient(135deg,#f1dcb0,#d4af6a)] text-white"><Sparkles className="size-3.5" aria-hidden /></span>
            Carpools for families, coordinated for you
          </motion.p>

          <h1 className="mt-6 font-display text-[clamp(2.9rem,5.4cqi,5.25rem)] font-normal leading-[0.98] tracking-[-0.035em] text-ink">
            <WordsReveal text="More time for you." delay={0.15} />
            <br />
            <WordsReveal text="Peace of mind" delay={0.45} wordClass="italic text-aegean" />
            <br className="@3xl:hidden" />{" "}
            <WordsReveal text="for every ride." delay={0.65} />
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 12, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.9, ease: EASE, delay: 0.9 }}
            className="mt-7 max-w-[30rem] text-[18px] leading-relaxed text-ink-2 @3xl:text-[19px]"
          >
            Discover trusted carpool groups, simplify your weekly schedule, and stay connected from pickup to drop-off.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 1.05 }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <Magnetic>
              <LinkPill href="/signup" tone="solid" className="group h-14 px-7 text-[16px]">
                Get started <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </LinkPill>
            </Magnetic>
            <Magnetic strength={0.18}>
              <LinkPill href="#how" tone="glass" className="h-14 px-7 text-[16px]" onClick={(e) => scrollToId(e, "how")}>See how it works</LinkPill>
            </Magnetic>
          </motion.div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3, duration: 0.8 }} className="mt-6 text-[13px] text-ink-3">
            Free to explore · no payments · nothing to install
          </motion.p>
        </div>

        {/* stage */}
        <div ref={stage} className="relative mx-auto h-[640px] w-full max-w-[600px] [perspective:1400px] @5xl:h-[760px]">
          <Dial className="absolute left-1/2 top-1/2 size-[780px] -translate-x-1/2 -translate-y-1/2 @5xl:size-[900px]" />
          <motion.div
            initial={{ opacity: 0, y: 60, rotateX: 14 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 1.3, ease: EASE, delay: 0.2 }}
            style={{ rotateY: rotY, rotateX: rotX, transformStyle: "preserve-3d" }}
            className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
          >
            <Phone className="w-[290px] @5xl:w-[330px]">
              <RideScreen frame={frame} loop={loop} className="pt-11" mapClass="h-[250px] @5xl:h-[300px]" />
            </Phone>
          </motion.div>

          <Float mx={mx} my={my} depth={1.2} delay={1.0} className="left-0 top-[12%] @5xl:-left-6">
            <Avatar user={DRIVER} size="sm" status="live" />
            <div className="min-w-0"><p className="text-[14px] font-semibold leading-snug text-ink">Mrs. Patel is on her way</p><p className="mt-0.5 text-[13px] leading-snug text-ink-2">Arriving at pickup in 6 min</p></div>
          </Float>
          <Float mx={mx} my={my} depth={0.8} delay={1.25} className="right-0 top-[30%] hidden @3xl:block @5xl:-right-4">
            <span className={cx(ib, "bg-ok-100 text-ok")}><Check className="size-4" aria-hidden /></span>
            <div className="min-w-0"><p className="text-[14px] font-semibold leading-snug text-ink">Theo was picked up</p><p className="mt-0.5 text-[13px] leading-snug text-ink-2">5:34 PM · riding with Mrs. Patel</p></div>
          </Float>
          <Float mx={mx} my={my} depth={1.5} delay={1.5} className="bottom-[14%] left-0 @5xl:-left-10">
            <span className={cx(ib, "bg-glacier text-aegean")}><BellRing className="size-4" aria-hidden /></span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-snug text-ink">You&apos;re driving Tuesday&apos;s FBLA drop-off</p>
              <button
                type="button" onClick={() => setConfirmed(true)} disabled={confirmed}
                className={cx("mt-2 inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors", confirmed ? "bg-ok-100 text-ok" : "bg-aegean text-white hover:bg-aegean-700")}
              >
                {confirmed ? <><Check className="size-3.5" aria-hidden />Confirmed</> : "Confirm"}
              </button>
            </div>
          </Float>
          <Float mx={mx} my={my} depth={0.6} delay={1.75} className="bottom-[6%] right-0 hidden @3xl:block @5xl:-right-2">
            <span className={cx(ib, "bg-gold-100 text-gold-ink")}><MapPinOff className="size-4" aria-hidden /></span>
            <div className="min-w-0"><p className="text-[14px] font-semibold leading-snug text-ink">Location sharing ended</p><p className="mt-0.5 text-[13px] leading-snug text-ink-2">Only ever on during the ride</p></div>
          </Float>
        </div>
      </div>
      {/* soft floor so the hero melts into the page */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-[linear-gradient(180deg,transparent,var(--color-marble))]" />
    </section>
  );
}
