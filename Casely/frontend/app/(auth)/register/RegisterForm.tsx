"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Field, FormError, inputClass } from "@/components/ui";

export default function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setError("The passwords don't match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/register", { body: { name, email, password } });
      router.replace("/cases");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-[-0.01em]">Create your account</h2>
      <p className="mt-1 text-[13.5px] text-muted">Your workspace starts with a sample case so you can see how everything fits together.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Full name" htmlFor="name">
          <input id="name" autoComplete="name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Work email" htmlFor="email">
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 10 characters. A short phrase works well.">
          <input id="password" type="password" autoComplete="new-password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm">
          <input id="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
        </Field>
        <FormError message={error} />
        <Button type="submit" variant="primary" busy={busy} className="h-9 w-full">
          Create account
        </Button>
      </form>
      <p className="mt-6 text-[13px] text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-fg underline decoration-line-strong underline-offset-[3px] hover:decoration-fg">
          Sign in
        </Link>
      </p>
    </div>
  );
}
