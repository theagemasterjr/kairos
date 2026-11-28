"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Clock, MapPin, Plus, Route, Users } from "lucide-react";
import { useKairos } from "@/lib/store";
import { recommendedCircles, threadsFor, type S } from "@/lib/selectors";
import { DAYS, fmtTime } from "@/lib/dates";
import type { Activity, Family, User } from "@/lib/types";
import { PageHeader } from "@/components/shell/AppShell";
import Segmented from "@/components/ui/Segmented";
import { AvatarStack } from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import EmptyState from "@/components/ui/EmptyState";
import { Field, Input, Select } from "@/components/ui/Field";
import Sheet from "@/components/ui/Sheet";
import { PageSkeleton, useParent } from "@/components/parent/shared";

const scheduleOf = (a: Activity) => `${a.days.map((d) => DAYS[d].slice(0, 3)).join(" · ")} · ${fmtTime(a.start)}`;
const parentsOf = (s: S, familyIds: string[]) => familyIds.map((f) => s.users[s.families[f]?.parentIds[0]]).filter(Boolean) as User[];

function CreateSheet({ s, family, open, onClose }: { s: S; family: Family; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const create = useKairos((x) => x.createCircle);
  const mineActs = useMemo(() => {
    const ids = new Set(s.enrollments.filter((e) => family.studentIds.includes(e.studentId)).map((e) => e.activityId));
    return [...ids].map((i) => s.activities[i]).filter(Boolean);
  }, [s, family]);
  const [act, setAct] = useState("");
  const [name, setName] = useState("");
  const chosen = act || mineActs[0]?.id || "";
  const label = name.trim() || (chosen ? `${family.neighborhood} ${s.activities[chosen]?.name}` : "");
  return (
    <Sheet open={open} onClose={onClose} title="Create a circle">
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!chosen || !label) return; const id = create(chosen, label); onClose(); router.push(`/parent/circles/${id}`); }}>
        <p className="text-[14px] text-ink-2">A circle is a small group of families who share rides to one activity. You can invite others after it&apos;s created.</p>
        <Field label="Activity">
          <Select value={chosen} onChange={(e) => setAct(e.target.value)}>{mineActs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
        </Field>
        <Field label="Circle name" hint="Shown to nearby families who might join.">
          <Input value={name} placeholder={label} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Button type="submit" size="lg" disabled={!chosen}>Create circle</Button>
      </form>
    </Sheet>
  );
}

export default function CirclesPage() {
  const { s, me, family, kids, ready } = useParent();
  const requestJoin = useKairos((x) => x.requestJoin);
  const [tab, setTab] = useState<"joined" | "discover">("joined");
  const [filter, setFilter] = useState("all");
  const [creating, setCreating] = useState(false);

  const joined = useMemo(() => (family ? Object.values(s.circles).filter((c) => c.memberFamilyIds.includes(family.id)) : []), [s, family]);
  const recs = useMemo(() => (family ? recommendedCircles(s, family.id) : []), [s, family]);
  const unread = useMemo(() => Object.fromEntries(threadsFor(s, me?.id ?? "").map((t) => [t.thread.id, t.unread])), [s, me]);
  if (!ready || !me || !family) return <PageSkeleton />;

  const myRequests = s.memberships.filter((m) => m.familyId === family.id && m.status === "pending");
  const acts = [...new Map(recs.map((r) => [r.activity.id, r.activity])).values()];
  const shown = recs.filter((r) => filter === "all" || r.activity.id === filter);
  const kidsIn = (a: Activity) => kids.filter((k) => s.enrollments.some((e) => e.studentId === k.id && e.activityId === a.id)).map((k) => k.firstName).join(" & ");

  return (
    <>
      <PageHeader
        title="Circles" subtitle="Families who share rides to the same activity"
        right={<Button size="sm" variant="glass" icon={<Plus className="size-4" aria-hidden />} onClick={() => setCreating(true)}>Create</Button>}
      />
      <Segmented
        fullWidth ariaLabel="Circles view" value={tab} onChange={setTab} className="mb-6 @3xl:w-auto"
        options={[{ value: "joined", label: `Joined (${joined.length})` }, { value: "discover", label: "Discover" }]}
      />

      {tab === "joined" && (
        <div className="grid gap-3">
          {myRequests.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-[22px] border border-dashed border-line-2 px-4 py-3.5">
              <Clock className="size-5 shrink-0 text-warn" aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-medium text-ink">{s.circles[m.circleId]?.name}</p>
                <p className="text-[13px] text-ink-3">Request sent, waiting for approval</p>
              </div>
            </div>
          ))}
          {joined.length === 0 && myRequests.length === 0 && (
            <EmptyState title="No circles yet" body="Find families near you who go to the same activity, or start your own." action={<Button onClick={() => setTab("discover")}>Discover circles</Button>} />
          )}
          <ul className="grid gap-4 @3xl:grid-cols-2 @min-[1180px]:grid-cols-3">
            {joined.map((c) => {
              const a = s.activities[c.activityId];
              const u = unread[`t_${c.id}`] ?? 0;
              const reqs = s.memberships.filter((m) => m.circleId === c.id && m.status === "pending" && m.familyId !== family.id).length;
              return (
                <li key={c.id}>
                  <Link href={`/parent/circles/${c.id}`} className="card group flex h-full flex-col overflow-hidden">
                    {/* cover: activity colour wash + arch motif */}
                    <div
                      className="relative h-[92px] overflow-hidden"
                      style={{ background: `radial-gradient(120% 140% at 0% 0%, hsl(${a.hue} 75% 62% / 0.55), transparent 60%), radial-gradient(90% 120% at 100% 0%, rgb(212 175 106 / 0.35), transparent 60%), linear-gradient(160deg, #eaf4ff, #f8f7f4)` }}
                    >
                      <svg viewBox="0 0 200 100" aria-hidden className="absolute -bottom-2 right-3 h-[110px] opacity-60 transition-transform duration-700 [transition-timing-function:var(--ease-out-expo)] group-hover:-translate-y-1">
                        {[90, 70, 50].map((r, k) => <path key={r} d={`M${100 - r} 100A${r} ${r} 0 0 1 ${100 + r} 100`} fill="none" stroke={k ? "#0b4f7c" : "#d4af6a"} strokeOpacity={k ? 0.18 : 0.7} strokeWidth={k ? 1 : 1.6} />)}
                      </svg>
                      <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[12px] font-semibold backdrop-blur" style={{ color: `hsl(${a.hue} 60% 30%)` }}>
                        <span className="size-1.5 rounded-full" style={{ background: `hsl(${a.hue} 70% 50%)` }} />{a.name}
                      </span>
                      <span className="absolute right-4 top-4 flex gap-1.5">
                        {reqs > 0 && <span className="whitespace-nowrap rounded-full bg-warn-100 px-2.5 py-1 text-[12px] font-semibold text-warn ring-1 ring-white">{reqs} request{reqs > 1 ? "s" : ""}</span>}
                        {u > 0 && <span className="whitespace-nowrap rounded-full bg-aegean px-2.5 py-1 text-[12px] font-semibold text-white ring-1 ring-white">{u} new</span>}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-4 pt-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-display text-[24px] leading-tight text-ink">{c.name}</p>
                          <p className="mt-1 text-[14px] text-ink-3">{scheduleOf(a)} · {a.place.name}</p>
                        </div>
                        <ChevronRight className="mt-1.5 size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3.5">
                        <span className="flex items-center gap-2.5">
                          <AvatarStack users={parentsOf(s, c.memberFamilyIds)} size="sm" max={4} />
                          <span className="text-[13px] text-ink-3">{c.memberFamilyIds.length} families · {c.neighborhood}</span>
                        </span>
                        <span className="text-[12px] font-medium text-ink-3 tnum">{Math.max(0, c.capacity - c.memberFamilyIds.length)} spots open</span>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {tab === "discover" && (
        <div className="grid gap-5">
          {acts.length > 1 && (
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] @3xl:mx-0 @3xl:flex-wrap @3xl:px-0">
              <Chip selected={filter === "all"} onClick={() => setFilter("all")}>All</Chip>
              {acts.map((a) => <Chip key={a.id} selected={filter === a.id} onClick={() => setFilter(a.id)}>{a.name}</Chip>)}
            </div>
          )}
          {shown.length === 0 ? (
            <EmptyState title="No open circles match" body="Nothing nearby for your activities right now. Start one and invite other families." action={<Button onClick={() => setCreating(true)}>Create a circle</Button>} />
          ) : (
            <ul className="grid gap-4 @3xl:grid-cols-2 @min-[1180px]:grid-cols-3">
              {shown.map((r, i) => {
                const why = r.overlap >= 0.7 ? `Sits right on your route to ${r.activity.name}.` : r.distanceMi <= 2 ? "Close to home, so pickups stay short." : `Same ${r.activity.name} schedule as ${kidsIn(r.activity) || "your child"}.`;
                return (
                  <li key={r.circle.id} className="card flex flex-col p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[17px] font-semibold text-ink">{r.circle.name}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[14px] text-ink-2"><MapPin className="size-3.5 text-ink-3" aria-hidden />{r.circle.neighborhood} · ~{r.distanceMi} mi</p>
                      </div>
                      {i === 0 && filter === "all" && <span className="shrink-0 rounded-full bg-gold-100 px-2.5 py-1 text-[12px] font-medium text-gold-ink">Best match</span>}
                    </div>
                    <p className="mt-3 text-[15px] text-ink">{why}</p>
                    <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-2">
                      <div className="flex items-center gap-1.5"><Route className="size-4 text-aegean" aria-hidden /><dt className="sr-only">Route overlap</dt><dd><span className="font-semibold tnum text-ink">{Math.round(r.overlap * 100)}%</span> route overlap</dd></div>
                      <div className="flex items-center gap-1.5"><Users className="size-4 text-aegean" aria-hidden /><dt className="sr-only">Seats</dt><dd><span className="font-semibold tnum text-ink">{r.spotsLeft}</span> {r.spotsLeft === 1 ? "spot" : "spots"} left</dd></div>
                    </dl>
                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
                      <span className="flex items-center gap-2"><AvatarStack users={parentsOf(s, r.circle.memberFamilyIds)} size="sm" max={4} /><span className="text-[13px] text-ink-3">{r.circle.memberFamilyIds.length} families</span></span>
                      {r.pending ? (
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-warn-100 px-4 text-[13px] font-medium text-warn"><Clock className="size-4" aria-hidden />Requested</span>
                      ) : (
                        <Button size="sm" disabled={r.spotsLeft === 0} onClick={() => requestJoin(r.circle.id)}>{r.spotsLeft === 0 ? "Full" : "Request to join"}</Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      <CreateSheet s={s} family={family} open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
