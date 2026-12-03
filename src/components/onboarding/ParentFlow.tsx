"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Car, Lock, Minus, Plus, Trash2, X } from "lucide-react";
import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import Toggle from "@/components/ui/Toggle";
import { Field, Input, Select } from "@/components/ui/Field";
import { LogoMark } from "@/components/ui/Logo";
import { cx } from "@/components/ui/cx";
import { fmtTime, toMin } from "@/lib/dates";
import { NEIGHBORHOODS } from "@/lib/seed";
import { demoOnboarding } from "@/lib/demo";
import { DemoCircleStep, joinPicked } from "@/components/system/DemoScreens";
import { useHydrated, useKairos } from "@/lib/store";
import type { ID, ParentOnboardingInput, Weekday } from "@/lib/types";
import OnboardingShell, { FlowSkeleton } from "./OnboardingShell";
import { readSignup, splitName } from "./signup";

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const GRADES = ["K", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"];
const PICKUP = ["Curbside at home", "Meet at the corner", "Walk to the door"];

interface Entry { key: number; activityId?: ID; name: string; placeName?: string; childIndex: number; days: Weekday[]; start: string; end: string; needsDropoff: boolean; needsPickup: boolean }
const toggleDay = (days: Weekday[], d: Weekday) => (days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort() as Weekday[]);

function DayChips({ value, onChange, label }: { value: Weekday[]; onChange: (v: Weekday[]) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {WD.map((d, i) => <Chip key={d} selected={value.includes(i as Weekday)} onClick={() => onChange(toggleDay(value, i as Weekday))}>{d}</Chip>)}
    </div>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div className="grid gap-4">{children}</div>;

export default function ParentFlow() {
  const router = useRouter();
  const hydrated = useHydrated();
  const communities = useKairos((s) => s.communities);
  const activities = useKairos((s) => s.activities);
  const loadDemo = useKairos((s) => s.loadDemo);
  const complete = useKairos((s) => s.completeParentOnboarding);

  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  const [firstName, setFirst] = useState("");
  const [lastName, setLast] = useState("");
  const [email, setEmail] = useState("");
  const [familyName, setFamily] = useState("");
  const [familyTouched, setFamilyTouched] = useState(false);
  const [neighborhood, setHood] = useState("");
  const [kids, setKids] = useState([{ firstName: "", grade: "" }]);
  const [communityId, setCommunity] = useState("");
  const [cross, setCross] = useState("");
  const [pickup, setPickup] = useState(PICKUP[0]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [custom, setCustom] = useState<string | null>(null);
  const [drives, setDrives] = useState(true);
  const [car, setCar] = useState({ make: "", model: "", color: "", plate: "", seats: 4 });
  const [usualDays, setUsualDays] = useState<Weekday[]>([]);
  const keyRef = useRef(1);
  const [demo, setDemo] = useState(false); // recording mode: adds the circle-matching step
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    const s = readSignup();
    if (!s) return;
    const n = splitName(s.name);
    /* eslint-disable react-hooks/set-state-in-effect -- sessionStorage hand-off only exists client-side */
    setFirst(n.first); setLast(n.last); setEmail(s.email); setFamily(n.last);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // demo mode only: every answer prefilled so the flow is click-through
  useEffect(() => {
    const d = demoOnboarding();
    if (!d) return;
    const acts = useKairos.getState().activities;
    /* eslint-disable react-hooks/set-state-in-effect -- sessionStorage-only, client-side */
    if (!readSignup()) { setFirst(d.firstName); setLast(d.lastName); setEmail(d.email); setFamily(d.familyName); }
    setHood(d.neighborhood); setKids(d.kids); setCommunity(d.communityId); setCross(d.cross); setCar(d.car); setUsualDays(d.usualDays);
    setEntries(d.activities.flatMap(({ id, needsDropoff, needsPickup }) => {
      const a = acts[id];
      return a ? [{ key: keyRef.current++, activityId: id, name: a.name, childIndex: 0, days: a.days, start: a.start, end: a.end, needsDropoff, needsPickup }] : [];
    }));
    setDemo(true); setPicked(d.circleIds);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const community = communityId || Object.values(communities)[0]?.id || "";
  const communityActs = useMemo(() => Object.values(activities).filter((a) => a.communityId === community), [activities, community]);

  const steps = useMemo(() => ["welcome", "name", "family", "children", "school", "home", "activities", "vehicle", ...(drives ? ["days"] : []), "done", ...(demo ? ["circles"] : [])], [drives, demo]);
  const last = steps[steps.length - 1];
  const id = steps[Math.min(idx, steps.length - 1)];

  const validate = (): string | null => {
    switch (id) {
      case "name":
        if (!firstName.trim() || !lastName.trim()) return "Add your first and last name.";
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) return "Add a valid email so you can log in later.";
        return null;
      case "family": return !familyName.trim() ? "Add your family name." : !neighborhood ? "Choose your neighborhood." : null;
      case "children": return kids.some((k) => !k.firstName.trim() || !k.grade) ? "Add a name and grade for each child." : null;
      case "school": return community ? null : "Choose a school or community.";
      case "activities": {
        if (!entries.length) return "Add at least one recurring activity.";
        for (const e of entries) {
          if (!e.days.length) return `Pick the days for ${e.name}.`;
          if (toMin(e.end) <= toMin(e.start)) return `${e.name} should end after it starts.`;
          if (!e.needsDropoff && !e.needsPickup) return `Does ${e.name} need a drop-off or a pickup?`;
        }
        return null;
      }
      case "vehicle": return drives && (!car.make.trim() || !car.model.trim() || !car.color.trim() || !car.plate.trim()) ? "Add your vehicle's make, model, color, and plate." : null;
      case "days": return usualDays.length ? null : "Pick at least one day you usually drive.";
      default: return null;
    }
  };
  const error = tried ? validate() : null;

  const go = (d: 1 | -1) => { setDir(d); setTried(false); setIdx((i) => Math.max(0, Math.min(steps.length - 1, i + d))); };
  const next = () => {
    if (id === last) {
      if (busy) return;
      setBusy(true);
      const input: ParentOnboardingInput = {
        firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), familyName: familyName.trim(), neighborhood,
        children: kids.map((k) => ({ firstName: k.firstName.trim(), grade: k.grade })), communityId: community,
        activities: entries.map((e) => ({ activityId: e.activityId, name: e.name, placeName: e.placeName, childIndex: e.childIndex, days: e.days, start: e.start, end: e.end, needsDropoff: e.needsDropoff, needsPickup: e.needsPickup })),
        vehicle: drives ? { make: car.make.trim(), model: car.model.trim(), color: car.color.trim(), plate: car.plate.trim().toUpperCase(), seats: car.seats } : undefined,
        usualDays: drives ? usualDays : [],
      };
      complete(input);
      if (demo) joinPicked(picked);
      router.push("/parent");
      return;
    }
    if (validate()) { setTried(true); return; }
    go(1);
  };
  const skip = () => { loadDemo("parent"); router.push("/parent"); };

  if (!hydrated) return <FlowSkeleton />;

  const patchEntry = (key: number, p: Partial<Entry>) => setEntries((es) => es.map((e) => (e.key === key ? { ...e, ...p } : e)));
  const addFromActivity = (aid: ID) => {
    const a = activities[aid];
    const free = kids.findIndex((_, ci) => !entries.some((e) => e.activityId === aid && e.childIndex === ci));
    if (!a || free < 0) return;
    setEntries((es) => [...es, { key: keyRef.current++, activityId: aid, name: a.name, childIndex: free, days: a.days, start: a.start, end: a.end, needsDropoff: true, needsPickup: true }]);
  };
  const addCustom = () => {
    const name = (custom ?? "").trim();
    if (!name) return;
    setEntries((es) => [...es, { key: keyRef.current++, name, placeName: name, childIndex: 0, days: [], start: "15:30", end: "17:00", needsDropoff: true, needsPickup: true }]);
    setCustom(null);
  };

  const body: Record<string, { title: string; lede?: string; node: ReactNode }> = {
    welcome: {
      title: "Let's set up your family.",
      lede: "A few short questions about your family, your kids' activities, and your car. It takes about three minutes, and you can change everything later.",
      node: (
        <div className="flex items-center gap-4 rounded-[22px] bg-glacier p-5">
          <LogoMark size={44} />
          <p className="text-[15px] leading-relaxed text-ink-2">Your exact address is never shown to other families. It is only shared while one of your rides is active.</p>
        </div>
      ),
    },
    name: {
      title: "First, what should we call you?",
      node: (
        <Row>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name"><Input autoComplete="given-name" value={firstName} onChange={(e) => { setFirst(e.target.value); }} /></Field>
            <Field label="Last name"><Input autoComplete="family-name" value={lastName} onChange={(e) => { setLast(e.target.value); if (!familyTouched) setFamily(e.target.value); }} /></Field>
          </div>
          <Field label="Email" hint="You'll use this to log in."><Input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        </Row>
      ),
    },
    family: {
      title: "Tell us about your household.",
      node: (
        <Row>
          <Field label="Family name" hint="How other families will see you, like “the Alvarez family”.">
            <Input value={familyName} onChange={(e) => { setFamily(e.target.value); setFamilyTouched(true); }} />
          </Field>
          <Field label="Neighborhood" hint="Only the neighborhood is public.">
            <Select value={neighborhood} onChange={(e) => setHood(e.target.value)}>
              <option value="" disabled>Choose a neighborhood</option>
              {Object.keys(NEIGHBORHOODS).map((n) => <option key={n}>{n}</option>)}
            </Select>
          </Field>
        </Row>
      ),
    },
    children: {
      title: "Who are you carpooling for?",
      lede: "Add each child who needs rides.",
      node: (
        <div className="grid gap-5">
          {kids.map((k, i) => (
            <div key={i} className="grid grid-cols-[1fr_7.5rem_auto] items-end gap-3">
              <Field label={i === 0 ? "Child's first name" : `Child ${i + 1}`}>
                <Input value={k.firstName} onChange={(e) => setKids((ks) => ks.map((x, j) => (j === i ? { ...x, firstName: e.target.value } : x)))} />
              </Field>
              <Field label="Grade">
                <Select value={k.grade} onChange={(e) => setKids((ks) => ks.map((x, j) => (j === i ? { ...x, grade: e.target.value } : x)))}>
                  <option value="" disabled>Grade</option>
                  {GRADES.map((g) => <option key={g}>{g}</option>)}
                </Select>
              </Field>
              {kids.length > 1 ? (
                <button type="button" aria-label={`Remove child ${i + 1}`} className="grid size-12 place-items-center rounded-[12px] text-ink-3 hover:bg-ink/[0.05] hover:text-danger"
                  onClick={() => { setKids((ks) => ks.filter((_, j) => j !== i)); setEntries((es) => es.filter((e) => e.childIndex !== i).map((e) => (e.childIndex > i ? { ...e, childIndex: e.childIndex - 1 } : e))); }}>
                  <X className="size-5" />
                </button>
              ) : <span className="size-12" />}
            </div>
          ))}
          <Button variant="secondary" icon={<Plus className="size-4" aria-hidden />} className="w-fit" onClick={() => setKids((ks) => [...ks, { firstName: "", grade: "" }])}>Add another child</Button>
        </div>
      ),
    },
    school: {
      title: "Where do they go?",
      lede: "Pick the school or community. We'll show its activities next.",
      node: (
        <div role="radiogroup" aria-label="School or community" className="grid gap-3">
          {Object.values(communities).map((c) => {
            const on = c.id === community;
            return (
              <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => setCommunity(c.id)}
                className={cx("flex items-center gap-3 rounded-[18px] border p-4 text-left transition-colors", on ? "border-aegean bg-glacier shadow-[inset_0_0_0_1px_var(--color-aegean)]" : "border-line-2 bg-white hover:bg-marble")}>
                <span className={cx("grid size-5 shrink-0 place-items-center rounded-full border-2", on ? "border-aegean" : "border-line-2")}>{on && <span className="size-2.5 rounded-full bg-aegean" />}</span>
                <span><span className="block text-[16px] font-semibold text-ink">{c.name}</span><span className="block text-[13px] text-ink-3">{c.place.name}</span></span>
              </button>
            );
          })}
        </div>
      ),
    },
    home: {
      title: "How should pickups work?",
      node: (
        <Row>
          <div className="flex items-start gap-3 rounded-[18px] bg-glacier p-4">
            <Lock className="mt-0.5 size-5 shrink-0 text-aegean" aria-hidden />
            <p className="text-[14px] leading-relaxed text-ink-2">
              Other families only ever see <span className="font-semibold text-ink">{neighborhood || "your neighborhood"}</span>. Your exact address stays private and is only shared during an active ride.
            </p>
          </div>
          <Field label="Nearest cross street (optional)" hint="Helps drivers find you. Stays on your account.">
            <Input value={cross} onChange={(e) => setCross(e.target.value)} placeholder="e.g. Half Day Rd & Milwaukee Ave" />
          </Field>
          <div>
            <p className="mb-2 text-[13px] font-medium text-ink-2">Pickup preference</p>
            <div role="radiogroup" aria-label="Pickup preference" className="flex flex-wrap gap-2">
              {PICKUP.map((p) => <Chip key={p} selected={pickup === p} onClick={() => setPickup(p)}>{p}</Chip>)}
            </div>
          </div>
        </Row>
      ),
    },
    activities: {
      title: "What do they do each week?",
      lede: "Choose recurring activities, or add your own. Then check days, times, and the rides you need.",
      node: (
        <div className="grid gap-6">
          <div>
            <p className="mb-2 text-[13px] font-medium text-ink-3">At {communities[community]?.name ?? "your school"}</p>
            <ul className="divide-y divide-line overflow-hidden rounded-[18px] border border-line-2 bg-white">
              {communityActs.map((a) => {
                const n = entries.filter((e) => e.activityId === a.id).length;
                return (
                  <li key={a.id}>
                    <button type="button" onClick={() => addFromActivity(a.id)} disabled={n >= kids.length}
                      className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-marble disabled:opacity-60">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-medium text-ink">{a.name}</span>
                        <span className="block text-[13px] text-ink-3 tnum">{a.days.map((d) => WD[d]).join(", ")} · {fmtTime(a.start)}–{fmtTime(a.end)}</span>
                      </span>
                      {n > 0 && <span className="rounded-full bg-aegean px-2.5 py-0.5 text-[12px] font-medium text-white tnum">Added{kids.length > 1 ? ` ×${n}` : ""}</span>}
                      {n < kids.length && <Plus className="size-5 shrink-0 text-aegean" aria-hidden />}
                    </button>
                  </li>
                );
              })}
              <li>
                {custom === null ? (
                  <button type="button" onClick={() => setCustom("")} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-aegean hover:bg-marble">
                    <Plus className="size-5" aria-hidden /> Add your own activity
                  </button>
                ) : (
                  <form className="flex items-center gap-2 p-3" onSubmit={(e) => { e.preventDefault(); addCustom(); }}>
                    <Input autoFocus aria-label="Activity name" placeholder="Activity name" value={custom} onChange={(e) => setCustom(e.target.value)} />
                    <Button type="submit" className="shrink-0">Add</Button>
                  </form>
                )}
              </li>
            </ul>
          </div>

          {entries.length > 0 && (
            <ul className="divide-y divide-line-2 border-y border-line-2">
              {entries.map((e) => (
                <li key={e.key} className="grid gap-4 py-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[17px] font-semibold text-ink">{e.name}</p>
                    <button type="button" aria-label={`Remove ${e.name}`} onClick={() => setEntries((es) => es.filter((x) => x.key !== e.key))} className="grid size-11 place-items-center rounded-full text-ink-3 hover:bg-ink/[0.05] hover:text-danger">
                      <Trash2 className="size-[18px]" />
                    </button>
                  </div>
                  {kids.length > 1 && (
                    <div role="radiogroup" aria-label={`Child for ${e.name}`} className="flex flex-wrap gap-2">
                      {kids.map((k, i) => <Chip key={i} selected={e.childIndex === i} onClick={() => patchEntry(e.key, { childIndex: i })}>{k.firstName || `Child ${i + 1}`}</Chip>)}
                    </div>
                  )}
                  <DayChips label={`Days for ${e.name}`} value={e.days} onChange={(days) => patchEntry(e.key, { days })} />
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Starts"><Input type="time" value={e.start} onChange={(ev) => patchEntry(e.key, { start: ev.target.value })} /></Field>
                    <Field label="Ends"><Input type="time" value={e.end} onChange={(ev) => patchEntry(e.key, { end: ev.target.value })} /></Field>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Chip selected={e.needsDropoff} onClick={() => patchEntry(e.key, { needsDropoff: !e.needsDropoff })}>Needs drop-off</Chip>
                    <Chip selected={e.needsPickup} onClick={() => patchEntry(e.key, { needsPickup: !e.needsPickup })}>Needs pickup</Chip>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
    },
    vehicle: {
      title: "Do you drive for the carpool?",
      lede: "Tell us about your car so families know who's coming.",
      node: (
        <Row>
          <div className="flex items-center justify-between gap-4 rounded-[18px] border border-line-2 bg-white py-1 pl-4 pr-1 demo:hidden!">
            <span className="text-[15px] font-medium text-ink">I don&apos;t drive for carpools</span>
            <Toggle checked={!drives} onChange={(v) => setDrives(!v)} label="I don't drive for carpools" />
          </div>
          {drives ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Make"><Input value={car.make} onChange={(e) => setCar({ ...car, make: e.target.value })} placeholder="Volvo" /></Field>
                <Field label="Model"><Input value={car.model} onChange={(e) => setCar({ ...car, model: e.target.value })} placeholder="XC90" /></Field>
                <Field label="Color"><Input value={car.color} onChange={(e) => setCar({ ...car, color: e.target.value })} placeholder="Silver" /></Field>
                <Field label="License plate"><Input value={car.plate} onChange={(e) => setCar({ ...car, plate: e.target.value })} placeholder="KAI 100" className="uppercase" /></Field>
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[15px] font-medium text-ink">Passenger seats</p>
                  <p className="text-[13px] text-ink-3">Seats free for students, not counting you.</p>
                </div>
                <div className="flex items-center gap-1 rounded-full border border-line-2 bg-white p-1">
                  <button type="button" aria-label="Fewer seats" onClick={() => setCar((c) => ({ ...c, seats: Math.max(1, c.seats - 1) }))} className="grid size-11 place-items-center rounded-full hover:bg-marble"><Minus className="size-4" /></button>
                  <span className="w-6 text-center text-[17px] font-semibold tnum" aria-live="polite">{car.seats}</span>
                  <button type="button" aria-label="More seats" onClick={() => setCar((c) => ({ ...c, seats: Math.min(8, c.seats + 1) }))} className="grid size-11 place-items-center rounded-full hover:bg-marble"><Plus className="size-4" /></button>
                </div>
              </div>
            </>
          ) : (
            <p className="flex items-start gap-3 rounded-[18px] bg-glacier p-4 text-[14px] leading-relaxed text-ink-2">
              <Car className="mt-0.5 size-5 shrink-0 text-aegean" aria-hidden />
              No problem. Your kids can still ride with the circle. You just won&apos;t be assigned to drive.
            </p>
          )}
        </Row>
      ),
    },
    days: {
      title: "Which days can you usually drive?",
      lede: "This is your default week. You can change it any week before assignments go out.",
      node: <DayChips label="Usual driving days" value={usualDays} onChange={setUsualDays} />,
    },
    done: {
      title: `You're all set${firstName ? `, ${firstName}` : ""}.`,
      lede: "Here's what we'll set up. You can edit any of it from your profile.",
      node: (
        <dl className="divide-y divide-line-2 border-y border-line-2 text-[15px]">
          {([
            ["Family", `${familyName} · ${neighborhood}`],
            ["Children", kids.map((k) => `${k.firstName} (${k.grade})`).join(", ")],
            ["School", communities[community]?.name ?? ""],
            ["Activities", entries.map((e) => e.name).join(", ")],
            ["Driving", drives ? `${car.color} ${car.make} ${car.model} · ${car.seats} seats · ${usualDays.map((d) => WD[d]).join(", ")}` : "Not driving"],
          ] as const).map(([k, v]) => (
            <div key={k} className="flex gap-4 py-3.5"><dt className="w-24 shrink-0 text-ink-3">{k}</dt><dd className="min-w-0 flex-1 text-ink">{v}</dd></div>
          ))}
        </dl>
      ),
    },
  };

  body.circles = {
    title: "Families near you are already going.",
    lede: `These circles live close by and share ${kids[0]?.firstName || "your child"}'s activities. You haven't met yet, so Kairos introduces you.`,
    node: <DemoCircleStep value={picked} onChange={setPicked} />,
  };
  const b = body[id];
  return (
    <OnboardingShell
      step={idx} total={steps.length} dir={dir} stepKey={id} title={b.title} lede={b.lede}
      onBack={idx > 0 ? () => go(-1) : undefined} onNext={next} error={error} nextLoading={busy}
      nextLabel={id === "welcome" ? "Get started" : id !== last ? "Continue" : !demo ? "Open my dashboard" : picked.length ? `Join ${picked.length > 1 ? "both circles" : "circle"}` : "Go to my dashboard"}
      skipLabel="Skip setup — use demo account" onSkip={skip}
    >
      {b.node}
    </OnboardingShell>
  );
}
