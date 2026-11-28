"use client";
import { useEffect, useRef } from "react";
import { animate, useInView } from "motion/react";

/** Counts up to `value` once it scrolls into view (21st.dev / Magic UI "number ticker" pattern). */
export default function NumberTicker({ value, prefix = "", className }: { value: number; prefix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  useEffect(() => {
    const el = ref.current;
    if (!el || !seen) return;
    const c = animate(0, value, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => { el.textContent = `${prefix}${Math.round(v)}`; } });
    return () => c.stop();
  }, [seen, value, prefix]);
  return <span ref={ref} className={className}>{prefix}{value}</span>;
}
