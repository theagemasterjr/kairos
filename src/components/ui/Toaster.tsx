"use client";
import { createElement, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useHydrated, useKairos } from "@/lib/store";
import { NotificationActions, notificationIcon } from "./NotificationCenter";
import { useInPreview } from "@/components/system/AppFrame";

function Toast({ id }: { id: string }) {
  const router = useRouter();
  const n = useKairos((s) => s.notifications.find((x) => x.id === id));
  const dismiss = useKairos((s) => s.dismissToast);
  const markRead = useKairos((s) => s.markNotificationRead);

  useEffect(() => {
    const t = setTimeout(() => dismiss(id), 5000);
    return () => clearTimeout(t);
  }, [id, dismiss]);

  if (!n) return null;
    const open = () => {
    markRead(n.id);
    dismiss(id);
    if (n.href) router.push(n.href);
  };

  return (
    <motion.div
      layout role="status"
      initial={{ opacity: 0, y: -20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.97, transition: { duration: 0.16 } }}
      transition={{ type: "spring", stiffness: 380, damping: 36 }}
      drag dragSnapToOrigin dragElastic={0.4}
      onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 80 || i.offset.y < -30) dismiss(id); }}
      className="glass-strong pointer-events-auto w-full max-w-[420px] touch-none rounded-[22px] p-3.5"
    >
      <div className="flex gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-glacier text-aegean">
          {createElement(notificationIcon(n.kind), { className: "size-[18px]", "aria-hidden": true })}
        </span>
        <button type="button" onClick={open} className="min-w-0 flex-1 text-left">
          <span className="block text-[15px] font-semibold text-ink">{n.title}</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-ink-2">{n.body}</span>
        </button>
      </div>
      <div className="pl-12">
        <NotificationActions n={n} onDone={() => dismiss(id)} />
      </div>
    </motion.div>
  );
}

/** Glass toasts, top-center. Rendered in the top layer (popover) so they stay pinned to the viewport. */
export default function Toaster() {
  const hydrated = useHydrated();
  const uid = useKairos((s) => s.currentUserId);
  const toasts = useKairos((s) => s.toasts);
  const box = useRef<HTMLDivElement>(null);
  const count = useRef(0);
  useEffect(() => { count.current = toasts.length; });
  const active = hydrated && !!uid;
  const inPreview = useInPreview();

  useEffect(() => {
    const el = box.current;
    if (!el || !toasts.length || inPreview) return;
    try { if (!el.matches(":popover-open")) el.showPopover(); } catch {}
  }, [toasts.length, inPreview]);

  if (!active) return null;
  return (
    <div
      ref={box} popover={inPreview ? undefined : "manual"} aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[var(--z-toast)] m-0 h-auto w-full max-w-none overflow-visible border-0 bg-transparent p-0"
    >
      <div
        className="pointer-events-none flex flex-col items-center gap-2 px-3"
        style={{ paddingTop: "calc(var(--safe-top) + 8px)" }}
      >
        <AnimatePresence
          initial={false}
          onExitComplete={() => {
            if (count.current === 0) try { box.current?.hidePopover(); } catch {}
          }}
        >
          {toasts.slice(0, 3).map((id) => <Toast key={id} id={id} />)}
        </AnimatePresence>
      </div>
    </div>
  );
}
