"use client";
import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { useKairos } from "@/lib/store";
import type { S } from "@/lib/selectors";
import { DAYS, fmtTime } from "@/lib/dates";
import type { Family, User, Weekday } from "@/lib/types";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import { Field, Input, Select } from "../ui/Field";
import Sheet from "../ui/Sheet";
import Toggle from "../ui/Toggle";

const SHORT = DAYS.map((d) => d.slice(0, 3));
const daysLabel = (days: readonly number[]) => days.map((d) => SHORT[d]).join(" · ");

type Form = { kidId?: string; activityId?: string };

function FormBody({ s, family, kids, init, onClose }: { s: S; family: Family; kids: User[]; init: Form; onClose: () => void }) {
  const addActivity = useKairos((x) => x.addActivity);
  const updateActivity = useKairos((x) => x.updateActivity);
  const removeEnrollment = useKairos((x) => x.removeEnrollment);
  const editing = !!init.activityId;
  const existingAct = init.activityId ? s.activities[init.activityId] : undefined;
  const existingEnr = s.enrollments.find((e) => e.studentId === init.kidId && e.activityId === init.activityId);

  const [kidId, setKidId] = useState(init.kidId ?? kids[0]?.id ?? "");
  const [choice, setChoice] = useState(init.activityId ?? "new");
  const picked = choice === "new" ? undefined : s.activities[choice];
  const [name, setName] = useState(existingAct?.name ?? "");
  const [days, setDays] = useState<number[]>(existingAct?.days ?? [1, 3]);
  const [start, setStart] = useState(existingAct?.start ?? "15:30");
  const [end, setEnd] = useState(existingAct?.end ?? "17:00");
  const [drop, setDrop] = useState(existingEnr?.needsDropoff ?? true);
  const [pick, setPick] = useState(existingEnr?.needsPickup ?? true);
  const [err, setErr] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  const shared = !!picked && s.enrollments.some((e) => e.activityId === picked.id && !family.studentIds.includes(e.studentId));
  const locked = !!picked && (!editing ? true : shared);
  const val: { name: string; days: readonly number[]; start: string; end: string } = picked ?? { name, days, start, end };
  const mine = new Set(s.enrollments.filter((e) => e.studentId === kidId).map((e) => e.activityId));
  const options = Object.values(s.activities).filter((a) => !mine.has(a.id) || a.id === init.activityId);

  const choose = (v: string) => {
    setChoice(v);
    const a = s.activities[v];
    if (a) { setName(a.name); setDays(a.days); setStart(a.start); setEnd(a.end); }
  };

  const save = () => {
    const nm = val.name.trim();
    if (!nm) return setErr("Give the activity a name.");
    if (!val.days.length) return setErr("Pick at least one day.");
    if (val.end <= val.start) return setErr("End time must be after the start time.");
    if (!drop && !pick) return setErr("Choose drop-off, pickup, or both. Otherwise there is nothing to arrange.");
    const needs = { needsDropoff: drop, needsPickup: pick };
    if (editing && init.activityId && init.kidId) {
      if (!shared) updateActivity(init.activityId, { name: nm, days: days as Weekday[], start, end });
      useKairos.setState((st) => ({ enrollments: st.enrollments.map((e) => (e.studentId === init.kidId && e.activityId === init.activityId ? { ...e, ...needs } : e)) }));
    } else if (picked) {
      // store has no "enroll in existing activity" action yet; write the enrollment directly
      useKairos.setState((st) => ({ enrollments: [...st.enrollments, { id: `e_${Date.now().toString(36)}`, studentId: kidId, activityId: picked.id, ...needs }] }));
    } else {
      const com = Object.values(s.communities)[0];
      addActivity({ communityId: com.id, name: nm, place: com.place, days: days as Weekday[], start, end, hue: Math.floor(Math.random() * 360) }, kidId, needs);
    }
    onClose();
  };

  return (
    <div className="grid gap-4">
      {!editing && (
        <>
          <Field label="Child">
            <Select value={kidId} onChange={(e) => setKidId(e.target.value)}>{kids.map((k) => <option key={k.id} value={k.id}>{k.firstName}</option>)}</Select>
          </Field>
          <Field label="Activity" hint="Choose one already at school or create your own.">
            <Select value={choice} onChange={(e) => choose(e.target.value)}>
              <option value="new">Create a new activity</option>
              {options.map((a) => <option key={a.id} value={a.id}>{a.name} ({daysLabel(a.days)})</option>)}
            </Select>
          </Field>
        </>
      )}
      <Field label="Name"><Input value={val.name} disabled={locked} placeholder="e.g. Debate" onChange={(e) => setName(e.target.value)} /></Field>
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-ink-2">Days</p>
        <div className="flex flex-wrap gap-2">
          {SHORT.map((d, i) => (
            <Chip key={d} selected={val.days.includes(i)} disabled={locked} aria-label={DAYS[i]} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort())}>{d}</Chip>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Starts"><Input type="time" value={val.start} disabled={locked} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="Ends"><Input type="time" value={val.end} disabled={locked} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      {locked && picked && <p className="-mt-1 text-[13px] text-ink-3">{shared ? "This activity is shared with other families, so its schedule can't be changed here." : "Schedule comes from the activity."}</p>}
      <div className="grid">
        {[{ l: "Needs a drop-off", v: drop, set: setDrop, h: "Home to activity" }, { l: "Needs a pickup", v: pick, set: setPick, h: "Activity to home" }].map((t) => (
          <div key={t.l} className="flex items-center justify-between gap-4 border-b border-line py-2 last:border-0">
            <div><p className="text-[15px] font-medium text-ink">{t.l}</p><p className="text-[13px] text-ink-3">{t.h}</p></div>
            <Toggle label={t.l} checked={t.v} onChange={t.set} />
          </div>
        ))}
      </div>
      {err && <p role="alert" className="text-[14px] text-danger">{err}</p>}
      <Button size="lg" onClick={save}>{editing ? "Save changes" : "Add activity"}</Button>
      {editing && init.kidId && init.activityId && (
        confirmRemove ? (
          <div className="grid gap-2 rounded-[18px] bg-danger-100 p-3.5">
            <p className="text-[14px] text-danger">Remove {s.users[init.kidId]?.firstName} from {existingAct?.name}? Future rides for it will no longer be arranged.</p>
            <div className="flex gap-2">
              <Button variant="danger" className="bg-white" onClick={() => { removeEnrollment(init.kidId!, init.activityId!); onClose(); }}>Yes, remove</Button>
              <Button variant="ghost" onClick={() => setConfirmRemove(false)}>Keep it</Button>
            </div>
          </div>
        ) : (
          <Button variant="danger" onClick={() => setConfirmRemove(true)}>Remove from {s.users[init.kidId]?.firstName}</Button>
        )
      )}
    </div>
  );
}

export function ActivitiesTab({ s, family, kids }: { s: S; family: Family; kids: User[] }) {
  const [form, setForm] = useState<Form | null>(null);
  return (
    <div className="grid gap-7">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] text-ink-2">Recurring activities and the rides each one needs.</p>
        <Button size="sm" icon={<Plus className="size-4" aria-hidden />} onClick={() => setForm({})}>Add activity</Button>
      </div>
      {kids.map((k) => {
        const list = s.enrollments.filter((e) => e.studentId === k.id && s.activities[e.activityId]);
        return (
          <section key={k.id} aria-label={k.firstName}>
            <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2.5"><Avatar user={k} size="sm" /><h2 className="text-[17px] font-semibold text-ink">{k.firstName}</h2></div>
              <Button size="sm" variant="ghost" onClick={() => setForm({ kidId: k.id })}>Add</Button>
            </div>
            {list.length === 0 ? (
              <p className="rounded-[22px] border border-dashed border-line-2 px-5 py-7 text-center text-[14px] text-ink-2">No activities yet for {k.firstName}.</p>
            ) : (
              <ul className="card divide-y divide-line overflow-hidden">
                {list.map((e) => {
                  const a = s.activities[e.activityId];
                  return (
                    <li key={e.id}>
                      <button type="button" onClick={() => setForm({ kidId: k.id, activityId: a.id })} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-marble">
                        <span className="size-3 shrink-0 rounded-full" style={{ background: `hsl(${a.hue} 70% 52%)` }} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold text-ink">{a.name}</span>
                          <span className="block truncate text-[13px] text-ink-2">{daysLabel(a.days)} · <span className="tnum">{fmtTime(a.start)} – {fmtTime(a.end)}</span></span>
                          <span className="block truncate text-[13px] text-ink-3">{e.needsDropoff && e.needsPickup ? "Drop-off and pickup" : e.needsDropoff ? "Drop-off only" : e.needsPickup ? "Pickup only" : "No rides needed"}</span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.activityId ? "Edit activity" : "Add activity"}>
        {form && <FormBody s={s} family={family} kids={kids} init={form} onClose={() => setForm(null)} />}
      </Sheet>
    </div>
  );
}
