"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BellRing, GraduationCap, MapPin } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Chip from "@/components/ui/Chip";
import Toggle from "@/components/ui/Toggle";
import { Field, Input } from "@/components/ui/Field";
import { fmtTime } from "@/lib/dates";
import { useHydrated, useKairos } from "@/lib/store";
import OnboardingShell, { FlowSkeleton } from "./OnboardingShell";
import { readSignup, splitName } from "./signup";

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STEPS = ["role", "code", "profile", "activities", "permissions", "done"] as const;

function Perm({ icon, title, body, checked, onChange }: { icon: ReactNode; title: string; body: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start gap-3 py-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-glacier text-aegean">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-semibold text-ink">{title}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{body}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

export default function StudentFlow() {
  const router = useRouter();
  const hydrated = useHydrated();
  const families = useKairos((s) => s.families);
  const users = useKairos((s) => s.users);
  const enrollments = useKairos((s) => s.enrollments);
  const activities = useKairos((s) => s.activities);
  const loadDemo = useKairos((s) => s.loadDemo);
  const complete = useKairos((s) => s.completeStudentOnboarding);

  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [tried, setTried] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [notif, setNotif] = useState(true);
  const [loc, setLoc] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const s = readSignup();
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage hand-off only exists client-side */
    if (s) setName(splitName(s.name).first);
  }, []);

  const fam = useMemo(() => Object.values(families).find((f) => !!f.inviteCode && f.inviteCode.toLowerCase() === code.trim().toLowerCase()), [families, code]);
  const kids = useMemo(() => (fam ? fam.studentIds.map((i) => users[i]).filter(Boolean) : []), [fam, users]);
  const me = kids.find((k) => k.firstName.toLowerCase() === name.trim().toLowerCase());
  const mine = useMemo(
    () => (me ? enrollments.filter((e) => e.studentId === me.id).map((e) => ({ e, a: activities[e.activityId] })).filter((x) => x.a) : []),
    [me, enrollments, activities],
  );

  const id = STEPS[idx];
  const validate = (): string | null => {
    if (id === "code" && !fam) return "That code didn't match a family. Ask your parent for theirs (demo code: KAI-2048).";
    if (id === "profile" && !name.trim()) return "Add your first name.";
    return null;
  };
  const error = tried ? validate() : failed && id === "code" ? "We couldn't link that code. Check it and try again." : null;
  const go = (d: 1 | -1) => { setDir(d); setTried(false); setIdx((i) => Math.max(0, Math.min(STEPS.length - 1, i + d))); };
  const next = () => {
    if (id === "done") {
      if (complete(code, name)) router.push("/student");
      else { setFailed(true); setDir(-1); setIdx(1); }
      return;
    }
    if (validate()) { setTried(true); return; }
    setFailed(false);
    go(1);
  };

  if (!hydrated) return <FlowSkeleton />;

  const body: Record<(typeof STEPS)[number], { title: string; lede?: string; node: ReactNode }> = {
    role: {
      title: "Welcome. You're joining as a student.",
      lede: "Kairos shows you who is picking you up and when, with a live map when the ride starts. Your parent sets up the family. You just need their code.",
      node: <div className="flex items-center gap-4 rounded-[22px] bg-glacier p-5"><GraduationCap className="size-8 shrink-0 text-aegean" aria-hidden /><p className="text-[15px] leading-relaxed text-ink-2">This takes about a minute.</p></div>,
    },
    code: {
      title: "Enter your family code.",
      lede: "Your parent can find it in their Kairos profile.",
      node: (
        <Field label="Family code" hint="Demo code: KAI-2048">
          <Input value={code} onChange={(e) => { setCode(e.target.value); setFailed(false); }} placeholder="KAI-0000" autoCapitalize="characters" autoComplete="off" className="text-[20px] font-semibold uppercase tracking-[0.12em] tnum" invalid={!!error} />
        </Field>
      ),
    },
    profile: {
      title: fam ? `Which one are you in the ${fam.name} family?` : "Confirm your profile.",
      node: (
        <div className="grid gap-5">
          {kids.length > 0 && (
            <div role="radiogroup" aria-label="Students in this family" className="flex flex-wrap gap-2">
              {kids.map((k) => (
                <Chip key={k.id} selected={name.trim().toLowerCase() === k.firstName.toLowerCase()} onClick={() => setName(k.firstName)} icon={<Avatar user={k} size="xs" />}>{k.firstName}</Chip>
              ))}
            </div>
          )}
          <Field label="Your first name" hint={me ? `Linked to your profile${me.grade ? ` · ${me.grade} grade` : ""}.` : fam ? `We'll add you to the ${fam.name} family.` : undefined}>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
          </Field>
        </div>
      ),
    },
    activities: {
      title: me ? "Here's your week." : "Your activities will show up here.",
      lede: me ? "Your parent added these. They're read-only here, so ask them to change anything." : "Once your parent adds your activities, they'll appear on your schedule.",
      node: mine.length ? (
        <ul className="divide-y divide-line-2 border-y border-line-2">
          {mine.map(({ e, a }) => (
            <li key={e.id} className="py-4">
              <p className="text-[17px] font-semibold text-ink">{a.name}</p>
              <p className="mt-0.5 text-[14px] text-ink-2 tnum">{a.days.map((d) => WD[d]).join(", ")} · {fmtTime(a.start)}–{fmtTime(a.end)}</p>
              <p className="mt-0.5 text-[13px] text-ink-3">{[e.needsDropoff && "Drop-off", e.needsPickup && "Pickup"].filter(Boolean).join(" and ")} needed</p>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-[18px] bg-glacier p-4 text-[14px] leading-relaxed text-ink-2">Nothing to review yet.</p>,
    },
    permissions: {
      title: "Notifications and location.",
      lede: "Both are only for rides you're on.",
      node: (
        <div className="divide-y divide-line-2 border-y border-line-2">
          <Perm icon={<BellRing className="size-5" aria-hidden />} title="Ride notifications" body="Know when your driver leaves, is close, and has arrived." checked={notif} onChange={setNotif} />
          <Perm icon={<MapPin className="size-5" aria-hidden />} title="Ride-only location" body="Your location is shared with your guardians only during an active ride, and stops when you're dropped off." checked={loc} onChange={setLoc} />
        </div>
      ),
    },
    done: {
      title: `You're in${name ? `, ${name.trim()}` : ""}.`,
      lede: "Your schedule and rides are ready.",
      node: <div className="flex items-center gap-4 rounded-[22px] bg-glacier p-5">{me && <Avatar user={me} size="lg" />}<p className="text-[15px] leading-relaxed text-ink-2">{fam ? `${fam.name} family` : "Your family"} · Notifications {notif ? "on" : "off"} · Ride-only location {loc ? "on" : "off"}</p></div>,
    },
  };

  const b = body[id];
  return (
    <OnboardingShell
      step={idx} total={STEPS.length} dir={dir} stepKey={id} title={b.title} lede={b.lede}
      onBack={idx > 0 ? () => go(-1) : undefined} onNext={next} error={error}
      nextLabel={id === "role" ? "Get started" : id === "done" ? "Open my home" : "Continue"}
      skipLabel="Skip setup — use demo account" onSkip={() => { loadDemo("student"); router.push("/student"); }}
    >
      {b.node}
    </OnboardingShell>
  );
}
