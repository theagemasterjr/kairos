"use client";
import { createElement, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import { Bell, Car, CalendarDays, CircleAlert, MessageCircle, Users, type LucideProps } from "lucide-react";
import { useHydrated, useKairos } from "@/lib/store";
import type { Notification, NotificationKind } from "@/lib/types";
import Button from "./Button";
import EmptyState from "./EmptyState";
import Sheet from "./Sheet";
import { cx } from "./cx";

const ICON: Partial<Record<NotificationKind, ComponentType<LucideProps>>> = {
  membership_request: Users, membership_approved: Users,
  availability_reminder: CalendarDays,
  driver_cancelled: CircleAlert, uncovered: CircleAlert,
  message: MessageCircle,
};
export const notificationIcon = (k: NotificationKind): ComponentType<LucideProps> => ICON[k] ?? Car;

export function timeAgo(at: number): string {
  const s = Math.max(0, (Date.now() - at) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(at).toLocaleDateString([], { month: "short", day: "numeric" });
}

/** Inline buttons for a notification's `action`. Visible only while unread; acting marks it read. */
export function NotificationActions({ n, onDone }: { n: Notification; onDone?: () => void }) {
  const router = useRouter();
  const confirmAssignment = useKairos((s) => s.confirmAssignment);
  const declineAssignment = useKairos((s) => s.declineAssignment);
  const acceptReplacement = useKairos((s) => s.acceptReplacement);
  const markRead = useKairos((s) => s.markNotificationRead);
  const a = n.action;
  if (!a || n.read) return null;
  const done = (fn: () => void) => () => { fn(); markRead(n.id); onDone?.(); };

  return (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {a.type === "confirm_assignment" && a.rideId && (
        <>
          <Button size="sm" onClick={done(() => confirmAssignment(a.rideId!))}>Confirm</Button>
          <Button size="sm" variant="secondary" onClick={done(() => declineAssignment(a.rideId!))}>Can&apos;t drive</Button>
        </>
      )}
      {a.type === "accept_replacement" && a.rideId && (
        <Button size="sm" onClick={done(() => acceptReplacement(a.rideId!))}>Take this ride</Button>
      )}
      {a.type === "review_membership" && (
        <Button size="sm" onClick={done(() => router.push(n.href ?? "/parent/circles"))}>Review</Button>
      )}
    </div>
  );
}

function Row({ n, onOpen, onDone }: { n: Notification; onOpen: () => void; onDone: () => void }) {
    return (
    <li className="flex gap-3 py-3.5">
      <span className={cx("mt-0.5 grid size-9 shrink-0 place-items-center rounded-full", n.read ? "bg-ink/[0.05] text-ink-3" : "bg-glacier text-aegean")}>
        {createElement(notificationIcon(n.kind), { className: "size-[18px]", "aria-hidden": true })}
      </span>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className="block w-full text-left">
          <span className="flex items-baseline justify-between gap-3">
            <span className={cx("text-[15px] text-ink", n.read ? "font-medium" : "font-semibold")}>{n.title}</span>
            <span className="shrink-0 text-[12px] text-ink-3 tnum">{timeAgo(n.at)}</span>
          </span>
          <span className="mt-0.5 block text-[14px] leading-snug text-ink-2">{n.body}</span>
        </button>
        <NotificationActions n={n} onDone={onDone} />
      </div>
      {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-aegean" aria-label="Unread" />}
    </li>
  );
}

export default function NotificationCenter({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const hydrated = useHydrated();
  const uid = useKairos((s) => s.currentUserId);
  const all = useKairos((s) => s.notifications);
  const markRead = useKairos((s) => s.markNotificationRead);
  const markAll = useKairos((s) => s.markAllRead);

  const mine = hydrated && uid ? all.filter((n) => n.userId === uid).sort((a, b) => b.at - a.at) : [];
  const unread = mine.filter((n) => !n.read).length;
  const today = new Date().toDateString();
  const groups = [
    { label: "Today", items: mine.filter((n) => new Date(n.at).toDateString() === today) },
    { label: "Earlier", items: mine.filter((n) => new Date(n.at).toDateString() !== today) },
  ].filter((g) => g.items.length);

  const openItem = (n: Notification) => {
    markRead(n.id);
    if (n.href) { setOpen(false); router.push(n.href); }
  };

  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className={cx("glass relative grid size-11 place-items-center rounded-full text-ink transition-transform active:scale-95", className)}
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[11px] font-semibold leading-none text-white ring-2 ring-white tnum">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      <Sheet
        open={open} onClose={() => setOpen(false)} title="Notifications"
        action={unread > 0 ? <Button size="sm" variant="ghost" onClick={markAll}>Mark all read</Button> : undefined}
      >
        {groups.length === 0 ? (
          <EmptyState title="You're all caught up" body="Ride updates, confirmations and group requests will show up here." />
        ) : (
          groups.map((g) => (
            <section key={g.label} className="mb-2">
              <h3 className="pb-1 pt-2 text-[13px] font-medium text-ink-3">{g.label}</h3>
              <ul className="divide-y divide-line">
                {g.items.map((n) => (
                  <Row key={n.id} n={n} onOpen={() => openItem(n)} onDone={() => setOpen(false)} />
                ))}
              </ul>
            </section>
          ))
        )}
      </Sheet>
    </>
  );
}
