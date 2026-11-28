"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import Toggle from "@/components/ui/Toggle";
import StatusPill from "@/components/ui/StatusPill";
import Avatar from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";
import { ArchArcs, EASE, Reveal, h2 } from "./bits";
import { NEIGHBORS } from "./sample";

const SLOTS = [
  { id: "tue", day: "Tuesday", what: "FBLA · drop-off", time: "3:15 PM" },
  { id: "wed", day: "Wednesday", what: "Debate · pickup", time: "5:30 PM" },
  { id: "thu", day: "Thursday", what: "FBLA · drop-off", time: "3:15 PM" },
  { id: "fri", day: "Friday", what: "Volleyball · pickup", time: "6:00 PM" },
];

/** Section 4 — availability toggles produce an assignment you can confirm. */
export default function Scheduling() {
  const [on, setOn] = useState<Record<string, boolean>>({ tue: true, wed: false, thu: true, fri: false });
  const [done, setDone] = useState<Record<string, boolean>>({});
  const slot = SLOTS.find((s) => on[s.id]);
  const confirmed = !!slot && done[slot.id];

  return (
    <section id="schedule" className="scroll-mt-4 px-3 pb-24 @3xl:px-5 @5xl:pb-36">
      <div className="relative isolate overflow-hidden rounded-[32px] bg-[linear-gradient(160deg,#eaf4ff_0%,#f8f7f4_55%,#f6eedd_100%)] text-ink ring-1 ring-inset ring-white @3xl:rounded-[44px]">
        <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(50% 60% at 100% 0%, rgb(127 178 214 / 0.4), transparent 70%), radial-gradient(40% 50% at 0% 100%, rgb(212 175 106 / 0.25), transparent 70%)" }} />
        <ArchArcs className="pointer-events-none absolute -bottom-10 right-[-120px] -z-10 w-[760px] max-w-none opacity-80" />
        <div className="mx-auto grid max-w-[1120px] gap-12 px-5 py-16 @3xl:px-8 @5xl:grid-cols-[0.9fr_1fr] @5xl:items-center @5xl:gap-20 @5xl:py-24">
          <Reveal>
            <h2 className={h2}>Say when you can drive. <span className="italic text-aegean">Kairos does the rest.</span></h2>
            <p className="mt-5 max-w-[32rem] text-[17px] leading-relaxed text-ink-2">
              Each week, mark the rides you could take. Kairos spreads the driving fairly across your circle, respects every student&apos;s
              comfort settings, and sends one clear assignment to confirm.
            </p>
            <p className="mt-4 text-[14px] text-ink-3">Try it: flip a day and watch your assignment change.</p>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="grid gap-4 @3xl:grid-cols-2 @3xl:items-start">
              <div className="glass-strong rounded-[26px] p-2 text-ink">
                <p className="px-3 pb-1 pt-3 text-[13px] font-medium text-ink-3">I can drive</p>
                <ul className="divide-y divide-line">
                  {SLOTS.map((s) => (
                    <li key={s.id} className="flex items-center gap-2 py-1 pl-3 pr-1">
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-medium">{s.day}</p>
                        <p className="truncate text-[13px] text-ink-3 tnum">{s.what} · {s.time}</p>
                      </div>
                      <Toggle checked={!!on[s.id]} onChange={(v) => setOn((o) => ({ ...o, [s.id]: v }))} label={`I can drive ${s.day} ${s.what}`} />
                    </li>
                  ))}
                </ul>
              </div>

              <div className="card min-h-[15rem] rounded-[26px] p-5 text-ink shadow-lift">
                <AnimatePresence mode="wait" initial={false}>
                  {slot ? (
                    <motion.div key={slot.id + String(confirmed)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: EASE }}>
                      <div className="flex items-center justify-between">
                        <p className="text-[13px] text-ink-3">{confirmed ? "You're all set" : "New assignment"}</p>
                        <StatusPill status={confirmed ? "confirmed" : "scheduled"} />
                      </div>
                      <p className="mt-3 text-[21px] font-semibold leading-snug tracking-tight">
                        You&apos;re driving {slot.day}&apos;s {slot.what.split(" · ")[0]} {slot.what.split(" · ")[1]}
                      </p>
                      <p className="mt-1 text-[14px] text-ink-2 tnum">{slot.time} · Stevenson High</p>
                      <div className="mt-4 flex items-center gap-2">
                        {NEIGHBORS.slice(0, 2).map((u) => <Avatar key={u.firstName} user={u} size="xs" />)}
                        <span className="text-[13px] text-ink-3">Your circle sees the plan</span>
                      </div>
                      <button
                        type="button"
                        disabled={confirmed}
                        onClick={() => setDone((d) => ({ ...d, [slot.id]: true }))}
                        className={cx(
                          "mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[15px] font-medium transition-colors",
                          confirmed ? "bg-ok-100 text-ok" : "bg-aegean text-white hover:bg-aegean-700 active:scale-[0.98]",
                        )}
                      >
                        {confirmed ? <><Check className="size-4" aria-hidden /> Confirmed</> : "Confirm"}
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div key="none" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                      <p className="text-[13px] text-ink-3">Nothing assigned</p>
                      <p className="mt-3 text-[19px] font-semibold leading-snug">No rides for you this week.</p>
                      <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Kairos will balance the week across the rest of your circle. Flip a day on to see an assignment.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
