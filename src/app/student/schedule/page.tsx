"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarX2, Car, MapPin, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/shell/AppShell";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Sheet from "@/components/ui/Sheet";
import Segmented from "@/components/ui/Segmented";
import StatusPill from "@/components/ui/StatusPill";
import { useHydrated, useKairos } from "@/lib/store";
import { currentUser, occurrencesFor } from "@/lib/selectors";
import { addDays, fmtTime, todayISO, weekStart } from "@/lib/dates";
import type { Direction, Ride } from "@/lib/types";
import { arrangingNote, dayLabel, rideView } from "@/components/student/shared";

type Occ = ReturnType<typeof occurrencesFor>[number];
type Change = "skip" | "nodrop" | "nopick";
const ease = [0.16, 1, 0.3, 1] as const;

export default function StudentSchedule() {
  const hydrated = useHydrated();
  const s = useKairos();
  const me = currentUser(s);
  const [target, setTarget] = useState<Occ | null>(null);
  const [change, setChange] = useState<Change>("skip");
  const [notice, setNotice] = useState<string | null>(null);

  const days = useMemo(() => {
    if (!me) return [];
    const today = todayISO();
    const ws = weekStart(today);
    const all = [...occurrencesFor(s, me.id, ws), ...occurrencesFor(s, me.id, addDays(ws, 7))].filter((o) => o.date >= today);
    const by = new Map<string, Occ[]>();
    for (const o of all) by.set(o.date, [...(by.get(o.date) ?? []), o]);
    return [...by.entries()];
  }, [s, me]);

  if (!hydrated || !me) {
    return <div className="space-y-4" aria-busy="true"><div className="h-8 w-40 animate-pulse rounded-xl bg-ink/[0.06]" /><div className="h-48 animate-pulse rounded-[22px] bg-ink/[0.06]" /></div>;
  }

  const open = (o: Occ, c: Change) => { setChange(c); setTarget(o); };
  const submit = () => {
    if (!target) return;
    const base = { studentId: me.id, activityId: target.activity.id, date: target.date };
    if (change === "skip") s.setException({ ...base, attending: false });
    else s.setException({ ...base, attending: true, needsDropoff: change === "nodrop" ? false : target.needsDropoff, needsPickup: change === "nopick" ? false : target.needsPickup });
    setNotice(`Sent. Your parent will see this change for ${target.activity.name} on ${dayLabel(target.date)}.`);
    setTarget(null);
  };
  const undo = (o: Occ) => {
    s.setException({ studentId: me.id, activityId: o.activity.id, date: o.date, attending: true });
    setNotice(`${o.activity.name} is back on your schedule.`);
  };

  const rideRow = (o: Occ, ride: Ride | undefined, dir: Direction, needed: boolean) => {
    if (!needed) return null;
    const label = dir === "dropoff" ? "Ride there" : "Ride home";
    if (!ride) {
      return (
        <li key={dir} className="py-3">
          <p className="text-[13px] font-medium text-ink-3">{label}</p>
          <p className="mt-0.5 text-[15px] text-ink-2">Your parent is arranging this ride.</p>
        </li>
      );
    }
    const v = rideView(s, ride, me.id);
    const note = arrangingNote(ride.status);
    return (
      <li key={dir} className="py-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-ink-3">{label}</p>
          <StatusPill status={ride.status} />
        </div>
        <p className="mt-1 flex items-baseline gap-2 text-[17px] font-semibold text-ink">
          <span className="tnum">{fmtTime(ride.time)}</span>
          <span className="text-[14px] font-normal text-ink-2">{dir === "dropoff" ? "arrive by" : "activity ends"}</span>
        </p>
        {note ? (
          <p className="mt-1 text-[15px] text-ink-2">{note}</p>
        ) : (
          <div className="mt-1.5 space-y-1 text-[14px] text-ink-2">
            {v.driver && <p className="flex items-center gap-2"><Car className="size-4 text-aegean" aria-hidden />{v.driver.driverName ?? v.driver.firstName}{v.vehicle ? ` · ${v.vehicle.color} ${v.vehicle.make}` : ""}</p>}
            <p className="flex items-center gap-2"><MapPin className="size-4 text-aegean" aria-hidden />Meet at {v.pickupName}</p>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[640px] pb-[var(--nav-clear)] @5xl:pb-8">
      <PageHeader title="Schedule" subtitle="Your activities and rides for the next two weeks." />

      <AnimatePresence>
        {notice && (
          <motion.p
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.24, ease }}
            role="status" className="mb-4 flex items-start justify-between gap-3 rounded-[16px] bg-glacier p-3.5 text-[14px] text-ink"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="shrink-0 font-medium text-aegean">Dismiss</button>
          </motion.p>
        )}
      </AnimatePresence>

      {days.length === 0 ? (
        <div className="card"><EmptyState title="Nothing scheduled" body="Your parent adds activities for you. They'll appear here with your rides." /></div>
      ) : (
        <div className="space-y-6">
          {days.map(([date, occs]) => (
            <section key={date} aria-label={dayLabel(date)}>
              <h2 className="mb-2 text-[17px] font-semibold text-ink">{dayLabel(date)}</h2>
              <ul className="space-y-3">
                {occs.map((o) => (
                  <li key={o.activity.id + o.date} className="card p-4">
                    <div className="flex items-start gap-3">
                      <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: `hsl(${o.activity.hue} 70% 52%)` }} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="text-[17px] font-semibold leading-tight text-ink">{o.activity.name}</p>
                        <p className="mt-0.5 text-[14px] text-ink-2 tnum">{fmtTime(o.activity.start)} to {fmtTime(o.activity.end)} · {o.activity.place.name}</p>
                      </div>
                    </div>

                    {!o.attending ? (
                      <div className="mt-3 flex items-center justify-between gap-3 rounded-[14px] bg-ink/[0.04] p-3">
                        <p className="flex items-center gap-2 text-[14px] text-ink-2"><CalendarX2 className="size-4" aria-hidden />You&apos;re not going. Your parent has been told.</p>
                        <Button size="sm" variant="ghost" icon={<Undo2 className="size-4" />} onClick={() => undo(o)}>Undo</Button>
                      </div>
                    ) : (
                      <>
                        <ul className="mt-2 divide-y divide-line">
                          {rideRow(o, o.dropoff, "dropoff", o.needsDropoff)}
                          {rideRow(o, o.pickup, "pickup", o.needsPickup)}
                          {!o.needsDropoff && !o.needsPickup && <li className="py-3 text-[15px] text-ink-2">No ride needed for this one.</li>}
                        </ul>
                        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                          <Button size="sm" variant="secondary" onClick={() => open(o, "skip")}>I&apos;m not going</Button>
                          <Button size="sm" variant="ghost" onClick={() => open(o, o.needsDropoff ? "nodrop" : "nopick")}>Request a change</Button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Sheet open={!!target} onClose={() => setTarget(null)} title="Request a change">
        {target && (
          <div className="space-y-4">
            <p className="text-[15px] text-ink-2">{target.activity.name} · {dayLabel(target.date)}</p>
            <Segmented<Change>
              ariaLabel="What would you like to change?" fullWidth value={change} onChange={setChange}
              options={[
                { value: "skip", label: "Not going" },
                ...(target.needsDropoff ? [{ value: "nodrop" as const, label: "No ride there" }] : []),
                ...(target.needsPickup ? [{ value: "nopick" as const, label: "No ride home" }] : []),
              ]}
            />
            <p className="rounded-[14px] bg-glacier p-3.5 text-[14px] text-ink">Your parent will be notified and has the final say.</p>
            <div className="flex gap-2.5">
              <Button variant="secondary" size="lg" className="flex-1" onClick={() => setTarget(null)}>Cancel</Button>
              <Button size="lg" className="flex-1" onClick={submit}>Send request</Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
