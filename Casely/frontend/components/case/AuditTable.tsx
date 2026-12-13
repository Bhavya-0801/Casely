"use client";

import { ShieldAlert, ShieldCheck } from "lucide-react";
import { fmtStamp } from "@/lib/format";
import type { AuditEntry, Verification } from "@/lib/types";

const LABELS: Record<string, string> = {
  "account.created": "Account created",
  signed_in: "Signed in",
  "password.changed": "Password changed",
  "case.created": "Case created",
  "case.updated": "Case details edited",
  "case.deleted": "Case deleted",
  "document.uploaded": "Evidence uploaded",
  "document.viewed": "Evidence opened",
  "document.downloaded": "Original downloaded",
  "document.deleted": "Evidence deleted",
  "document.reprocessed": "Evidence re-analysed",
  "ai.question": "Question asked",
  "brief.generated": "Brief refreshed",
  "entity.added": "Entity added",
  "entity.edited": "Entity edited",
  "entity.deleted": "Entity deleted",
  "link.deleted": "Link removed",
  "event.deleted": "Event removed",
  "report.printed": "Report printed",
};

export function VerificationBanner({ v }: { v: Verification }) {
  return v.intact ? (
    <div className="flex items-start gap-3 rounded-md border border-line bg-surface px-4 py-3 text-[13px]" style={{ boxShadow: "inset 2px 0 0 var(--color-accent)" }}>
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" />
      <div>
        <span className="font-medium">Chain intact.</span>{" "}
        <span className="text-muted">
          All {v.count} entries were re-hashed and match. Each entry&apos;s SHA-256 covers the one before it, so any edit, deletion or reordering would show here.
        </span>
        {v.head && <div className="mt-1 break-all font-mono text-[11px] text-dim">Head {v.head}</div>}
      </div>
    </div>
  ) : (
    <div className="flex items-start gap-3 rounded-md border border-loss/40 bg-loss/10 px-4 py-3 text-[13px] text-loss">
      <ShieldAlert className="mt-0.5 size-4 shrink-0" />
      <div>
        <span className="font-medium">Chain broken at entry #{v.broken_at}.</span> The log has been altered outside Casely since that entry was written.
      </div>
    </div>
  );
}

export default function AuditTable({ entries }: { entries: AuditEntry[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="overflow-x-auto">
        <table className="table min-w-[720px]">
          <thead>
            <tr>
              <th className="w-44">Time</th>
              <th className="w-44">Action</th>
              <th>Detail</th>
              <th className="w-48">By</th>
              <th className="w-24">Hash</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="num whitespace-nowrap font-mono text-[12px] text-muted">{fmtStamp(e.at)}</td>
                <td className="whitespace-nowrap">{LABELS[e.action] ?? e.action}</td>
                <td className="max-w-[420px] break-words text-muted">{e.target}</td>
                <td className="truncate text-[12.5px] text-dim">{e.actor}</td>
                <td className="font-mono text-[11px] text-dim" title={e.hash}>
                  {e.hash.slice(0, 10)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
