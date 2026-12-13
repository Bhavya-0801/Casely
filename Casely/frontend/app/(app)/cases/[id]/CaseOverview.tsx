"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { money, relative } from "@/lib/format";
import { useCase } from "@/components/case/CaseProvider";
import Uploader from "@/components/case/Uploader";
import WindowChart, { busiestDay } from "@/components/WindowChart";
import { Button, ButtonLink, Callout, DocRef, FormError, PageHeader, Panel, Stat, StatusBadge } from "@/components/ui";

export default function CaseOverview() {
  const { m, refresh, base } = useCase();
  const c = m.case;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const people = m.entities.filter((e) => e.type === "person" || e.type === "organization").length;
  const processing = m.documents.filter((d) => d.status === "queued" || d.status === "processing").length;

  const regenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/cases/${c.id}/brief`, { method: "POST" });
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const meta = [c.category, c.location, c.ref].filter(Boolean).join(" · ");

  return (
    <div className="space-y-6">
      <PageHeader
        title={c.title}
        description={meta}
        actions={
          <>
            <ButtonLink href={`${base}/ask`}>Ask the record</ButtonLink>
            <ButtonLink href={`${base}/evidence`} variant="primary">
              Add evidence
            </ButtonLink>
          </>
        }
      />

      {processing > 0 && (
        <Callout title={`Analysing ${processing} document${processing > 1 ? "s" : ""}.`} tone="var(--color-comms)">
          Entities, events and links will appear on their own as each one finishes.
        </Callout>
      )}

      {m.documents.length === 0 ? (
        <Panel title="Start with the evidence">
          <p className="mb-4 max-w-2xl text-[13.5px] text-muted">
            Upload the documents you have: the complaint, bank statements, call records, access logs, statements. Casely reads each one, extracts the people,
            identifiers, events and links it records, and keeps only items it can trace back to quoted text.
          </p>
          <Uploader caseId={c.id} onUploaded={() => refresh()} />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-lg border border-line bg-surface p-5 sm:grid-cols-3 xl:grid-cols-6">
            {c.reported_loss ? (
              <Stat label="Reported loss" value={money(c.reported_loss, c.currency)} tone="var(--color-loss)" />
            ) : (
              <Stat label="Transfers" value={m.transfers.length} note="Recorded money movements" />
            )}
            <Stat label="Evidence" value={m.documents.length} note="Source documents" />
            <Stat label="People" value={people} note="People and organisations" />
            <Stat label="Identifiers" value={m.entities.length - people} note="Phones, accounts, devices…" />
            <Stat label="Events" value={m.events.length} note="Dated records" />
            <Stat label="Links" value={m.links.length} note="Documented relationships" />
          </div>

          {busiestDay(m.events) && (
            <Panel
              title="Busiest day"
              meta={
                <Link href={`${base}/timeline`} className="inline-flex items-center gap-1 hover:text-fg">
                  Full timeline <ArrowRight className="size-3.5" />
                </Link>
              }
            >
              <WindowChart events={m.events} base={base} />
            </Panel>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <Panel
                title="Case brief"
                meta={
                  m.ai_enabled ? (
                    <span className="flex items-center gap-3">
                      {c.brief_updated_at && <span className="hidden sm:inline">Updated {relative(c.brief_updated_at)}</span>}
                      <Button variant="ghost" className="h-7 px-2" onClick={regenerate} busy={busy} disabled={processing > 0}>
                        {!busy && <RefreshCw className="size-3.5" />} Refresh
                      </Button>
                    </span>
                  ) : undefined
                }
              >
                <FormError message={error} />
                <p className="text-[14px] leading-relaxed">
                  {c.summary || (m.ai_enabled ? "The brief is generated once the first document has been analysed." : "No summary yet. Add one in Case settings.")}
                </p>
              </Panel>

              <Panel title="Findings" bodyClassName="p-0">
                {c.brief.findings?.length ? (
                  <ol className="divide-y divide-line">
                    {c.brief.findings.map((f, i) => (
                      <li key={i} className="flex gap-4 px-4 py-3.5">
                        <span className="num w-4 shrink-0 font-mono text-[12px] text-dim">{i + 1}</span>
                        <p className="flex-1 text-[13.5px] leading-relaxed">{f.text}</p>
                        <span className="flex shrink-0 gap-1">
                          {f.docs.map((code) => {
                            const d = m.docByCode(code);
                            return d ? <DocRef key={code} base={base} id={d.id} code={code} title={d.filename} /> : null;
                          })}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="px-4 py-4 text-[13px] text-dim">{m.ai_enabled ? "Findings appear after analysis." : "AI analysis is not enabled on the server."}</p>
                )}
              </Panel>
            </div>

            <div className="space-y-6 lg:col-span-5">
              <Panel title="Open questions" bodyClassName="p-0">
                {c.brief.open_questions?.length ? (
                  <ul className="divide-y divide-line">
                    {c.brief.open_questions.map((q, i) => (
                      <li key={i} className="px-4 py-3 text-[13.5px] leading-relaxed text-muted">
                        {q}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-4 text-[13px] text-dim">None recorded yet.</p>
                )}
              </Panel>

              <Panel
                title="Evidence"
                bodyClassName="p-0"
                meta={
                  <Link href={`${base}/evidence`} className="inline-flex items-center gap-1 hover:text-fg">
                    Open <ArrowRight className="size-3.5" />
                  </Link>
                }
              >
                <ul className="divide-y divide-line">
                  {m.documents.map((d) => (
                    <li key={d.id}>
                      <Link href={`${base}/evidence?doc=${d.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-raised/50">
                        <span className="w-6 font-mono text-[11.5px] text-dim">{d.code}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px]">{d.kind || d.filename}</span>
                          {d.kind && <span className="block truncate font-mono text-[11px] text-dim">{d.filename}</span>}
                        </span>
                        {d.status !== "ready" && <StatusBadge status={d.status} />}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
