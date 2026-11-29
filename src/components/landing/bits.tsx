"use client";
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { motion, useMotionValue, useSpring } from "motion/react";
import { cx } from "@/components/ui/cx";

export const EASE = [0.16, 1, 0.3, 1] as const;

/** Drifting light: Aegean, glacier and champagne blooms. Purely decorative, sits behind a section. */
export function Aurora({ className, gold = true }: { className?: string; gold?: boolean }) {
  const blob = "absolute rounded-full blur-[70px] will-change-transform";
  return (
    <div aria-hidden className={cx("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}>
      <motion.div className={cx(blob, "left-[-10%] top-[-20%] h-[60%] w-[55%] bg-[#bfdcf3]")} animate={{ x: [0, 80, 0], y: [0, 40, 0] }} transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }} />
      <motion.div className={cx(blob, "right-[-12%] top-[5%] h-[55%] w-[45%] bg-[#7fb2d6]/45")} animate={{ x: [0, -70, 0], y: [0, 60, 0] }} transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }} />
      {gold && <motion.div className={cx(blob, "bottom-[-10%] left-[30%] h-[45%] w-[40%] bg-[#f1dcb0]/70")} animate={{ x: [0, 60, -40, 0], y: [0, -40, 0] }} transition={{ duration: 30, repeat: Infinity, ease: "easeInOut" }} />}
      {/* fine dot grid that fades out toward the edges */}
      <div className="absolute inset-0 opacity-[0.35] [background-image:radial-gradient(rgb(11_79_124/0.22)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(60%_55%_at_50%_40%,#000,transparent)]" />
    </div>
  );
}

/** Sundial: concentric arcs + 60 ticks + an orbiting gold "moment". Kairos = the right moment. */
export function Dial({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cx("pointer-events-none", className)}>
      <motion.svg viewBox="0 0 800 800" className="size-full" animate={{ rotate: 360 }} transition={{ duration: 240, repeat: Infinity, ease: "linear" }}>
        <defs>
          <radialGradient id="dial-fade" cx="50%" cy="50%" r="50%"><stop offset="55%" stopColor="#fff" /><stop offset="100%" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <mask id="dial-mask"><rect width="800" height="800" fill="url(#dial-fade)" /></mask>
        </defs>
        <g mask="url(#dial-mask)" fill="none">
          {[380, 300, 228, 160].map((r, i) => (
            <circle key={r} cx="400" cy="400" r={r} stroke={i % 2 ? "#0b4f7c" : "#d4af6a"} strokeOpacity={i % 2 ? 0.1 : 0.45} strokeWidth={i ? 1 : 1.5} />
          ))}
          {Array.from({ length: 60 }, (_, i) => {
            const a = (i / 60) * Math.PI * 2, long = i % 5 === 0, r1 = 380, r2 = long ? 352 : 366;
            const f = (v: number) => Math.round(v * 100) / 100; // identical on server + client
            return <line key={i} x1={f(400 + Math.cos(a) * r1)} y1={f(400 + Math.sin(a) * r1)} x2={f(400 + Math.cos(a) * r2)} y2={f(400 + Math.sin(a) * r2)} stroke="#d4af6a" strokeOpacity={long ? 0.7 : 0.35} strokeWidth={long ? 1.6 : 1} strokeLinecap="round" />;
          })}
        </g>
      </motion.svg>
      <motion.div className="absolute inset-0" animate={{ rotate: -360 }} transition={{ duration: 40, repeat: Infinity, ease: "linear" }}>
        <span className="absolute left-1/2 top-[11.5%] size-3 -translate-x-1/2 rounded-full bg-gold shadow-[0_0_0_6px_rgb(212_175_106/0.18),0_0_24px_4px_rgb(212_175_106/0.6)]" />
      </motion.div>
    </div>
  );
}

/** Words rise out of a soft blur, one after another. */
export function WordsReveal({ text, className, delay = 0, wordClass }: { text: string; className?: string; delay?: number; wordClass?: string }) {
  return (
    <span className={className}>
      {text.split(" ").map((w, i) => (
        <motion.span
          key={i} className={cx("inline-block whitespace-pre", wordClass)}
          initial={{ opacity: 0, y: "0.35em", filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.07 }}
        >
          {w}{" "}
        </motion.span>
      ))}
    </span>
  );
}

/** Element drifts toward the cursor while hovered. */
export function Magnetic({ children, strength = 0.25, className }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 });
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 });
  const move = (e: PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || e.pointerType !== "mouse") return;
    x.set((e.clientX - r.left - r.width / 2) * strength);
    y.set((e.clientY - r.top - r.height / 2) * strength);
  };
  return (
    <motion.div ref={ref} style={{ x, y }} onPointerMove={move} onPointerLeave={() => { x.set(0); y.set(0); }} className={cx("inline-block", className)}>
      {children}
    </motion.div>
  );
}

/** Card with a cursor-following light. */
export function Spotlight({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    ref.current!.style.setProperty("--mx", `${e.clientX - r.left}px`);
    ref.current!.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <div
      ref={ref} onPointerMove={move}
      className={cx(
        "card group/spot relative overflow-hidden transition-[transform,box-shadow] duration-500 [transition-timing-function:var(--ease-out-expo)] hover:-translate-y-1 hover:shadow-lift",
        "before:pointer-events-none before:absolute before:inset-0 before:z-0 before:opacity-0 before:transition-opacity before:duration-500 hover:before:opacity-100",
        "before:bg-[radial-gradient(420px_circle_at_var(--mx,50%)_var(--my,50%),rgb(127_178_214/0.22),rgb(212_175_106/0.08)_40%,transparent_70%)]",
        className,
      )}
    >
      <div className="relative z-[1] h-full">{children}</div>
    </div>
  );
}

/** Scroll-in lift. Content is fully visible at all times (translate only) so a failed observer never hides anything. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ y: 22 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.55, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** True once the page has scrolled past `th` px. Listens to window and to #app-scroll (preview mode scrolls that instead). */
export function useScrolled(th = 16) {
  const [s, setS] = useState(false);
  useEffect(() => {
    const el = document.getElementById("app-scroll");
    const on = () => setS(Math.max(window.scrollY, el?.scrollTop ?? 0) > th);
    window.addEventListener("scroll", on, { passive: true });
    el?.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      el?.removeEventListener("scroll", on);
    };
  }, [th]);
  return s;
}

/** Smooth in-page anchor (works for window or #app-scroll scrolling). */
export function scrollToId(e: MouseEvent, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: rm ? "auto" : "smooth", block: "start" });
}

const PILL = "inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.97]";
const TONES = {
  light: "bg-white text-aegean shadow-[0_1px_2px_rgb(9_40_62/0.2),0_8px_24px_-8px_rgb(9_40_62/0.4)] hover:bg-glacier",
  onDark: "bg-white/10 text-white ring-1 ring-inset ring-white/25 hover:bg-white/[0.18]",
  solid: "shine relative bg-[linear-gradient(180deg,#1b6699,#0b4f7c_55%,#0a4570)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_1px_2px_rgb(9_40_62/0.3),0_12px_28px_-10px_rgb(11_79_124/0.7)] hover:brightness-110",
  quiet: "border border-line-2 bg-white text-ink hover:bg-marble",
  glass: "glass text-ink hover:brightness-[1.03]",
  liquid: "liquid text-ink duration-300 hover:scale-[1.04]",
  "liquid-aegean": "liquid liquid-aegean duration-300 hover:scale-[1.04]",
} as const;

export function LinkPill({
  href, tone = "solid", children, onClick, className,
}: { href: string; tone?: keyof typeof TONES; children: ReactNode; onClick?: (e: MouseEvent) => void; className?: string }) {
  return (
    <Link href={href} onClick={onClick} className={cx(PILL, TONES[tone], className)}>
      {children}
    </Link>
  );
}

/** Concentric champagne arches — the brand motif as an atmospheric backdrop. */
export function ArchArcs({ className, strong }: { className?: string; strong?: boolean }) {
  return (
    <svg viewBox="0 0 600 310" fill="none" className={className} aria-hidden>
      {[290, 238, 188, 140, 94].map((r, i) => (
        <path
          key={r}
          d={`M${300 - r} 310A${r} ${r} 0 0 1 ${300 + r} 310`}
          stroke="var(--color-gold)"
          strokeOpacity={(strong ? 0.75 : 0.5) - i * 0.09}
          strokeWidth={i === 0 ? 1.6 : 1}
        />
      ))}
    </svg>
  );
}

/** Narrow centred container shared by sections. */
export function Wrap({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx("scroll-mt-24 px-5 @3xl:px-8", className)}>
      <div className="mx-auto max-w-[1120px]">{children}</div>
    </section>
  );
}

export const h2 = "font-display text-[clamp(2rem,3.6cqi,3.25rem)] font-normal leading-[1.06] tracking-[-0.02em]";
