"use client";
import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Copy, EyeOff, Home, LogOut, MapPinned, ShieldCheck } from "lucide-react";
import { useKairos } from "@/lib/store";
import { ridesForUser, timeSavedHours } from "@/lib/selectors";
import { fmtTime } from "@/lib/dates";
import { PageHeader } from "@/components/shell/AppShell";
import { PlateChip } from "@/components/ride/DriverCard";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Toggle from "@/components/ui/Toggle";
import NumberTicker from "@/components/ui/NumberTicker";
import { SkyArcs } from "@/components/parent/home";
import { PageSkeleton, Section, fmtDay, rideTitle, useFlash, useParent } from "@/components/parent/shared";

function Row({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0"><p className="text-[15px] font-medium text-ink">{title}</p>{sub && <p className="text-[13px] text-ink-3">{sub}</p>}</div>
      {right}
    </div>
  );
}

const PREFS = [
  { k: "assign", t: "Driving requests", s: "When you're asked to drive or cover a ride" },
  { k: "live", t: "Ride updates", s: "Departed, arriving, picked up, dropped off" },
  { k: "circle", t: "Circle messages", s: "New chat messages and join requests" },
  { k: "remind", t: "Weekly availability reminder", s: "A nudge before each week starts" },
] as const;

export default function ProfilePage() {
  const router = useRouter();
  const { s, me, family, kids, ready } = useParent();
  const signOut = useKairos((x) => x.signOut);
  const { flash, node } = useFlash();
  const [prefs, setPrefs] = useState<Record<string, boolean>>({ assign: true, live: true, circle: true, remind: true });

  const history = useMemo(() => (me ? ridesForUser(s, me.id).filter((r) => r.status === "completed").reverse().slice(0, 6) : []), [s, me]);
  if (!ready || !me || !family) return <PageSkeleton />;

  const vehicle = family.vehicleId ? s.vehicles[family.vehicleId] : undefined;
  const txs = s.balanceTx.filter((t) => t.familyId === family.id).sort((a, b) => b.at - a.at).slice(0, 5);
  const saved = timeSavedHours(s, family.id);
  const allTx = s.balanceTx.filter((t) => t.familyId === family.id);
  const given = allTx.filter((t) => t.delta > 0).length, received = allTx.filter((t) => t.delta < 0).length;
  const code = family.inviteCode;

  const copy = async () => {
    try { await navigator.clipboard.writeText(code ?? ""); } catch { /* clipboard may be blocked */ }
    flash("Invite code copied");
  };

  return (
    <>
      {node}
      <PageHeader title="Profile" />
      {/* cover banner + identity + count-up stats */}
      <section className="card mb-8 overflow-hidden">
        <div className="relative h-[132px] overflow-hidden bg-[radial-gradient(70%_120%_at_10%_0%,rgb(127_178_214/0.7),transparent_60%),radial-gradient(60%_120%_at_100%_0%,rgb(212_175_106/0.45),transparent_60%),linear-gradient(160deg,#dcecf8,#f6eedd)] @5xl:h-[168px]">
          <SkyArcs />
          <div aria-hidden className="absolute inset-0 opacity-30 [background-image:radial-gradient(rgb(11_79_124/0.25)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(90deg,transparent,#000)]" />
        </div>
        <div className="relative z-[2] flex flex-wrap items-end justify-between gap-4 px-5 pb-5 @5xl:px-7">
          <div className="-mt-10 flex items-end gap-4">
            <div className="rounded-full bg-white p-1.5 shadow-lift"><Avatar user={me} size="xl" /></div>
            <div className="min-w-0 pb-1">
              <p className="truncate font-display text-[30px] leading-tight text-ink">{me.firstName} {me.lastName}</p>
              <p className="truncate text-[14px] text-ink-3">{family.email ?? `${me.firstName.toLowerCase()}@kairos.demo`} · The {family.name} family · {family.neighborhood}</p>
            </div>
          </div>
          <dl className="grid w-full grid-cols-2 gap-2 @3xl:w-auto @3xl:grid-cols-4">
            {[
              ["Rides given", given, ""], ["Rides received", received, ""], ["Hours saved", saved, ""], ["Ride Balance", family.balance, family.balance > 0 ? "+" : ""],
            ].map(([label, v, pre]) => (
              <div key={label as string} className="rounded-[16px] bg-marble/80 px-4 py-3 ring-1 ring-inset ring-line">
                <dt className="text-[12px] text-ink-3">{label}</dt>
                <dd className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink tnum"><NumberTicker value={v as number} prefix={pre as string} /></dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <div className="grid gap-8 @5xl:grid-cols-2 @5xl:items-start">
        <div className="grid gap-8">

          <Section title="Children">
            <ul className="card divide-y divide-line overflow-hidden">
              {kids.map((k) => (
                <li key={k.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar user={k} size="md" />
                  <div><p className="text-[15px] font-semibold text-ink">{k.firstName} {k.lastName}</p><p className="text-[13px] text-ink-3">{k.grade ? `Grade ${k.grade}` : "Student"}</p></div>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Family" hint="Your children use this code to link their own Kairos account.">
            <div className="card flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-[13px] text-ink-3">Student invite code</p>
                <p className="mt-0.5 text-[24px] font-semibold tnum text-ink" style={{ letterSpacing: "0.08em" }}>{code ?? "Not set"}</p>
              </div>
              {code && <Button variant="secondary" icon={<Copy className="size-4" aria-hidden />} onClick={copy}>Copy</Button>}
            </div>
          </Section>

          <Section title="Vehicle">
            {vehicle ? (
              <div className="card flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold capitalize text-ink">{vehicle.color} {vehicle.make} {vehicle.model}</p>
                  <p className="text-[13px] text-ink-3">{vehicle.seats} seats</p>
                </div>
                <PlateChip plate={vehicle.plate} />
              </div>
            ) : <p className="rounded-[22px] border border-dashed border-line-2 px-5 py-6 text-center text-[14px] text-ink-2">No vehicle added. You can still take part by arranging rides for your kids.</p>}
          </Section>

          <Section title="Home area">
            <div className="card flex items-start gap-3.5 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-glacier text-aegean"><Home className="size-5" aria-hidden /></span>
              <div>
                <p className="text-[15px] font-semibold text-ink">{family.neighborhood}</p>
                <p className="mt-0.5 text-[14px] text-ink-2">Other families only see your neighborhood and a rough distance. Your address stays private.</p>
              </div>
            </div>
          </Section>
        </div>

        <div className="grid gap-8">
          <Section title="Ride Balance" hint="Rides you give and receive. No money changes hands.">
            <div className="card p-5">
              <div className="flex items-end justify-between gap-4">
                <p className="text-[44px] font-bold leading-none tnum text-ink" style={{ letterSpacing: "-0.03em" }}>{family.balance > 0 ? `+${family.balance}` : family.balance}</p>
                <p className="pb-1 text-[14px] text-ink-2"><span className="font-semibold tnum text-ink">{saved}</span> hours saved</p>
              </div>
              {txs.length > 0 ? (
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {txs.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                      <span className="min-w-0"><span className="block truncate text-ink">{t.note}</span><span className="text-[12px] text-ink-3">{new Date(t.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></span>
                      <span className={`font-semibold tnum ${t.delta >= 0 ? "text-ok" : "text-ink-2"}`}>{t.delta > 0 ? `+${t.delta}` : t.delta}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-[14px] text-ink-3">No activity yet. It updates after each completed ride.</p>}
            </div>
          </Section>

          <Section title="Ride history">
            {history.length ? (
              <ul className="card divide-y divide-line overflow-hidden">
                {history.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium text-ink">{rideTitle(r, s.activities[r.activityId]?.name ?? "activity")}</p>
                      <p className="text-[13px] text-ink-3"><span className="tnum">{fmtDay(r.date)} · {fmtTime(r.time)}</span> · {r.driverId === me.id ? "You drove" : s.users[r.driverId ?? ""]?.driverName ?? "Driver"}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-ok-100 px-2.5 py-1 text-[12px] font-medium text-ok">Completed</span>
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-[22px] border border-dashed border-line-2 px-5 py-6 text-center text-[14px] text-ink-2">Completed rides will show up here.</p>}
          </Section>

          <Section title="Notifications">
            <div className="card divide-y divide-line overflow-hidden">
              {PREFS.map((p) => <Row key={p.k} title={p.t} sub={p.s} right={<Toggle label={p.t} checked={prefs[p.k]} onChange={(v) => setPrefs({ ...prefs, [p.k]: v })} />} />)}
            </div>
          </Section>

          <Section title="Privacy and location">
            <ul className="card grid gap-4 p-4 text-[14px] text-ink-2">
              {[
                { i: MapPinned, t: "Location is shared only during a ride, and only with the families on it. It stops the moment the ride ends." },
                { i: EyeOff, t: "Discovery shows neighborhood and approximate distance. Exact addresses are never listed." },
                { i: ShieldCheck, t: "Only drivers you approve can be assigned to drive your children, and your child can flag a driver they're uncomfortable with." },
              ].map(({ i: Icon, t }) => (
                <li key={t} className="flex gap-3"><Icon className="mt-0.5 size-[18px] shrink-0 text-aegean" aria-hidden /><span>{t}</span></li>
              ))}
            </ul>
          </Section>

          <Button variant="secondary" size="lg" icon={<LogOut className="size-[18px]" aria-hidden />} onClick={() => { signOut(); router.replace("/"); }}>Sign out</Button>
        </div>
      </div>
    </>
  );
}
