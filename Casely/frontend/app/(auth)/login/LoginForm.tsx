"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button, Field, FormError, inputClass } from "@/components/ui";

export function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/cases";
}

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", { body: { email, password } });
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-[-0.01em]">Sign in</h2>
      <p className="mt-1 text-[13.5px] text-muted">Welcome back. Sign in to your workspace.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Password" htmlFor="password">
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
        <FormError message={error} />
        <Button type="submit" variant="primary" busy={busy} className="h-9 w-full">
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-[13px] text-muted">
        New to Casely?{" "}
        <Link href="/register" className="text-fg underline decoration-line-strong underline-offset-[3px] hover:decoration-fg">
          Create an account
        </Link>
      </p>
    </div>
  );
}
