"use client";
import { useMemo, useState } from "react";
import { ChevronRight, Eye } from "lucide-react";
import { PageHeader } from "@/components/shell/AppShell";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";
import { timeAgo } from "@/components/ui/NotificationCenter";
import { useHydrated, useKairos } from "@/lib/store";
import { currentUser, threadsFor } from "@/lib/selectors";
import { RideChatSheet } from "@/components/student/shared";

export default function StudentMessages() {
  const hydrated = useHydrated();
  const s = useKairos();
  const me = currentUser(s);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = useMemo(() => (me ? threadsFor(s, me.id).filter((t) => t.thread.kind === "ride") : []), [s, me]);

  if (!hydrated || !me) {
    return <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-[22px] bg-ink/[0.06]" />)}</div>;
  }
  const open = rows.find((r) => r.thread.id === openId)?.thread;

  return (
    <div className="mx-auto w-full max-w-[640px] pb-[var(--nav-clear)] @5xl:pb-8">
      <PageHeader title="Messages" subtitle="Chat with your drivers about rides." />
      <p className="mb-4 flex items-center gap-2 text-[13px] text-ink-3"><Eye className="size-4" aria-hidden />Your parent can see ride messages.</p>

      {rows.length === 0 ? (
        <div className="card"><EmptyState title="No ride chats yet" body="Once a driver is matched to one of your rides, you can message them here." /></div>
      ) : (
        <ul className="card divide-y divide-line">
          {rows.map(({ thread, last, unread }) => {
            const author = last && last.authorId !== "system" ? s.users[last.authorId] : undefined;
            const driverId = thread.rideId ? s.rides[thread.rideId]?.driverId : undefined;
            const who = s.users[driverId ?? ""] ?? author;
            return (
              <li key={thread.id}>
                <button type="button" onClick={() => setOpenId(thread.id)} className="flex w-full items-center gap-3 p-4 text-left active:bg-ink/[0.03]">
                  {who ? <Avatar user={who} size="md" /> : <span className="size-10 rounded-full bg-ink/[0.06]" />}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-[15px] ${unread ? "font-semibold" : "font-medium"} text-ink`}>{thread.title}</span>
                      {last && <span className="shrink-0 text-[12px] text-ink-3">{timeAgo(last.at)}</span>}
                    </span>
                    <span className={`mt-0.5 block truncate text-[14px] ${unread ? "text-ink" : "text-ink-2"}`}>
                      {last ? `${author && author.id !== me.id ? `${author.driverName ?? author.firstName}: ` : author ? "You: " : ""}${last.body}` : "No messages yet"}
                    </span>
                  </span>
                  {unread > 0 && <span className="size-2.5 shrink-0 rounded-full bg-aegean" aria-label={`${unread} unread`} />}
                  <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <RideChatSheet threadId={openId ?? ""} title={open?.title ?? "Ride chat"} open={!!open} onClose={() => setOpenId(null)} />
    </div>
  );
}
