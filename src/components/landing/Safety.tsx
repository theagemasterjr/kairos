"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import { Check, Eye, Info, LockKeyhole, MessagesSquare, ShieldCheck, UserCheck, X } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";
import { EASE, Reveal, Spotlight, Wrap, h2 } from "./bits";
import { NEIGHBORS } from "./sample";

const ic = "grid size-10 place-items-center rounded-full bg-glacier text-aegean";

/** Votes tick in one by one once the tile is on screen. */
function Votes() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-20%" });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen) return;
    const id = setInterval(() => setN((v) => (v >= 3 ? v : v + 1)), 700);
    return () => clearInterval(id);
  }, [seen]);
  return (
    <div ref={ref} className="glass-strong mt-6 rounded-[22px] p-4">
      <p className="text-[14px] font-semibold text-ink">The Okafor family asked to join</p>
      <p className="text-[13px] text-ink-3">Lincolnshire FBLA</p>
      <div className="mt-4 flex items-center gap-3">
        {NEIGHBORS.slice(0, 3).map((u, i) => (
          <div key={u.firstName} className="relative">
            <Avatar user={u} size="sm" />
            <motion.span
              initial={false} animate={{ scale: i < n ? 1 : 0, opacity: i < n ? 1 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-ok text-white ring-2 ring-white"
            >
              <Check className="size-2.5" strokeWidth={3} aria-hidden />
            </motion.span>
          </div>
        ))}
        <motion.span
          initial={false} animate={{ opacity: n >= 3 ? 1 : 0.5 }}
          className={cx("ml-auto rounded-full px-3 py-1 text-[12px] font-semibold", n >= 3 ? "bg-ok-100 text-ok" : "bg-warn-100 text-warn")}
        >
          {n >= 3 ? "Approved" : `${n} of 3 approved`}
        </motion.span>
      </div>
    </div>
  );
}

function Drivers() {
  const [off, setOff] = useState(false);
  return (
    <ul className="mt-6 grid gap-2">
      {NEIGHBORS.slice(0, 3).map((u, i) => {
        const blocked = i === 2 && off;
        return (
          <li key={u.firstName} className="flex items-center gap-3 rounded-[16px] bg-white/70 px-3 py-2 ring-1 ring-line">
            <Avatar user={u} size="xs" />
            <span className={cx("flex-1 text-[14px] font-medium transition-colors", blocked ? "text-ink-3 line-through" : "text-ink")}>{u.firstName} {u.lastName}</span>
            {i === 2 ? (
              <button type="button" onClick={() => setOff((v) => !v)} className={cx("grid size-7 place-items-center rounded-full transition-colors", blocked ? "bg-danger-100 text-danger" : "bg-ok-100 text-ok")} aria-label={blocked ? "Allow driver" : "Block driver"}>
                {blocked ? <X className="size-3.5" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
              </button>
            ) : (
              <span className="grid size-7 place-items-center rounded-full bg-ok-100 text-ok"><Check className="size-3.5" aria-hidden /></span>
            )}
          </li>
        );
      })}
      <li className="px-1 text-[12px] text-ink-3">Tap the last driver to change your mind.</li>
    </ul>
  );
}

function Window() {
  return (
    <div className="mt-8" role="img" aria-label="Location is shared from departure to drop-off only">
      <div className="relative flex items-center">
        <span className="z-[1] size-3.5 rounded-full border-2 border-aegean bg-white" />
        <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-aegean/15">
          <motion.span className="absolute inset-y-0 left-0 rounded-full bg-[linear-gradient(90deg,#7fb2d6,#0b4f7c)]" initial={{ width: "0%" }} whileInView={{ width: "100%" }} viewport={{ once: true }} transition={{ duration: 2.4, ease: EASE }} />
        </span>
        <span className="z-[1] size-3.5 rounded-[5px] bg-gold" />
        <span className="h-0 flex-1 border-t-2 border-dashed border-ink/15" />
        <LockKeyhole className="size-4 text-ink-3" aria-hidden />
      </div>
      <div className="mt-3 flex justify-between text-[13px] text-ink-2">
        <span>Departs</span><span>Dropped off</span><span className="text-ink-3">Sharing ends</span>
      </div>
    </div>
  );
}

function Chat() {
  return (
    <div className="mt-6 grid gap-2">
      <p className="w-fit max-w-[85%] rounded-[16px] rounded-bl-[6px] bg-white px-3 py-2 text-[13px] text-ink ring-1 ring-line">Here! Silver Odyssey by the gym doors.</p>
      <p className="ml-auto w-fit max-w-[85%] rounded-[16px] rounded-br-[6px] bg-aegean px-3 py-2 text-[13px] text-white">Coming out now 👋</p>
      <p className="mt-1 flex items-center gap-1.5 text-[12px] text-ink-3"><Eye className="size-3.5" aria-hidden />Theo&apos;s guardians can see this conversation</p>
    </div>
  );
}

export default function Safety() {
  return (
    <Wrap id="safety" className="pb-24 pt-8 @5xl:pb-36">
      <Reveal className="max-w-[44rem]">
        <h2 className={h2}>Trust, designed in. <span className="italic text-aegean">Not bolted on.</span></h2>
        <p className="mt-5 max-w-[34rem] text-[18px] leading-relaxed text-ink-2">Every control stays with the family. Hover the tiles, they&apos;re live.</p>
      </Reveal>

      <div className="mt-12 grid gap-4 @3xl:grid-cols-6">
        <Reveal className="@3xl:col-span-4">
          <Spotlight className="h-full rounded-[28px] p-6 @3xl:p-8">
            <span className={ic}><ShieldCheck className="size-5" aria-hidden /></span>
            <p className="mt-5 font-display text-[28px] leading-tight text-ink">Families approve every member</p>
            <p className="mt-2 max-w-[30rem] text-[16px] leading-relaxed text-ink-2">A family joins a circle only after the families already in it say yes.</p>
            <div className="max-w-[420px]"><Votes /></div>
          </Spotlight>
        </Reveal>
        <Reveal delay={0.05} className="@3xl:col-span-2">
          <Spotlight className="h-full rounded-[28px] p-6">
            <span className={ic}><UserCheck className="size-5" aria-hidden /></span>
            <p className="mt-5 font-display text-[24px] leading-tight text-ink">Drivers you approve</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">Students can flag a driver, and they&apos;re never paired again.</p>
            <Drivers />
          </Spotlight>
        </Reveal>
        <Reveal delay={0.05} className="@3xl:col-span-3">
          <Spotlight className="h-full rounded-[28px] p-6 @3xl:p-8">
            <span className={ic}><LockKeyhole className="size-5" aria-hidden /></span>
            <p className="mt-5 font-display text-[26px] leading-tight text-ink">Location only during the ride</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">Live location starts at departure and ends at drop-off. Discovery never shows a home address.</p>
            <Window />
          </Spotlight>
        </Reveal>
        <Reveal delay={0.1} className="@3xl:col-span-3">
          <Spotlight className="h-full rounded-[28px] p-6 @3xl:p-8">
            <span className={ic}><MessagesSquare className="size-5" aria-hidden /></span>
            <p className="mt-5 font-display text-[26px] leading-tight text-ink">Messages guardians can see</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">Ride chats always include the student&apos;s guardians.</p>
            <Chat />
          </Spotlight>
        </Reveal>
        <Reveal delay={0.1} className="@3xl:col-span-6">
          <div className="flex gap-3 rounded-[24px] bg-gold-100/80 p-5 ring-1 ring-inset ring-gold/30">
            <Info className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden />
            <p className="text-[15px] leading-relaxed text-ink-2">
              <span className="font-semibold text-ink">What Kairos doesn&apos;t do yet.</span> Identity verification and background checks are future integrations.
              Today Kairos doesn&apos;t verify drivers or guarantee anyone&apos;s safety. You decide who you trust, and the tools keep those decisions in your hands.
            </p>
          </div>
        </Reveal>
      </div>
    </Wrap>
  );
}
