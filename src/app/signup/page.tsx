"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { GraduationCap, UsersRound } from "lucide-react";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { cx } from "@/components/ui/cx";
import type { Role } from "@/lib/types";
import AuthShell, { DemoLink } from "@/components/onboarding/AuthShell";
import { saveSignup } from "@/components/onboarding/signup";
import { demoSignup } from "@/lib/demo";

const ROLES: { value: Role; title: string; body: string; icon: typeof UsersRound }[] = [
  { value: "parent", title: "Parent", body: "Coordinate rides and follow them live.", icon: UsersRound },
  { value: "student", title: "Student", body: "Get picked up and know who's coming.", icon: GraduationCap },
];

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("parent");
  const [err, setErr] = useState<Record<string, string>>({});

  useEffect(() => {
    const d = demoSignup(); // demo mode only (sessionStorage, client-side)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (d) { setName(d.name); setEmail(d.email); setPassword(d.password); }
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Tell us your name.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid email address.";
    if (password.length < 1) next.password = "Choose a password.";
    setErr(next);
    if (Object.keys(next).length) return;
    saveSignup({ name: name.trim(), email: email.trim(), role });
    router.push(`/onboarding/${role}`);
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="A few quick questions and your family is set up."
      footer={<>Already have an account? <Link href="/login" className="font-medium text-aegean hover:underline">Log in</Link></>}
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field label="Full name" error={err.name}>
          <Input autoComplete="name" value={name} invalid={!!err.name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email" error={err.email}>
          <Input type="email" autoComplete="email" inputMode="email" value={email} invalid={!!err.email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" error={err.password} hint="This prototype accepts any password." className="demo:[&>span:last-child]:hidden">
          <Input type="password" autoComplete="new-password" value={password} invalid={!!err.password} onChange={(e) => setPassword(e.target.value)} />
        </Field>

        <fieldset className="mt-1">
          <legend className="mb-1.5 text-[13px] font-medium text-ink-2">I am a</legend>
          <div role="radiogroup" aria-label="Account type" className="grid grid-cols-2 gap-3">
            {ROLES.map((r) => {
              const on = role === r.value;
              return (
                <motion.button
                  key={r.value} type="button" role="radio" aria-checked={on} onClick={() => setRole(r.value)} whileTap={{ scale: 0.98 }}
                  className={cx(
                    "rounded-[18px] border p-4 text-left transition-colors duration-150",
                    on ? "border-aegean bg-glacier shadow-[inset_0_0_0_1px_var(--color-aegean)]" : "border-line-2 bg-white hover:bg-marble",
                  )}
                >
                  <r.icon className={cx("size-5", on ? "text-aegean" : "text-ink-3")} aria-hidden />
                  <span className="mt-3 block text-[16px] font-semibold text-ink">{r.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">{r.body}</span>
                </motion.button>
              );
            })}
          </div>
        </fieldset>

        <Button type="submit" size="lg" className="mt-2 w-full">Continue</Button>
      </form>
      <DemoLink />
    </AuthShell>
  );
}
