"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { api, fetcher } from "@/lib/api";
import { fmtStamp } from "@/lib/format";
import type { AuditEntry, User, Verification } from "@/lib/types";
import AuditTable, { VerificationBanner } from "@/components/case/AuditTable";
import { Button, ConfirmDialog, Field, FormError, PageHeader, PageSkeleton, Panel, Tag, inputClass } from "@/components/ui";

function describeAgent(ua: string) {
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return [browser, os].filter(Boolean).join(" on ");
}

export default function Account() {
  const router = useRouter();
  const { data: me, mutate: mutateMe } = useSWR<{ user: User }>("/api/auth/me", fetcher);
  const { data: sessions, mutate: mutateSessions } = useSWR<{ sessions: { id: string; created_at: string; user_agent: string; current: boolean }[] }>("/api/auth/sessions", fetcher);
  const { data: activity } = useSWR<{ entries: AuditEntry[]; verification: Verification }>("/api/auth/activity", fetcher);

  const [name, setName] = useState<string | null>(null);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwDone, setPwDone] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [delPw, setDelPw] = useState("");
  const [delError, setDelError] = useState<string | null>(null);

  if (!me) return <PageSkeleton />;
  const user = me.user;

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("name");
    setProfileMsg(null);
    try {
      await api("/api/auth/me", { method: "PATCH", body: { name: name ?? user.name } });
      await mutateMe();
      setProfileMsg("Saved.");
    } catch (err) {
      setProfileMsg((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwDone(false);
    if (pw.next !== pw.confirm) {
      setPwError("The new passwords don't match.");
      return;
    }
    setBusy("pw");
    try {
      await api("/api/auth/password", { body: { current: pw.current, new: pw.next } });
      setPw({ current: "", next: "", confirm: "" });
      setPwDone(true);
      await mutateSessions();
    } catch (err) {
      setPwError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const signOutOthers = async () => {
    setBusy("others");
    try {
      await api("/api/auth/logout-others", { method: "POST" });
      await mutateSessions();
    } finally {
      setBusy(null);
    }
  };

  const deleteAccount = async () => {
    setBusy("delete");
    setDelError(null);
    try {
      await api("/api/auth/delete-account", { body: { password: delPw } });
      router.replace("/register");
      router.refresh();
    } catch (err) {
      setDelError((err as Error).message);
      setBusy(null);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Account" description={`Signed in as ${user.email}. Member since ${fmtStamp(user.created_at).split(",")[0]}.`} />

      <Panel title="Profile">
        <form onSubmit={saveName} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Name" htmlFor="name">
              <input id="name" required maxLength={120} value={name ?? user.name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Button type="submit" busy={busy === "name"}>
            Save
          </Button>
        </form>
        {profileMsg && <p className="mt-2 text-[12.5px] text-muted">{profileMsg}</p>}
      </Panel>

      <Panel title="Password">
        <form onSubmit={changePassword} className="space-y-4">
          <Field label="Current password" htmlFor="cur">
            <input id="cur" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password" htmlFor="new" hint="At least 10 characters.">
              <input id="new" type="password" autoComplete="new-password" required minLength={10} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm">
              <input id="confirm" type="password" autoComplete="new-password" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <FormError message={pwError} />
          {pwDone && <p className="text-[12.5px] text-accent">Password changed. Other browsers have been signed out.</p>}
          <div className="flex justify-end">
            <Button type="submit" variant="primary" busy={busy === "pw"}>
              Change password
            </Button>
          </div>
        </form>
      </Panel>

      <Panel
        title="Signed-in browsers"
        bodyClassName="p-0"
        meta={
          sessions && sessions.sessions.length > 1 ? (
            <Button variant="ghost" className="h-7 px-2" onClick={signOutOthers} busy={busy === "others"}>
              Sign out others
            </Button>
          ) : undefined
        }
      >
        <ul className="divide-y divide-line">
          {(sessions?.sessions ?? []).map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
              <span>{describeAgent(s.user_agent)}</span>
              <span className="flex items-center gap-2 text-[12.5px] text-dim">
                {s.current && <Tag color="var(--color-accent)">This browser</Tag>}
                Since {fmtStamp(s.created_at)}
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      {activity && (
        <section className="space-y-3">
          <h2 className="text-[13px] font-medium">Account activity</h2>
          <VerificationBanner v={activity.verification} />
          <AuditTable entries={activity.entries} />
        </section>
      )}

      <Panel title="Delete account">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-muted">Deletes your account, every case and every document in it. This cannot be undone.</p>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            Delete account
          </Button>
        </div>
      </Panel>

      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} onConfirm={deleteAccount} busy={busy === "delete"} error={delError} title="Delete your account?" confirmLabel="Delete everything">
        <p>All cases, evidence and activity logs will be permanently deleted.</p>
        <Field label="Enter your password to confirm" htmlFor="del-pw">
          <input id="del-pw" type="password" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} className={inputClass} />
        </Field>
      </ConfirmDialog>
    </div>
  );
}
