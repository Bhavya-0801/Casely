"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Plus, Search } from "lucide-react";
import { api, fetcher } from "@/lib/api";
import { relative, shortMoney } from "@/lib/format";
import type { CaseSummary } from "@/lib/types";
import { Button, Dialog, EmptyState, ErrorState, PageHeader, PageSkeleton, Tag, inputClass } from "@/components/ui";
import CaseForm from "@/components/case/CaseForm";

export default function CaseList() {
  const router = useRouter();
  const { data, error, mutate } = useSWR<{ cases: CaseSummary[] }>("/api/cases", fetcher);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");

  const cases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.cases ?? []).filter((c) => !q || `${c.title} ${c.ref} ${c.category} ${c.location}`.toLowerCase().includes(q));
  }, [data, query]);

  if (error) return <ErrorState error={error} />;
  if (!data) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cases"
        description={`${data.cases.length} case${data.cases.length === 1 ? "" : "s"} in your workspace.`}
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="size-4" /> New case
          </Button>
        }
      />

      {data.cases.length === 0 ? (
        <EmptyState
          title="No cases yet"
          action={
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus className="size-4" /> New case
            </Button>
          }
        >
          Create a case, then upload the documents you have. Casely reads them and builds the timeline, network and money trail.
        </EmptyState>
      ) : (
        <>
          {data.cases.length > 5 && (
            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter cases" aria-label="Filter cases" className={inputClass + " pl-8"} />
            </div>
          )}
          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="overflow-x-auto">
              <table className="table min-w-[720px]">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Case</th>
                    <th>Status</th>
                    <th className="text-right">Evidence</th>
                    <th className="text-right">Reported loss</th>
                    <th className="text-right">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.map((c) => (
                    <tr key={c.id} className="cursor-pointer" onClick={() => router.push(`/cases/${c.id}`)}>
                      <td className="whitespace-nowrap font-mono text-[12.5px] text-muted">{c.ref}</td>
                      <td>
                        <Link href={`/cases/${c.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                          {c.title}
                        </Link>
                        {c.is_sample && (
                          <span className="ml-2">
                            <Tag>Sample</Tag>
                          </span>
                        )}
                        <div className="text-[12.5px] text-dim">{[c.category, c.location].filter(Boolean).join(" · ") || "No details yet"}</div>
                      </td>
                      <td>
                        <Tag color={c.status === "open" ? "var(--color-accent)" : undefined}>{c.status === "open" ? "Open" : "Closed"}</Tag>
                      </td>
                      <td className="num text-right font-mono text-muted">{c.counts.documents ?? 0}</td>
                      <td className="num text-right font-mono">{c.reported_loss ? shortMoney(c.reported_loss, c.currency) : "–"}</td>
                      <td className="whitespace-nowrap text-right text-muted">{relative(c.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {cases.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-dim">No cases match “{query}”.</p>}
          </div>
        </>
      )}

      <Dialog open={creating} onClose={() => setCreating(false)} title="New case">
        <CaseForm
          submitLabel="Create case"
          onCancel={() => setCreating(false)}
          onSubmit={async (v) => {
            const { case: c } = await api<{ case: CaseSummary }>("/api/cases", { body: v });
            await mutate();
            router.push(`/cases/${c.id}/evidence`);
          }}
        />
      </Dialog>
    </div>
  );
}
