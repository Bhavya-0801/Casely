"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/api";
import type { AuditEntry, Verification } from "@/lib/types";
import { useCase } from "@/components/case/CaseProvider";
import AuditTable, { VerificationBanner } from "@/components/case/AuditTable";
import { PageHeader, Spinner } from "@/components/ui";

export default function Activity() {
  const { m } = useCase();
  const { data, error } = useSWR<{ entries: AuditEntry[]; verification: Verification }>(`/api/cases/${m.case.id}/activity`, fetcher, { refreshInterval: 15000 });
  return (
    <div className="space-y-6">
      <PageHeader title="Activity" description="Every upload, view, download, question, edit and deletion in this case, in a hash-chained log that cannot be edited without detection." />
      {error ? (
        <p className="text-[13px] text-loss">{error.message}</p>
      ) : !data ? (
        <div className="flex items-center gap-2 text-[13px] text-dim">
          <Spinner /> Verifying the log…
        </div>
      ) : (
        <>
          <VerificationBanner v={data.verification} />
          <AuditTable entries={data.entries} />
        </>
      )}
    </div>
  );
}
