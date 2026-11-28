"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { CalendarDays, Compass, Radio } from "lucide-react";
import StatusPill from "@/components/ui/StatusPill";
import { cx } from "@/components/ui/cx";
import { CircleRow } from "./Circles";
import Phone from "./Phone";
import RideScreen, { useRide } from "./RideScreen";
import { CIRCLES } from "./sample";
import { ArchArcs, EASE, Reveal, h2 } from "./bits";

type Step = "discover" | "coordinate" | "track";
const STEPS: { value: Step; label: string; title: string; body: string }[] = [
  { value: "discover", label: "Discover", title: "Find a circle that fits", body: "Add your child's activities once. Kairos surfaces nearby circles that already drive your direction, ranked by distance and route overlap." },
  { value: "coordinate", label: "Coordinate", title: "Share the driving fairly", body: "Say which days you can drive. Kairos assigns each ride, keeps the load balanced across families, and asks for one tap to confirm." },
  { value: "track", label: "Track", title: "Watch every ride unfold", body: "From departure to drop-off, you and your teen see live status, a clear ETA, and who is in the car. Sharing stops when the ride ends." },
];
const ORDER = STEPS.map((s) => s.value);

export function Screen({ step }: { step: Step }) {
  const { frame, loop } = useRide(step === "track", 5);
  if (step === "track") return <RideScreen frame={frame} loop={loop} className="pt-11" mapClass="h-[260px]" />;
  if (step === "discover") {
    return (
      <div className="px-3 pt-16">
        <p className="px-2 text-[22px] font-semibold tracking-tight text-ink">Circles near you</p>
        <p className="px-2 pb-3 text-[14px] text-ink-3">FBLA · Stevenson High</p>
        <ul className="card divide-y divide-line overflow-hidden">
          {CIRCLES.map((c, i) => <li key={c.id}><CircleRow c={c} rank={i + 1} compact selected={i === 0} /></li>)}
        </ul>
      </div>
    );
  }
  const days = ["M", "T", "W", "T", "F"];
  return (
    <div className="px-3 pt-16">
      <p className="px-2 text-[22px] font-semibold tracking-tight text-ink">This week</p>
      <p className="px-2 pb-4 text-[14px] text-ink-3">Tap the days you can drive</p>
      <div className="flex justify-between px-1">
        {days.map((d, i) => (
          <span key={i} className={cx("grid size-11 place-items-center rounded-full text-[15px] font-medium", i === 1 || i === 3 ? "bg-aegean text-white" : "border border-line-2 bg-white text-ink-2")}>{d}</span>
        ))}
      </div>
      <div className="card mt-6 p-4">
        <div className="flex items-center justify-between">
          <p className="text-[13px] text-ink-3">New assignment</p>
          <StatusPill status="scheduled" />
        </div>
        <p className="mt-3 text-[19px] font-semibold leading-snug text-ink">You&apos;re driving Tuesday&apos;s FBLA drop-off</p>
        <p className="mt-1 text-[14px] text-ink-2">Home → Stevenson High · 3:15 PM</p>
        <div className="mt-4 grid h-11 place-items-center rounded-full bg-aegean text-[15px] font-medium text-white">Confirm</div>
      </div>
    </div>
  );
}

const ICON = { discover: Compass, coordinate: CalendarDays, track: Radio } as const;

/** One scroll "chapter". Reports itself active when it crosses the middle of the viewport. */
function Chapter({ i, step, active, onActive }: { i: number; step: (typeof STEPS)[number]; active: boolean; onActive: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const hit = useInView(ref, { margin: "-45% 0px -45% 0px" });
  useEffect(() => { if (hit) onActive(); }, [hit, onActive]);
  const Icon = ICON[step.value];
  return (
    <div ref={ref} className="flex flex-col justify-center py-10 @5xl:min-h-[calc(var(--app-h)*0.78)] @5xl:py-0">
      <motion.div animate={{ opacity: active ? 1 : 0.28, x: active ? 0 : -6 }} transition={{ duration: 0.5, ease: EASE }}>
        <div className="flex items-center gap-4">
          <span className="font-display text-[56px] italic leading-none text-gold tnum">0{i + 1}</span>
          <span className="grid size-11 place-items-center rounded-full bg-white text-aegean shadow-soft ring-1 ring-line"><Icon className="size-5" aria-hidden /></span>
        </div>
        <p className="mt-5 font-display text-[clamp(1.9rem,3.2cqi,2.75rem)] leading-[1.05] tracking-[-0.02em] text-ink">{step.title}</p>
        <p className="mt-3 max-w-[28rem] text-[17px] leading-relaxed text-ink-2">{step.body}</p>
      </motion.div>
      {/* mobile: each chapter carries its own phone */}
      <div className="mt-8 @5xl:hidden">
        <Phone className="mx-auto w-[280px]"><Screen step={step.value} /></Phone>
      </div>
    </div>
  );
}

export default function HowItWorks() {
  const [step, setStep] = useState<Step>("discover");
  const idx = ORDER.indexOf(step);
  const setters = useMemo(() => ORDER.map((v) => () => setStep(v)), []);

  return (
    <section id="how" className="relative scroll-mt-4 px-5 pb-16 pt-24 @3xl:px-10 @5xl:pb-24">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-full bg-[radial-gradient(60%_40%_at_70%_30%,rgb(234_244_255/0.9),transparent_70%)]" />
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="max-w-[40rem]">
          <h2 className={h2}>Discover. Coordinate. <span className="italic text-aegean">Track.</span></h2>
          <p className="mt-5 text-[18px] leading-relaxed text-ink-2">Three steps, one calm week. Scroll through it.</p>
        </Reveal>

        <div className="mt-6 grid @5xl:grid-cols-[1fr_minmax(0,0.95fr)] @5xl:gap-20">
          <div className="relative @5xl:pl-10">
            {/* progress rail */}
            <div aria-hidden className="absolute bottom-[12%] left-0 top-[12%] hidden w-px bg-line-2 @5xl:block">
              <motion.div className="w-px origin-top bg-[linear-gradient(180deg,#d4af6a,#0b4f7c)]" animate={{ height: `${((idx + 1) / ORDER.length) * 100}%` }} transition={{ duration: 0.6, ease: EASE }} />
            </div>
            {STEPS.map((s, i) => <Chapter key={s.value} i={i} step={s} active={step === s.value} onActive={setters[i]} />)}
          </div>

          <div className="hidden @5xl:block">
            <div className="sticky top-[calc((var(--app-h)-700px)/2)] flex h-[700px] items-center justify-center">
              <div aria-hidden className="absolute size-[560px] rounded-full bg-[radial-gradient(circle,rgb(127_178_214/0.35),transparent_65%)] blur-2xl" />
              <ArchArcs className="absolute -bottom-6 w-[620px] opacity-70" />
              <Phone className="relative w-[318px]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={step} initial={{ opacity: 0, y: 16, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -10, filter: "blur(6px)" }} transition={{ duration: 0.4, ease: EASE }}>
                    <Screen step={step} />
                  </motion.div>
                </AnimatePresence>
              </Phone>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
