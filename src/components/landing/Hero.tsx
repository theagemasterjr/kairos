"use client";
import { useState, type PointerEvent, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { ArrowRight, BellRing, CalendarCheck2, Check, MapPinOff, Sparkles, Users } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";
import { Aurora, Dial, EASE, LinkPill, Magnetic, WordsReveal, scrollToId } from "./bits";
import Phone from "./Phone";
import RideScreen from "./RideScreen";
import { CIRCLES, DRIVER, NEIGHBORS, THEO } from "./sample";

/** Floating glass bubble at a parallax depth. Deeper bubbles drift further and sit softer. */
function Float({ mx, my, depth, className, delay, children, bubble = true }: { mx: MotionValue<number>; my: MotionValue<number>; depth: number; className?: string; delay: number; children: ReactNode; bubble?: boolean }) {
  const x = useTransform(mx, (v) => v * depth * 34);
  const y = useTransform(my, (v) => v * depth * 26);
  return (
    <motion.div style={{ x, y }} className={cx("absolute z-20", className, "demo:hidden!")}>
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 24, filter: "blur(10px)" }}
        animate={{ opacity: 1, scale: 1, y: [0, -8, 0], filter: "blur(0px)" }}
        transition={{ opacity: { delay, duration: 0.7 }, scale: { delay, duration: 0.8, ease: EASE }, filter: { delay, duration: 0.7 }, y: { delay: delay + 0.8, duration: 5 + depth * 2, repeat: Infinity, ease: "easeInOut" } }}
        className={bubble ? "glass-strong flex w-[244px] items-start gap-3 rounded-[24px] p-3.5" : undefined}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/** A small refracting glass sphere — pure atmosphere around the phone. */
function Orb({ mx, my, depth, size, className, delay }: { mx: MotionValue<number>; my: MotionValue<number>; depth: number; size: number; className?: string; delay: number }) {
  return (
    <Float mx={mx} my={my} depth={depth} delay={delay} className={cx("pointer-events-none z-0", className)} bubble={false}>
      <span
        aria-hidden className="liquid block rounded-full"
        style={{ width: size, height: size, background: "radial-gradient(60% 60% at 30% 25%, rgb(255 255 255 / 0.75), rgb(234 244 255 / 0.18) 55%, rgb(127 178 214 / 0.25))" }}
      />
    </Float>
  );
}

const ib = "grid size-9 shrink-0 place-items-center rounded-full";
const t1 = "text-[14px] font-semibold leading-snug text-ink";
const t2 = "mt-0.5 text-[13px] leading-snug text-ink-2";

export default function Hero() {
  const reduce = useReducedMotion();
  const [confirmed, setConfirmed] = useState(false);

  // cursor parallax, normalised to -1…1
  const mx = useSpring(useMotionValue(0), { stiffness: 70, damping: 18 });
  const my = useSpring(useMotionValue(0), { stiffness: 70, damping: 18 });
  const rotY = useTransform(mx, (v) => v * 8);
  const rotX = useTransform(my, (v) => v * -6);
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
    my.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };

  return (
    <section onPointerMove={onMove} onPointerLeave={() => { mx.set(0); my.set(0); }} className="relative isolate overflow-hidden">
      <Aurora />
      {/* demo: two columns on wide screens — copy left, phone right, both above the fold */}
      <div className="mx-auto flex max-w-[1240px] flex-col items-center px-5 pt-[calc(var(--safe-top)+112px)] text-center @3xl:px-10 @5xl:pt-36 demo:@5xl:grid! demo:@5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] demo:@5xl:gap-4 demo:@5xl:pt-24! demo:@5xl:text-left!">
        <div className="contents demo:@5xl:flex! demo:@5xl:flex-col demo:@5xl:items-start">
        {/* the hook, above the phone */}
        <motion.p
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}
          className="glass inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[13px] font-medium text-ink-2"
        >
          <span className="grid size-6 place-items-center rounded-full bg-[linear-gradient(135deg,#f1dcb0,#d4af6a)] text-white"><Sparkles className="size-3.5" aria-hidden /></span>
          Carpools for families, coordinated for you
        </motion.p>

        <h1 className="mt-6 max-w-[15ch] font-display text-[clamp(2.9rem,6.4cqi,5.75rem)] font-normal leading-[0.98] tracking-[-0.035em] text-ink @3xl:max-w-none demo:@5xl:text-[clamp(3rem,5cqi,4.9rem)]!">
          <WordsReveal text="More time for you." delay={0.15} />
          <br />
          <WordsReveal text="Peace of mind" delay={0.45} wordClass="italic text-aegean" />
          <WordsReveal text="for every ride." delay={0.65} />
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 12, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.9, ease: EASE, delay: 0.9 }}
          className="mt-6 max-w-[36rem] text-[18px] leading-relaxed text-ink-2 @3xl:text-[19px]"
        >
          Discover trusted carpool groups, simplify your weekly schedule, and stay connected from pickup to drop-off.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 1.05 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3 demo:@5xl:justify-start!"
        >
          <Magnetic>
            <LinkPill href="/signup" tone="solid" className="group h-14 px-7 text-[16px]">
              Get started <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </LinkPill>
          </Magnetic>
          <Magnetic strength={0.18}>
            <LinkPill href="#how" tone="liquid" className="h-14 px-7 text-[16px]" onClick={(e) => scrollToId(e, "how")}>See how it works</LinkPill>
          </Magnetic>
        </motion.div>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3, duration: 0.8 }} className="mt-5 text-[13px] text-ink-3">
          Free to explore · no payments · nothing to install
        </motion.p>
        </div>

        {/* stage: phone dead-centre, notifications orbiting it */}
        <div className="relative mt-12 h-[660px] w-full max-w-[1100px] text-left [perspective:1400px] @5xl:mt-14 @5xl:h-[720px] demo:@5xl:mt-0! demo:@5xl:h-[700px]!">
          <Dial className="absolute left-1/2 top-1/2 size-[820px] -translate-x-1/2 -translate-y-1/2 @5xl:size-[980px] demo:hidden!" />
          <div aria-hidden className="absolute left-1/2 top-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(127_178_214/0.45),transparent_65%)] blur-2xl" />

          <Orb mx={mx} my={my} depth={2} size={64} delay={1.1} className="left-[14%] top-[4%] hidden @3xl:block" />
          <Orb mx={mx} my={my} depth={1.6} size={38} delay={1.3} className="right-[20%] top-[2%]" />
          <Orb mx={mx} my={my} depth={2.4} size={88} delay={1.5} className="bottom-[22%] right-[4%] hidden @5xl:block" />
          <Orb mx={mx} my={my} depth={1.2} size={30} delay={1.7} className="bottom-[8%] left-[30%] hidden @3xl:block" />

          <motion.div
            initial={{ opacity: 0, y: 80, rotateX: 18 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 1.3, ease: EASE, delay: 0.35 }}
            style={{ rotateY: rotY, rotateX: rotX, transformStyle: "preserve-3d" }}
            className="absolute left-1/2 top-0 z-10 -translate-x-1/2"
          >
            <Phone className="w-[300px] @5xl:w-[330px]">
              <RideScreen priority className="pt-11" mapClass="h-[250px] @5xl:h-[300px]" />
            </Phone>
          </motion.div>

          {/* left */}
          <Float mx={mx} my={my} depth={1.2} delay={1.0} className="left-0 top-[10%] text-left @5xl:left-[2%]">
            <Avatar user={DRIVER} size="sm" status="live" />
            <div className="min-w-0"><p className={t1}>Mrs. Patel is on her way</p><p className={t2}>Arriving at pickup in 6 min</p></div>
          </Float>
          <Float mx={mx} my={my} depth={0.7} delay={1.4} className="left-[6%] top-[40%] hidden text-left @3xl:block @5xl:left-[9%]">
            <span className={cx(ib, "bg-glacier text-aegean")}><Users className="size-4" aria-hidden /></span>
            <div className="min-w-0">
              <p className={t1}>{CIRCLES[0].name}</p>
              <p className={t2}>{CIRCLES[0].mi} mi away · {Math.round(CIRCLES[0].overlap * 100)}% route overlap</p>
              <div className="mt-2 flex -space-x-2">
                {NEIGHBORS.slice(0, 3).map((n) => <Avatar key={n.firstName} user={n} size="xs" className="ring-2 ring-white" />)}
              </div>
            </div>
          </Float>
          <Float mx={mx} my={my} depth={1.5} delay={1.7} className="bottom-[16%] left-0 text-left @5xl:left-[1%]">
            <span className={cx(ib, "bg-glacier text-aegean")}><BellRing className="size-4" aria-hidden /></span>
            <div className="min-w-0">
              <p className={t1}>You&apos;re driving <span className="demo:hidden">Tuesday</span><span className="hidden demo:inline">Wednesday</span>&apos;s FBLA drop-off</p>
              <button
                type="button" onClick={() => setConfirmed(true)} disabled={confirmed}
                className={cx("mt-2 inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors", confirmed ? "bg-ok-100 text-ok" : "bg-aegean text-white hover:bg-aegean-700")}
              >
                {confirmed ? <><Check className="size-3.5" aria-hidden />Confirmed</> : "Confirm"}
              </button>
            </div>
          </Float>

          {/* right */}
          <Float mx={mx} my={my} depth={0.9} delay={1.2} className="right-0 top-[16%] hidden text-left @3xl:block @5xl:right-[2%]">
            <span className={cx(ib, "bg-ok-100 text-ok")}><Check className="size-4" aria-hidden /></span>
            <div className="min-w-0"><p className={t1}>{THEO.firstName} was picked up</p><p className={t2}>5:34 PM · riding with Mrs. Patel</p></div>
          </Float>
          <Float mx={mx} my={my} depth={1.3} delay={1.55} className="right-[5%] top-[46%] hidden text-left @3xl:block @5xl:right-[8%]">
            <span className={cx(ib, "bg-gold-100 text-gold-ink")}><CalendarCheck2 className="size-4" aria-hidden /></span>
            <div className="min-w-0">
              <p className={t1}>You drive <span className="demo:hidden">Tue &amp; Thu</span><span className="hidden demo:inline">Wednesdays</span></p>
              <div className="mt-2 flex gap-1" aria-label="Your driving days this week: Tuesday and Thursday">
                {["M", "T", "W", "T", "F"].map((d, i) => (
                  <span key={i} className={cx(
                    "grid size-7 place-items-center rounded-full text-[11px] font-semibold", i === 1 || i === 3 ? "bg-aegean text-white" : "bg-white text-ink-2 ring-1 ring-inset ring-line-2",
                    // demo: Wednesday only
                    i === 2 ? "demo:bg-aegean! demo:text-white! demo:ring-0!" : "demo:bg-white! demo:text-ink-2! demo:ring-1! demo:ring-inset demo:ring-line-2",
                  )}>{d}</span>
                ))}
              </div>
            </div>
          </Float>
          <Float mx={mx} my={my} depth={0.6} delay={1.85} className="bottom-[6%] right-0 hidden text-left @3xl:block @5xl:right-[1%]">
            <span className={cx(ib, "bg-gold-100 text-gold-ink")}><MapPinOff className="size-4" aria-hidden /></span>
            <div className="min-w-0"><p className={t1}>Location sharing ended</p><p className={t2}>Only ever on during the ride</p></div>
          </Float>
        </div>
      </div>
      {/* soft floor so the hero melts into the page */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(180deg,transparent,var(--color-marble))]" />
    </section>
  );
}
