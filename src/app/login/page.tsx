"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { useKairos } from "@/lib/store";
import AuthShell, { DemoLink } from "@/components/onboarding/AuthShell";

export default function LoginPage() {
  const router = useRouter();
  const signIn = useKairos((s) => s.signIn);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<{ email?: string; password?: string }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof err = {};
    if (!email.trim()) next.email = "Enter your email.";
    if (!password) next.password = "Enter your password.";
    if (!next.email && !next.password && !signIn(email)) {
      next.email = "We couldn't find an account with that email. Try maya@kairos.demo (parent) or theo@kairos.demo (student), or create an account.";
    }
    setErr(next);
    if (next.email || next.password) return;
    const s = useKairos.getState();
    const role = s.currentUserId ? s.users[s.currentUserId]?.role : "parent";
    router.push(role === "student" ? "/student" : "/parent");
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to see this week's rides and what's happening right now."
      footer={<>New to Kairos? <Link href="/signup" className="font-medium text-aegean hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field label="Email" error={err.email}>
          <Input type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} invalid={!!err.email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" error={err.password} hint="This prototype accepts any password.">
          <Input type="password" autoComplete="current-password" value={password} invalid={!!err.password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" size="lg" className="mt-2 w-full">Log in</Button>
      </form>
      <DemoLink />
    </AuthShell>
  );
}
