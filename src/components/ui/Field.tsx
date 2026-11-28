import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "./cx";

/** Label + control + hint/error. The control is nested in the <label>, so it is associated implicitly. */
export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("grid gap-1.5", className)}>
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="text-[13px] text-danger">{error}</span>
      ) : hint ? (
        <span className="text-[13px] text-ink-3">{hint}</span>
      ) : null}
    </label>
  );
}

const control =
  "w-full rounded-[12px] border bg-white px-3.5 text-[16px] text-ink placeholder:text-ink-3 outline-none transition " +
  "focus:border-aegean-500 focus:ring-4 focus:ring-aegean/10 disabled:bg-marble disabled:text-ink-3";
const tone = (invalid?: boolean) => (invalid ? "border-danger" : "border-line-2");

type Invalid = { invalid?: boolean };

export function Input({ invalid, className, ...p }: ComponentProps<"input"> & Invalid) {
  return <input aria-invalid={invalid || undefined} className={cx(control, tone(invalid), "h-12", className)} {...p} />;
}

export function Textarea({ invalid, className, ...p }: ComponentProps<"textarea"> & Invalid) {
  return <textarea aria-invalid={invalid || undefined} className={cx(control, tone(invalid), "min-h-24 resize-y py-3", className)} {...p} />;
}

export function Select({ invalid, className, children, ...p }: ComponentProps<"select"> & Invalid) {
  return (
    <span className="relative block">
      <select aria-invalid={invalid || undefined} className={cx(control, tone(invalid), "h-12 appearance-none pr-10", className)} {...p}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
    </span>
  );
}
