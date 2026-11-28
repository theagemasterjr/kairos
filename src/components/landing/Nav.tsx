"use client";
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { EASE, scrollToId, useScrolled } from "./bits";

const LINKS = [
  { id: "product", label: "Product" },
  { id: "how", label: "How it works" },
  { id: "safety", label: "Safety" },
];

/** Floating glass pill. Sticky (not fixed) and zero-height so it overlays the hero without taking space. */
export default function Nav() {
  const scrolled = useScrolled(24);
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-[calc(var(--safe-top)+12px)] z-[var(--z-nav)] h-0 px-4 @3xl:px-6">
      <div className="relative mx-auto max-w-[920px]">
        <motion.nav
          aria-label="Primary"
          animate={{ scale: scrolled ? 0.975 : 1 }}
          transition={{ duration: 0.3, ease: EASE }}
          className={cx(
            "flex h-14 items-center justify-between rounded-full pl-4 pr-2 transition-shadow duration-300",
            scrolled ? "glass-strong" : "glass",
          )}
        >
          <Link href="/" aria-label="Kairos home" className="rounded-md">
            <Logo size={26} />
          </Link>

          <ul className="hidden items-center gap-1 @3xl:flex">
            {LINKS.map((l) => (
              <li key={l.id}>
                <a
                  href={`#${l.id}`}
                  onClick={(e) => scrollToId(e, l.id)}
                  className="rounded-full px-3.5 py-2 text-[14px] font-medium text-ink-2 transition-colors hover:bg-ink/[0.06] hover:text-ink"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-1">
            <Button href="/login" variant="ghost" size="sm" className="hidden @3xl:inline-flex">Log in</Button>
            <Button href="/signup" size="sm">Get started</Button>
            <button
              type="button"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-ink/[0.06] @3xl:hidden"
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </motion.nav>

        <AnimatePresence>
          {open && (
            <motion.div
              key="menu"
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.22, ease: EASE }}
              style={{ transformOrigin: "top center" }}
              className="glass-strong absolute inset-x-0 top-[62px] rounded-[26px] p-2 @3xl:hidden"
            >
              {LINKS.map((l, i) => (
                <motion.a
                  key={l.id}
                  href={`#${l.id}`}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * i + 0.05, duration: 0.2, ease: EASE }}
                  onClick={(e) => { scrollToId(e, l.id); setOpen(false); }}
                  className="flex h-12 items-center rounded-2xl px-4 text-[16px] font-medium text-ink transition-colors hover:bg-ink/[0.05]"
                >
                  {l.label}
                </motion.a>
              ))}
              <div className="mt-1 border-t border-line pt-2">
                <Button href="/login" variant="ghost" className="w-full justify-start px-4">Log in</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
