const ITEMS = ["FBLA", "Debate", "Volleyball", "Robotics", "Youth Orchestra", "Swim team", "Model UN", "Theater", "Soccer", "Chess club", "Science Olympiad", "Jazz band", "Cross country", "Mock trial"];

/** Endless ribbon of the activities Kairos carpools to. Pure CSS animation, pauses on hover. */
export default function Marquee() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <section aria-label="Activities families carpool to" className="relative py-10 @5xl:py-14">
      <p className="mb-6 text-center text-[14px] text-ink-3">One calm plan for every practice, rehearsal and meet</p>
      <div className="group overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <div className="flex w-max animate-[kx-marquee_48s_linear_infinite] items-center gap-10 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
          {row.map((t, i) => (
            <span key={i} className="flex items-center gap-10 whitespace-nowrap font-display text-[clamp(1.75rem,3.4cqi,2.75rem)] italic text-ink/80">
              {t}
              <span aria-hidden className="size-2 rounded-full bg-gold/80 not-italic" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
