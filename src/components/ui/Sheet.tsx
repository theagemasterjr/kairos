"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { X } from "lucide-react";
import { cx } from "./cx";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** optional control placed beside the close button (e.g. "Mark all read") */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Bottom sheet on mobile, centered dialog on @3xl+. Native <dialog>; Esc, scrim click and drag-down all close. */
export default function Sheet({ open, onClose, title, action, children, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(open);
  const [ready, setReady] = useState(false);
  const [wide, setWide] = useState(false);
  const drag = useDragControls();
  const titleId = useId();

  // adjust state from props during render (React-recommended over effects)
  if (open && !mounted) setMounted(true);
  if (!open && ready) setReady(false);

  useEffect(() => {
    const d = ref.current;
    if (!open) return;
    if (!mounted || !d) return;
    // in the phone preview, open non-modally so the sheet stays inside the scaled device
    if (!d.open) { if (document.querySelector("[data-preview]")) d.show(); else d.showModal(); }
    const frame = d.closest(".app-frame") as HTMLElement | null;
    setWide((frame?.clientWidth ?? window.innerWidth) >= 768);
    setReady(true);
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; // non-modal (preview) dialogs don't fire cancel
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", esc); };
  }, [mounted, open, onClose]);

  if (!mounted) return null;
  const show = open && ready;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="fixed inset-0 z-[var(--z-sheet)] m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent open:block"
    >
      <div className="absolute inset-0 flex items-end justify-center @3xl:items-center">
        <AnimatePresence
          onExitComplete={() => {
            ref.current?.close();
            setMounted(false);
          }}
        >
          {show && (
            <motion.div
              key="scrim" aria-hidden onClick={onClose}
              className="absolute inset-0 bg-midnight/35"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.24 }}
            />
          )}
          {show && (
            <motion.div
              key="panel"
              initial={wide ? { opacity: 0, scale: 0.97, y: 12 } : { y: "100%" }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={wide ? { opacity: 0, scale: 0.98, y: 8 } : { y: "100%" }}
              transition={wide ? { duration: 0.24, ease: [0.16, 1, 0.3, 1] } : { type: "spring", stiffness: 380, damping: 36 }}
              drag={wide ? false : "y"} dragControls={drag} dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.5 }}
              onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 600) onClose(); }}
              style={wide ? undefined : { maxWidth: "var(--preview-w, none)" }}
              className={cx(
                "glass-strong relative flex max-h-[calc(var(--app-h)-var(--safe-top)-16px)] w-full flex-col rounded-t-[28px] pb-[var(--safe-bottom)]",
                "@3xl:max-h-[min(80dvh,720px)] @3xl:max-w-[520px] @3xl:rounded-[28px] @3xl:pb-0",
              )}
            >
              <div
                onPointerDown={(e) => drag.start(e)}
                className="flex cursor-grab touch-none justify-center pb-1 pt-2.5 @3xl:hidden"
              >
                <span className="h-1.5 w-10 rounded-full bg-ink/15" />
              </div>
              <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-2 @3xl:pt-5">
                <h2 id={titleId} className="text-[20px] font-semibold text-ink">{title}</h2>
                <div className="flex items-center gap-1">
                  {action}
                  <button
                    type="button" onClick={onClose} aria-label="Close"
                    className="grid size-11 place-items-center rounded-full text-ink-2 transition-colors hover:bg-ink/[0.06]"
                  >
                    <X className="size-5" aria-hidden />
                  </button>
                </div>
              </div>
              <div className={cx("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5", className)}>{children}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </dialog>
  );
}
