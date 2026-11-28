"use client";
import { useState } from "react";
import { motion } from "motion/react";
import MockMap from "@/components/map/MockMap";
import { AvatarStack } from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";
import { routeBetween } from "@/lib/geo";
import { CIRCLES, NEIGHBORS, YOU, type SampleCircle } from "./sample";
import { Reveal, Wrap, h2 } from "./bits";

export function CircleRow({ c, rank, selected, onSelect, compact }: { c: SampleCircle; rank: number; selected?: boolean; onSelect?: () => void; compact?: boolean }) {
  const body = (
    <>
      <span className={cx("grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-semibold tnum", selected ? "bg-aegean text-white" : "bg-ink/[0.06] text-ink-2")}>{rank}</span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[16px] font-semibold text-ink">{c.name}</span>
        <span className="mt-0.5 block truncate text-[13px] text-ink-3">
          {c.hood} · {c.mi} mi away{compact ? "" : ` · ${c.days}`}
        </span>
        <span className="mt-2 flex items-center gap-2">
          <span className="relative h-1.5 w-24 overflow-hidden rounded-full bg-ink/[0.08]" aria-hidden>
            <motion.span
              className="absolute inset-y-0 left-0 rounded-full bg-aegean"
              initial={false} animate={{ width: `${c.overlap * 100}%` }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            />
          </span>
          <span className="text-[12px] text-ink-2 tnum">{Math.round(c.overlap * 100)}% route overlap</span>
        </span>
      </span>
      {!compact && (
        <span className="hidden shrink-0 flex-col items-end gap-1 @xl:flex">
          <AvatarStack users={NEIGHBORS.slice(0, c.members)} size="xs" />
          <span className="text-[12px] text-ink-3 tnum">{c.members} of {c.capacity} families</span>
        </span>
      )}
    </>
  );
  const cls = cx("flex w-full items-center gap-3.5 px-4 py-4 transition-colors", selected ? "bg-glacier/70" : "hover:bg-marble");
  return onSelect ? (
    <button type="button" aria-pressed={selected} onClick={onSelect} className={cls}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Section 3 — ranked nearby circles beside a map that follows the selection. */
export default function Discovery() {
  const [sel, setSel] = useState(CIRCLES[0].id);
  const cur = CIRCLES.find((c) => c.id === sel) ?? CIRCLES[0];
  return (
    <Wrap className="pb-24 @5xl:pb-36">
      <Reveal className="max-w-[40rem]">
        <h2 className={h2}>Find circles that already drive your way.</h2>
        <p className="mt-5 max-w-[34rem] text-[17px] leading-relaxed text-ink-2">
          Kairos ranks nearby circles for your child&apos;s activity by distance and how much of the route you already share.
          You see neighborhoods and rough distance, never anyone&apos;s address.
        </p>
      </Reveal>

      <Reveal delay={0.05} className="mt-12">
        <div className="card grid overflow-hidden @5xl:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="px-4 pb-1 pt-5 text-[13px] font-medium text-ink-3">FBLA circles near Lincolnshire</p>
            <ul className="divide-y divide-line">
              {CIRCLES.map((c, i) => (
                <li key={c.id}>
                  <CircleRow c={c} rank={i + 1} selected={c.id === sel} onSelect={() => setSel(c.id)} />
                </li>
              ))}
            </ul>
            <p className="px-4 py-4 text-[13px] leading-relaxed text-ink-3">
              Request to join and existing member families vote. Nobody is added without approval.
            </p>
          </div>
          <MockMap
            className="h-[340px] @5xl:h-auto @5xl:min-h-[420px]"
            routes={[{ points: routeBetween(YOU, cur.point) }]}
            markers={[
              { id: "you", point: YOU, kind: "home", label: "Your area" },
              ...CIRCLES.map((c) => ({ id: c.id, point: c.point, kind: "activity" as const, label: c.id === sel ? c.hood : undefined })),
            ]}
            selectedId={sel}
            onMarkerSelect={(id) => id !== "you" && setSel(id)}
            fit={[YOU, ...CIRCLES.map((c) => c.point)]}
            fitPadding={56}
          />
        </div>
      </Reveal>
    </Wrap>
  );
}
