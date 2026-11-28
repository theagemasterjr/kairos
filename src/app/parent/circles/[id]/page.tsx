"use client";
import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Link2, LogOut, MapPin, ShieldCheck } from "lucide-react";
import { useKairos } from "@/lib/store";
import { DAYS, fmtTime, todayISO } from "@/lib/dates";
import type { Message } from "@/lib/types";
import { PageHeader } from "@/components/shell/AppShell";
import ChatThread from "@/components/ride/ChatThread";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Segmented from "@/components/ui/Segmented";
import Sheet from "@/components/ui/Sheet";
import StatusPill from "@/components/ui/StatusPill";
import Toggle from "@/components/ui/Toggle";
import { PageSkeleton, ParentRideCard, Section, fmtDay, useFlash, useParent } from "@/components/parent/shared";

type Tab = "chat" | "rides" | "members" | "more";

export default function CircleDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { s, me, family, ready } = useParent();
  const { flash, node } = useFlash();
  const [tab, setTab] = useState<Tab>("chat");
  const [leaving, setLeaving] = useState(false);
  const send = useKairos((x) => x.sendMessage);
  const markRead = useKairos((x) => x.markThreadRead);
  const vote = useKairos((x) => x.voteMembership);
  const setApproval = useKairos((x) => x.setDriverApproval);
  const leave = useKairos((x) => x.leaveCircle);
  const confirm = useKairos((x) => x.confirmAssignment);
  const decline = useKairos((x) => x.declineAssignment);
  const cover = useKairos((x) => x.acceptReplacement);

  const circle = s.circles[id];
  const tid = `t_${id}`;
  const messages = useMemo(() => s.messages.filter((m) => m.threadId === tid), [s.messages, tid]);
  const rides = useMemo(() => {
    const t = todayISO();
    return Object.values(s.rides).filter((r) => r.circleId === id && r.date >= t && r.status !== "completed").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }, [s.rides, id]);

  useEffect(() => {
    if (ready && tab === "chat" && circle) markRead(tid);
  }, [ready, tab, circle, tid, messages.length, markRead]);

  if (!ready || !me || !family) return <PageSkeleton />;
  if (!circle) return <EmptyState title="Circle not found" body="It may have been removed." action={<Button href="/parent/circles">Back to circles</Button>} />;
  if (!circle.memberFamilyIds.includes(family.id)) {
    return <EmptyState title="You're not in this circle yet" body="Request to join from Discover and members will review it." action={<Button href="/parent/circles">Find circles</Button>} />;
  }

  const act = s.activities[circle.activityId];
  const members = circle.memberFamilyIds.map((f) => s.families[f]).filter(Boolean);
  const pending = s.memberships.filter((m) => m.circleId === id && m.status === "pending" && m.familyId !== family.id);
  const txs = s.balanceTx.filter((t) => t.familyId === family.id && s.rides[t.rideId]?.circleId === id).sort((a, b) => b.at - a.at).slice(0, 6);

  const card = (m: Message) => {
    if (m.kind === "membership") {
      const ms = s.memberships.find((x) => x.id === m.ref?.membershipId);
      if (!ms) return null;
      if (ms.status === "pending" && ms.familyId !== family.id) {
        return (<><Button size="sm" onClick={() => vote(ms.id, true)}>Approve</Button><Button size="sm" variant="secondary" onClick={() => vote(ms.id, false)}>Decline</Button></>);
      }
      const t = { approved: ["Approved", "text-ok"], declined: ["Declined", "text-danger"], pending: ["Waiting for approval", "text-warn"] }[ms.status];
      return <span className={`text-[13px] font-semibold ${t[1]}`}>{t[0]}</span>;
    }
    const r = m.ref?.rideId ? s.rides[m.ref.rideId] : undefined;
    if (!r) return null;
    if (m.kind === "assignment" && r.driverId === me.id && r.status === "scheduled") {
      return (<><Button size="sm" onClick={() => confirm(r.id)}>Confirm</Button><Button size="sm" variant="secondary" onClick={() => decline(r.id)}>Decline</Button></>);
    }
    if (m.kind === "replacement" && r.status === "needs_driver" && r.replacementAskedIds?.includes(me.id)) {
      return <Button size="sm" onClick={() => cover(r.id)}>I can cover it</Button>;
    }
    return <StatusPill status={r.status} />;
  };

  const copy = async () => {
    const link = `https://kairos.app/join/${circle.id}`;
    try { await navigator.clipboard.writeText(link); } catch { /* clipboard may be blocked; still confirm for the demo */ }
    flash("Invite link copied");
  };

  return (
    <>
      {node}
      <Link href="/parent/circles" className="-ml-2 mb-1 inline-flex h-11 items-center gap-1 rounded-full px-2 text-[15px] font-medium text-aegean hover:bg-aegean/[0.07]">
        <ChevronLeft className="size-5" aria-hidden />Circles
      </Link>
      <PageHeader title={circle.name} subtitle={`${act.name} · ${act.days.map((d) => DAYS[d].slice(0, 3)).join(" · ")} · ${fmtTime(act.start)}–${fmtTime(act.end)}`} className="!mb-3" />
      <p className="mb-5 flex items-center gap-1.5 text-[14px] text-ink-3"><MapPin className="size-4" aria-hidden />{circle.neighborhood} · {members.length} of {circle.capacity} families</p>

      <Segmented
        fullWidth ariaLabel="Circle sections" value={tab} onChange={setTab} className="mb-6 @3xl:w-auto"
        options={[{ value: "chat", label: "Chat" }, { value: "rides", label: "Rides" }, { value: "members", label: pending.length ? `Members · ${pending.length}` : "Members" }, { value: "more", label: "More" }]}
      />

      {tab === "chat" && (
        <ChatThread messages={messages} users={s.users} meId={me.id} onSend={(b) => send(tid, b)} renderCard={card}
          quickReplies={["I can drive this week", "Running a few minutes late", "Thanks, everyone!"]} />
      )}

      {tab === "rides" && (
        rides.length ? (
          <ul className="grid gap-3 @3xl:grid-cols-2">
            {rides.map((r) => (
              <li key={r.id}>
                <p className="mb-1.5 px-1 text-[13px] font-medium text-ink-3">{r.date === todayISO() ? "Today" : fmtDay(r.date)}</p>
                <ParentRideCard ride={r} href={r.live ? "/parent/live" : undefined} />
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No upcoming rides" body="Rides appear here once availability is submitted for the week." action={<Button href="/parent/schedule?tab=availability">Set availability</Button>} />
      )}

      {tab === "members" && (
        <div className="grid gap-7">
          {pending.length > 0 && (
            <Section title="Join requests">
              <ul className="card divide-y divide-line overflow-hidden">
                {pending.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div><p className="text-[15px] font-semibold text-ink">The {s.families[m.familyId].name} family</p><p className="text-[13px] text-ink-3">{s.families[m.familyId].neighborhood}</p></div>
                    <div className="flex gap-2"><Button size="sm" onClick={() => vote(m.id, true)}>Approve</Button><Button size="sm" variant="secondary" onClick={() => vote(m.id, false)}>Decline</Button></div>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title="Families" hint="Approved drivers can be assigned to drive your children.">
            <ul className="card divide-y divide-line overflow-hidden">
              {members.map((f) => {
                const mine = f.id === family.id;
                const parents = f.parentIds.map((p) => s.users[p]);
                const approved = f.parentIds.every((p) => family.approvedDriverIds.includes(p));
                const kids = f.studentIds.map((k) => s.users[k]?.firstName).join(", ");
                return (
                  <li key={f.id} className="flex items-center gap-3 py-2 pl-4 pr-1.5">
                    <Avatar user={parents[0]} size="md" />
                    <div className="min-w-0 flex-1 py-1">
                      <p className="truncate text-[15px] font-semibold text-ink">{mine ? "You" : parents.map((p) => p.driverName ?? p.firstName).join(" & ")}</p>
                      <p className="truncate text-[13px] text-ink-3">{mine ? "Your family" : `The ${f.name} family`} · {kids} · {f.neighborhood}</p>
                    </div>
                    {!mine && (
                      <div className="flex flex-col items-center">
                        <Toggle label={`Approve ${parents[0].driverName ?? parents[0].firstName} to drive your children`} checked={approved} onChange={(v) => f.parentIds.forEach((p) => setApproval(p, v))} />
                        <span className="-mt-1 pb-1 text-[11px] text-ink-3">Driver</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        </div>
      )}

      {tab === "more" && (
        <div className="grid gap-7">
          <Section title="Your Ride Balance">
            <div className="card p-5">
              <p className="text-[44px] font-bold leading-none tnum text-ink" style={{ letterSpacing: "-0.03em" }}>{family.balance > 0 ? `+${family.balance}` : family.balance}</p>
              <p className="mt-2 flex items-start gap-2 text-[14px] text-ink-2"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-aegean" aria-hidden />Rides you give and receive balance out. No money changes hands.</p>
              {txs.length > 0 && (
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {txs.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                      <span className="min-w-0"><span className="block truncate text-ink">{t.note}</span><span className="text-[12px] text-ink-3">{new Date(t.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></span>
                      <span className={`font-semibold tnum ${t.delta >= 0 ? "text-ok" : "text-ink-2"}`}>{t.delta > 0 ? `+${t.delta}` : t.delta}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Section>
          <Section title="Invite families" hint="Share this link with families who attend the same activity.">
            <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="min-w-0 truncate text-[15px] text-ink-2">kairos.app/join/{circle.id}</p>
              <Button variant="secondary" icon={<Link2 className="size-4" aria-hidden />} onClick={copy}>Copy link</Button>
            </div>
          </Section>
          <Button variant="danger" className="self-start" icon={<LogOut className="size-4" aria-hidden />} onClick={() => setLeaving(true)}>Leave circle</Button>
        </div>
      )}

      <Sheet open={leaving} onClose={() => setLeaving(false)} title="Leave this circle?">
        <p className="text-[15px] text-ink-2">You&apos;ll stop seeing {circle.name} chat and rides. Upcoming rides that include your children or that you were driving will be reassigned.</p>
        <div className="mt-5 grid gap-2">
          <Button variant="danger" size="lg" onClick={() => { leave(id); setLeaving(false); router.replace("/parent/circles"); }}>Leave {circle.name}</Button>
          <Button variant="ghost" onClick={() => setLeaving(false)}>Stay in circle</Button>
        </div>
      </Sheet>
    </>
  );
}
