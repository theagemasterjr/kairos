"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, MapPinned, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shell/AppShell";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Sheet from "@/components/ui/Sheet";
import Toggle from "@/components/ui/Toggle";
import { useHydrated, useKairos } from "@/lib/store";
import { currentFamily, currentUser, parentsOf } from "@/lib/selectors";
import { DAYS, fmtTime } from "@/lib/dates";
import type { User } from "@/lib/types";

const PREFS = [
  { key: "updates", label: "Ride updates", hint: "On the way, arrived, dropped off" },
  { key: "messages", label: "Driver messages", hint: "When a driver writes to you" },
  { key: "reminders", label: "Reminders", hint: "A heads-up before your activities" },
] as const;
type Prefs = Record<(typeof PREFS)[number]["key"], boolean>;
const STORE_KEY = "kairos.student.prefs";

function loadPrefs(): Prefs {
  const base: Prefs = { updates: true, messages: true, reminders: true };
  try { return { ...base, ...JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}") }; } catch { return base; }
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-8">
    <h2 className="mb-2 text-[20px] font-semibold text-ink">{title}</h2>
    {children}
  </section>
);

export default function StudentProfile() {
  const hydrated = useHydrated();
  const s = useKairos();
  const router = useRouter();
  const me = currentUser(s);
  const fam = currentFamily(s);
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [flag, setFlag] = useState<User | null>(null);

  const info = useMemo(() => {
    if (!me || !fam) return null;
    const acts = s.enrollments.filter((e) => e.studentId === me.id).map((e) => s.activities[e.activityId]).filter(Boolean);
    const school = acts[0] ? s.communities[acts[0].communityId]?.name : undefined;
    const drivers = fam.approvedDriverIds.map((i) => s.users[i]).filter(Boolean);
    return { acts, school, drivers, parents: parentsOf(s, fam.id) };
  }, [s, me, fam]);

  if (!hydrated || !me || !fam || !info) {
    return <div className="space-y-3" aria-busy="true"><div className="h-28 animate-pulse rounded-[22px] bg-ink/[0.06]" /><div className="h-40 animate-pulse rounded-[22px] bg-ink/[0.06]" /></div>;
  }

  const setPref = (k: keyof Prefs, v: boolean) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };
  const declined = me.declinedDriverIds ?? [];

  return (
    <div className="mx-auto w-full max-w-[640px] pb-[var(--nav-clear)] @5xl:pb-8">
      <PageHeader title="Profile" />

      <section className="card flex items-center gap-4 p-5">
        <Avatar user={me} size="xl" />
        <div className="min-w-0">
          <p className="truncate text-[20px] font-semibold text-ink">{me.firstName} {me.lastName}</p>
          <p className="text-[15px] text-ink-2">Student{me.grade ? ` · Grade ${me.grade}` : ""}</p>
          {info.school && <p className="mt-0.5 truncate text-[14px] text-ink-3">{info.school}</p>}
        </div>
      </section>

      <Section title="Your family">
        <ul className="card divide-y divide-line">
          {info.parents.map((p) => (
            <li key={p.id} className="flex items-center gap-3 p-4">
              <Avatar user={p} size="md" />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-medium text-ink">{p.firstName} {p.lastName}</p>
                <p className="text-[13px] text-ink-3">Parent or guardian · sees your rides and ride messages</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Activities">
        {info.acts.length === 0 ? (
          <p className="card p-4 text-[15px] text-ink-2">Your parent hasn&apos;t added any activities yet.</p>
        ) : (
          <ul className="card divide-y divide-line">
            {info.acts.map((a) => (
              <li key={a.id} className="flex items-start gap-3 p-4">
                <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: `hsl(${a.hue} 70% 52%)` }} aria-hidden />
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-ink">{a.name}</p>
                  <p className="text-[13px] text-ink-3">{a.days.map((d) => DAYS[d].slice(0, 3)).join(", ")} · {fmtTime(a.start)} to {fmtTime(a.end)} · {a.place.name}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Notifications">
        <ul className="card divide-y divide-line">
          {PREFS.map((p) => (
            <li key={p.key} className="flex items-center justify-between gap-3 py-2 pl-4 pr-2">
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-ink">{p.label}</p>
                <p className="text-[13px] text-ink-3">{p.hint}</p>
              </div>
              <Toggle checked={prefs[p.key]} onChange={(v) => setPref(p.key, v)} label={p.label} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Location">
        <div className="card flex gap-3 p-4">
          <MapPinned className="mt-0.5 size-5 shrink-0 text-aegean" aria-hidden />
          <p className="text-[15px] text-ink-2">Your location is shared only during your rides, and it ends at drop-off. Kairos never shares where you are at any other time.</p>
        </div>
      </Section>

      <Section title="Approved drivers">
        <ul className="card divide-y divide-line">
          {info.drivers.map((d) => {
            const flagged = declined.includes(d.id);
            return (
              <li key={d.id} className="flex items-center gap-3 p-4">
                <Avatar user={d} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-ink">{d.driverName ?? `${d.firstName} ${d.lastName}`}</p>
                  <p className="flex items-center gap-1 text-[13px] text-ink-3"><ShieldCheck className="size-3.5" aria-hidden />{flagged ? "You asked not to ride with them" : "Approved by your parent"}</p>
                </div>
                {!flagged && <Button size="sm" variant="ghost" onClick={() => setFlag(d)}>Not comfortable</Button>}
              </li>
            );
          })}
          {info.drivers.length === 0 && <li className="p-4 text-[15px] text-ink-2">No drivers approved yet.</li>}
        </ul>
      </Section>

      <div className="mt-8">
        <Button variant="secondary" size="lg" className="w-full" icon={<LogOut className="size-5" />} onClick={() => { s.signOut(); router.replace("/"); }}>Sign out</Button>
      </div>

      <Sheet open={!!flag} onClose={() => setFlag(null)} title="Not comfortable with this driver?">
        {flag && (
          <div className="space-y-4">
            <p className="text-[15px] text-ink-2">
              If you&apos;re not comfortable riding with {flag.driverName ?? flag.firstName}, we&apos;ll tell your parent and make sure {flag.driverName ?? flag.firstName} isn&apos;t assigned to your rides. Any upcoming rides with them will be handed to another driver.
            </p>
            <div className="flex gap-2.5">
              <Button variant="secondary" size="lg" className="flex-1" onClick={() => setFlag(null)}>Cancel</Button>
              <Button variant="danger" size="lg" className="flex-1" onClick={() => { s.flagDriver(flag.id); setFlag(null); }}>Confirm</Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
