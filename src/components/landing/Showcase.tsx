"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Eye, MapPin } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";
import { SkyArcs } from "@/components/parent/home";
import { EASE, Reveal, h2 } from "./bits";
import { Screen } from "./HowItWorks";
import Phone from "./Phone";
import RideScreen, { FRAMES } from "./RideScreen";
import { CAR, DRIVER, NEIGHBORS } from "./sample";

function Chat() {
  return (
    <div className="flex h-full flex-col px-3 pt-14">
      <p className="px-1 text-[20px] font-semibold tracking-tight text-ink">Volleyball pickup</p>
      <p className="flex items-center gap-1.5 px-1 pb-3 text-[12px] text-ink-3"><Eye className="size-3.5" aria-hidden />Guardians can see this chat</p>
      <div className="grid gap-2">
        <p className="mx-auto rounded-full bg-ink/[0.05] px-3 py-1 text-[11px] text-ink-3">Mrs. Patel confirmed the ride</p>
        <div className="flex items-end gap-2"><Avatar user={DRIVER} size="xs" /><p className="max-w-[80%] rounded-[16px] rounded-bl-[6px] bg-white px-3 py-2 text-[13px] text-ink ring-1 ring-line">Leaving now, see you at the gym doors.</p></div>
        <p className="ml-auto max-w-[80%] rounded-[16px] rounded-br-[6px] bg-aegean px-3 py-2 text-[13px] text-white">I&apos;m ready!</p>
        <div className="flex items-end gap-2"><Avatar user={DRIVER} size="xs" /><p className="max-w-[80%] rounded-[16px] rounded-bl-[6px] bg-white px-3 py-2 text-[13px] text-ink ring-1 ring-line">Pearl white Odyssey, KAI 137 👋</p></div>
      </div>
      <div className="mt-auto mb-8 flex gap-1.5 overflow-hidden">
        {["Running late", "Where are you?", "Thanks!"].map((t) => <span key={t} className="whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-ink ring-1 ring-line">{t}</span>)}
      </div>
    </div>
  );
}

function Arrived() {
  return (
    <div className="px-3 pt-14">
      <p className="px-1 font-display text-[26px] leading-tight text-ink">Good evening, Theo</p>
      <div className="glass-aegean mt-4 overflow-hidden rounded-[26px]">
        <SkyArcs />
        <div className="relative z-[2] p-4">
          <p className="text-[12px] font-medium text-white/75">Your ride is here</p>
          <p className="mt-2 font-display text-[26px] leading-tight text-white">Head to the gym doors</p>
          <div className="mt-4 flex items-center justify-between rounded-[16px] bg-white/10 p-3 ring-1 ring-inset ring-white/15">
            <div><p className="text-[11px] text-white/65">Look for</p><p className="text-[14px] font-semibold text-white">{CAR.color} {CAR.make}</p></div>
            <span className="rounded-[7px] bg-white px-2 py-1 font-mono text-[12px] font-bold tracking-[0.12em] text-ink">{CAR.plate}</span>
          </div>
        </div>
      </div>
      <div className="card mt-3 flex items-center gap-3 rounded-[20px] p-3">
        <Avatar user={DRIVER} size="md" status="live" />
        <div><p className="text-[14px] font-semibold text-ink">Mrs. Patel</p><p className="flex items-center gap-1 text-[12px] text-ink-3"><MapPin className="size-3" aria-hidden />Stevenson Fieldhouse</p></div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {NEIGHBORS.slice(0, 3).map((u) => <div key={u.firstName} className="card grid place-items-center gap-1 rounded-[16px] py-3"><Avatar user={u} size="sm" /><span className="text-[11px] text-ink-3">{u.firstName}</span></div>)}
      </div>
    </div>
  );
}

const SLIDES: { title: string; body: string; screen: ReactNode }[] = [
  { title: "Circles near you", body: "Ranked by route overlap", screen: <Screen step="discover" /> },
  { title: "One-tap assignments", body: "Fair, weekly, confirmed", screen: <Screen step="coordinate" /> },
  { title: "Live ride", body: "ETA you can trust at a glance", screen: <RideScreen frame={FRAMES[6]} loop={0} className="pt-11" mapClass="h-[260px]" /> },
  { title: "Student arrival", body: "Exactly where to go", screen: <Arrived /> },
  { title: "Ride chat", body: "Guardian-visible by design", screen: <Chat /> },
];

/** Curved 3D product carousel (21st.dev "focus carousel" pattern). Auto-advances in view; click or arrows to steer. */
export default function Showcase() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20%" });
  const reduce = useReducedMotion();
  const [i, setI] = useState(2);
  const [hold, setHold] = useState(false);
  const n = SLIDES.length;

  useEffect(() => {
    if (!inView || hold || reduce) return;
    const id = setInterval(() => setI((v) => (v + 1) % n), 3600);
    return () => clearInterval(id);
  }, [inView, hold, reduce, n]);

  const go = (d: number) => { setHold(true); setI((v) => (v + d + n) % n); };

  return (
    <section className="relative overflow-hidden pb-28 pt-8 @5xl:pb-36" aria-roledescription="carousel" aria-label="Kairos screens">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/3 -z-10 h-[520px] bg-[radial-gradient(50%_50%_at_50%_50%,rgb(127_178_214/0.3),transparent_70%)]" />
      <Reveal className="mx-auto max-w-[44rem] px-5 text-center">
        <h2 className={h2}>Every screen, <span className="italic text-aegean">built for the moment.</span></h2>
        <p className="mx-auto mt-4 max-w-[30rem] text-[18px] leading-relaxed text-ink-2">Five moments from a real Kairos week. Click any phone to bring it forward.</p>
      </Reveal>

      <div ref={ref} className="relative mx-auto mt-14 h-[600px] max-w-[1400px] [perspective:1600px] @5xl:h-[680px]">
        {SLIDES.map((sl, k) => {
          let off = k - i;
          if (off > n / 2) off -= n;
          if (off < -n / 2) off += n;
          const a = Math.abs(off);
          return (
            <motion.button
              key={sl.title} type="button" aria-label={`Show ${sl.title}`} aria-current={off === 0}
              onClick={() => { setHold(true); setI(k); }}
              className="absolute left-1/2 top-0 origin-center"
              initial={false}
              animate={{ x: `calc(-50% + ${off * 270}px)`, z: -a * 220, rotateY: off * -24, opacity: a > 2 ? 0 : 1 - a * 0.18, scale: off === 0 ? 1 : 0.92 }}
              transition={{ duration: 0.9, ease: EASE }}
              style={{ zIndex: 10 - a, transformStyle: "preserve-3d" }}
            >
              <div className={cx("transition-[filter] duration-700", off === 0 ? "" : "saturate-[0.85] brightness-[0.98]")}>
                <Phone className="w-[262px] @5xl:w-[296px]"><div className="pointer-events-none">{sl.screen}</div></Phone>
              </div>
              <div className={cx("mt-5 text-center transition-opacity duration-500", off === 0 ? "opacity-100" : "opacity-0")}>
                <p className="font-display text-[22px] text-ink">{sl.title}</p>
                <p className="text-[14px] text-ink-3">{sl.body}</p>
              </div>
            </motion.button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-center gap-3">
        <button type="button" onClick={() => go(-1)} aria-label="Previous screen" className="glass grid size-12 place-items-center rounded-full text-ink transition-transform hover:-translate-x-0.5"><ChevronLeft className="size-5" aria-hidden /></button>
        <div className="flex gap-1.5">
          {SLIDES.map((sl, k) => <button key={sl.title} type="button" aria-label={sl.title} onClick={() => { setHold(true); setI(k); }} className={cx("h-1.5 rounded-full transition-all duration-500", k === i ? "w-8 bg-aegean" : "w-1.5 bg-ink/20 hover:bg-ink/40")} />)}
        </div>
        <button type="button" onClick={() => go(1)} aria-label="Next screen" className="glass grid size-12 place-items-center rounded-full text-ink transition-transform hover:translate-x-0.5"><ChevronRight className="size-5" aria-hidden /></button>
      </div>
    </section>
  );
}
