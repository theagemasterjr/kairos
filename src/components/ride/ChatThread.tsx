"use client";
/* eslint-disable react-hooks/refs -- `initial` is a mount-time snapshot of message ids */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Car, SendHorizontal, Users } from "lucide-react";
import type { ID, Message, User } from "@/lib/types";
import Avatar from "../ui/Avatar";
import { cx } from "../ui/cx";

export interface ChatThreadProps {
  messages: Message[];
  users: Record<ID, User>;
  meId: ID;
  onSend: (body: string) => void;
  quickReplies?: string[];
  /** inside a Sheet: composer sticks to the sheet bottom instead of clearing the nav */
  embedded?: boolean;
  /** actions rendered inside membership / assignment / replacement cards (e.g. approve & decline) */
  renderCard?: (message: Message) => ReactNode;
  className?: string;
}

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const GROUP_MS = 5 * 60_000, STAMP_MS = 30 * 60_000;

function Card({ m, actions }: { m: Message; actions?: ReactNode }) {
  const ride = m.kind !== "membership";
  const Icon = ride ? Car : Users;
  return (
    <div className={cx("mx-auto w-full max-w-[340px] rounded-[20px] border p-3.5", ride ? "border-aegean-100 bg-glacier" : "border-line bg-white shadow-soft")}>
      <div className="flex gap-3">
        <span className={cx("grid size-9 shrink-0 place-items-center rounded-full", ride ? "bg-white text-aegean" : "bg-glacier text-aegean")}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 pt-1 text-[15px] leading-snug text-ink">{m.body}</p>
      </div>
      {actions && <div className="mt-3 flex flex-wrap gap-2 pl-12">{actions}</div>}
    </div>
  );
}

export default function ChatThread({ messages, users, meId, onSend, quickReplies, embedded, renderCard, className }: ChatThreadProps) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLLIElement>(null);
  const initial = useRef(new Set(messages.map((m) => m.id)));
  const first = useRef(true);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: first.current ? "auto" : "smooth", block: "end" });
    first.current = false;
  }, [messages.length]);

  const send = (body: string) => {
    const b = body.trim();
    if (!b) return;
    onSend(b);
    setDraft("");
  };

  return (
    <div className={cx("flex min-h-0 flex-col", className)}>
      <ol className="flex flex-1 flex-col gap-1 pb-4" aria-label="Messages" aria-live="polite">
        {messages.map((m, i) => {
          const prev = messages[i - 1], next = messages[i + 1];
          const stamp = !prev || m.at - prev.at > STAMP_MS;
          const body = (() => {
            if (m.kind === "system") {
              return <p className="mx-auto max-w-[32ch] py-1.5 text-center text-[13px] text-ink-3">{m.body}</p>;
            }
            if (m.kind !== "text") return <div className="py-1.5"><Card m={m} actions={renderCard?.(m)} /></div>;
            const mine = m.authorId === meId;
            const author = users[m.authorId];
            const sameAsPrev = !stamp && prev?.kind === "text" && prev.authorId === m.authorId && m.at - prev.at < GROUP_MS;
            const sameAsNext = !!next && next.kind === "text" && next.authorId === m.authorId && next.at - m.at < GROUP_MS && next.at - m.at <= STAMP_MS;
            return (
              <div className={cx("flex items-end gap-2", mine ? "justify-end" : "justify-start", sameAsPrev ? "mt-0" : "mt-2")}>
                {!mine && (
                  <span className="w-8 shrink-0">{!sameAsNext && author && <Avatar user={author} size="sm" />}</span>
                )}
                <div className={cx("flex max-w-[78%] flex-col", mine ? "items-end" : "items-start")}>
                  {!mine && !sameAsPrev && author && (
                    <span className="mb-1 ml-3 text-[12px] font-medium text-ink-3">{author.driverName ?? author.firstName}</span>
                  )}
                  <p
                    className={cx(
                      "whitespace-pre-wrap break-words px-3.5 py-2 text-[15px] leading-snug",
                      mine ? "bg-aegean text-white" : "border border-line bg-white text-ink shadow-[0_1px_1px_rgb(9_40_62/0.04)]",
                      "rounded-[20px]",
                      mine ? (sameAsPrev ? "rounded-tr-[8px]" : "") : sameAsPrev ? "rounded-tl-[8px]" : "",
                      mine ? (sameAsNext ? "rounded-br-[8px]" : "rounded-br-[6px]") : sameAsNext ? "rounded-bl-[8px]" : "rounded-bl-[6px]",
                    )}
                  >
                    {m.body}
                  </p>
                  {!sameAsNext && <span className="mt-1 px-1 text-[12px] text-ink-3 tnum">{time(m.at)}</span>}
                </div>
              </div>
            );
          })();
          return (
            <motion.li
              key={m.id}
              initial={initial.current.has(m.id) ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              {stamp && <p className="py-2 text-center text-[12px] font-medium text-ink-3 tnum">{time(m.at)}</p>}
              {body}
            </motion.li>
          );
        })}
        <li ref={endRef} aria-hidden style={{ scrollMarginBottom: "calc(var(--nav-clear) + 96px)" }} />
      </ol>

      {/* composer — sticks above the floating nav on mobile */}
      <div className={cx("sticky z-[var(--z-sticky)] -mx-5 bg-gradient-to-t from-70% to-transparent px-5 pb-2 pt-4", embedded ? "bottom-0 from-white" : "bottom-[var(--nav-clear)] from-marble @3xl:-mx-8 @3xl:px-8 @5xl:bottom-0 @5xl:pb-4")}>
        {quickReplies && quickReplies.length > 0 && (
          <div className="-mx-5 mb-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            {quickReplies.map((q) => (
              <button
                key={q} type="button" onClick={() => send(q)}
                className="glass inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[14px] font-medium text-ink active:scale-95"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => { e.preventDefault(); send(draft); }}
          className="glass-strong flex items-center gap-1.5 rounded-full p-1.5 pl-4"
        >
          <input
            value={draft} onChange={(e) => setDraft(e.target.value)}
            aria-label="Message" placeholder="Message" enterKeyHint="send" autoComplete="off"
            className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-3"
          />
          <button
            type="submit" aria-label="Send" disabled={!draft.trim()}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-aegean text-white transition-[opacity,transform] active:scale-95 disabled:opacity-40"
          >
            <SendHorizontal className="size-5" aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
}
