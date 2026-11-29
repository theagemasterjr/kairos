"use client";
import Link from "next/link";
import type { MouseEventHandler, ReactNode } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { LoaderCircle } from "lucide-react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "glass" | "liquid" | "liquid-aegean" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const MotionLink = motion.create(Link);

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "shine bg-[linear-gradient(180deg,#1b6699,#0b4f7c_55%,#0a4570)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),inset_0_-1px_0_rgb(0_0_0/0.15),0_1px_2px_rgb(9_40_62/0.3),0_8px_20px_-8px_rgb(11_79_124/0.65)] hover:brightness-110",
  secondary: "border border-line-2 bg-white text-ink shadow-[inset_0_1px_0_#fff,0_1px_2px_rgb(9_40_62/0.06),0_4px_12px_-6px_rgb(9_40_62/0.12)] hover:border-aegean/25 hover:bg-[#fbfdff]",
  glass: "glass text-ink hover:brightness-[1.03]",
  liquid: "liquid text-ink transition-transform duration-300 hover:scale-[1.04]",
  "liquid-aegean": "liquid liquid-aegean transition-transform duration-300 hover:scale-[1.04]",
  ghost: "text-aegean hover:bg-aegean/[0.07]",
  danger: "bg-danger-100 text-danger hover:bg-danger/15",
};
const SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-[13px] before:absolute before:-inset-x-0.5 before:-inset-y-1 before:content-['']",
  md: "h-11 px-5 text-[15px]",
  lg: "h-14 px-7 text-[17px]",
};

export type ButtonProps = Omit<HTMLMotionProps<"button">, "ref"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  /** renders a next/link instead of a <button> */
  href?: string;
};

export default function Button({
  variant = "primary", size = "md", loading, icon, href, className, children, disabled, onClick, type = "button", ...rest
}: ButtonProps) {
  const cls = cx(
    "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium",
    "transition-[background-color,border-color,filter,box-shadow] duration-200 disabled:pointer-events-none disabled:opacity-50",
    VARIANT[variant], SIZE[size], className,
  );
  const content = (
    <>
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icon}
      {children as ReactNode}
    </>
  );
  const tap = { scale: 0.97 };
  const tr = { duration: 0.16 };
  if (href && !disabled && !loading) {
    return (
      <MotionLink
        href={href} className={cls} whileTap={tap} transition={tr}
        aria-label={rest["aria-label"]}
        onClick={onClick as unknown as MouseEventHandler<HTMLAnchorElement>}
      >
        {content}
      </MotionLink>
    );
  }
  return (
    <motion.button
      {...rest} type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined}
      whileTap={tap} transition={tr} onClick={onClick}
    >
      {content}
    </motion.button>
  );
}
