import { cx } from "./cx";

type Tone = "ink" | "white";

/** Kairos mark: a geometric K under a thin champagne arch (time / opportunity). Centralised so it is replaceable. */
export function LogoMark({ size = 32, tone = "ink", className }: { size?: number; tone?: Tone; className?: string }) {
  const k = tone === "white" ? "#ffffff" : "var(--color-aegean)";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" role="img" aria-label="Kairos" className={className}>
      <path d="M7 31a17 17 0 0 1 34 0" stroke="var(--color-gold)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M19 19v22M19 31l11-12M22.5 28.5 31 41" stroke={k} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({
  size = 28, withWordmark = true, tone = "ink", className,
}: { size?: number; withWordmark?: boolean; tone?: Tone; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} tone={tone} />
      {withWordmark && (
        <span
          className={cx("font-semibold leading-none", tone === "white" ? "text-white" : "text-ink")}
          style={{ fontSize: size * 0.72, letterSpacing: "-0.035em" }}
        >
          Kairos
        </span>
      )}
    </span>
  );
}
