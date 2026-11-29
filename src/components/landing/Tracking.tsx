"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import EtaHero from "@/components/ride/EtaHero";
import RideTimeline from "@/components/ride/RideTimeline";
import Chip from "@/components/ui/Chip";
import { cx } from "@/components/ui/cx";
import type { RideStatus } from "@/lib/types";
import { FRAMES, MapShot } from "./RideScreen";
import { EASE, Reveal, Wrap, h2 } from "./bits";

const STAGES: { status: RideStatus; label: string; note: string; time: string; f: number }[] = [
  { status: "departed", label: "Departed", note: "Mrs. Patel left home", time: "5:24 PM", f: 3 },
  { status: "approaching", label: "Arriving", note: "Arriving at pickup in 3 min", time: "5:31 PM", f: 7 },
  { status: "picked_up", label: "Picked up", note: "Theo is in the car", time: "5:34 PM", f: 11 },
  { status: "in_transit", label: "In transit", note: "Heading to Stevenson High", time: "5:40 PM", f: 20 },
  { status: "dropped_off", label: "Dropped off", note: "Theo arrived at school", time: "5:49 PM", f: 30 },
];

/** Section 5 — scripted live ride with a stage timeline and the notifications guardians receive. */
export default function Tracking() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-15% 0px" });
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(true);
  const [at, setAt] = useState(1);
  useEffect(() => {
    if (!inView || !playing || reduce) return;
    const id = setInterval(() => setAt((i) => (i + 1) % STAGES.length), 2800);
    return () => clearInterval(id);
  }, [inView, playing, reduce]);
  const stage = STAGES[at];
  const frame = FRAMES[stage.f];
  const times: Partial<Record<RideStatus, string>> = {};
  STAGES.forEach((s, i) => { if (i <= at) times[s.status] = s.time; });
  if (at >= 1) times.confirmed = "5:20 PM";
  times.scheduled = "3:02 PM";
  const notes = STAGES.slice(0, at + 1).reverse().slice(0, 3);

  return (
    <Wrap id="track" className="pb-24 @5xl:pb-36">
      <Reveal className="max-w-[40rem]">
        <h2 className={h2}>Know where the ride is without asking.</h2>
        <p className="mt-5 max-w-[34rem] text-[17px] leading-relaxed text-ink-2">
          A live map, a plain-language ETA, and a timeline from departure to drop-off. Guardians get a note at every step, so a
          quiet phone means everything is on schedule.
        </p>
      </Reveal>

      <Reveal delay={0.05} className="mt-12">
        <div ref={ref} className="card grid overflow-hidden @5xl:grid-cols-[1.35fr_1fr]">
          <div className="relative h-[420px] @5xl:h-auto @5xl:min-h-[560px]">
            <AnimatePresence initial={false}>
              <motion.div key={stage.status} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: EASE }}>
                <MapShot src={`/landing/track-${stage.status}.png`} alt={`Map: ride stage ${stage.label}`} className="h-full" />
              </motion.div>
            </AnimatePresence>
            <div className="absolute inset-x-3 bottom-3 z-[2] @3xl:right-auto @3xl:w-[340px]">
              <EtaHero tone="aegean" minutes={frame.minutes} arrivalLabel={frame.arrival} label={frame.label} status={frame.status} progress={frame.p} />
            </div>
          </div>

          <div className="flex flex-col gap-6 p-5 @3xl:p-7">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[17px] font-semibold text-ink">Tuesday · FBLA drop-off</p>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? "Pause demo" : "Play demo"}
                className="grid size-11 place-items-center rounded-full border border-line-2 bg-white text-ink-2 transition-colors hover:bg-marble"
              >
                {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
              </button>
            </div>

            <RideTimeline status={frame.status} times={times} className="[&_li]:pb-3.5" />

            <div className="flex flex-wrap gap-2" role="group" aria-label="Jump to a stage">
              {STAGES.map((s, i) => (
                <Chip key={s.status} selected={at === i} onClick={() => { setPlaying(false); setAt(i); }} className="min-h-11 px-3.5 text-[14px]">
                  {s.label}
                </Chip>
              ))}
            </div>

            <div className="border-t border-line pt-4">
              <p className="text-[13px] font-medium text-ink-3">What guardians see</p>
              <ul className="mt-2 grid gap-1.5" aria-live="off">
                <AnimatePresence initial={false}>
                  {notes.map((n, i) => (
                    <motion.li
                      key={n.status} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1 - i * 0.3, y: 0 }} exit={{ opacity: 0 }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className={cx("flex items-baseline justify-between gap-3 text-[14px]", i === 0 ? "font-medium text-ink" : "text-ink-2")}
                    >
                      <span>{n.note}</span>
                      <span className="shrink-0 text-[12px] text-ink-3 tnum">{n.time}</span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          </div>
        </div>
      </Reveal>
    </Wrap>
  );
}
