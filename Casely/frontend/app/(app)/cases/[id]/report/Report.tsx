"use client";

import type { ReactNode } from "react";
import { Printer } from "lucide-react";
import { api } from "@/lib/api";
import { eventTime, fmtDate, fmtDuration, fmtShortDate, fmtStamp, money } from "@/lib/format";
import { useCase } from "@/components/case/CaseProvider";
import { Button, ENTITY_TYPE_LABEL, PageHeader } from "@/components/ui";

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-5">
      <h2 className="mb-3 flex gap-3 text-[14px] font-semibold">
        <span className="num w-5 font-mono font-normal text-dim">{n}</span>
        {title}
      </h2>
      <div className="pl-8 text-[13.5px] leading-relaxed">{children}</div>
    </section>
  );
}

export default function Report() {
  const { m } = useCase();
  const c = m.case;
  const cur = c.currency;
  const parties = m.entities.filter((e) => e.type === "person" || e.type === "organization");
  let n = 0;

  const print = () => {
    api(`/api/cases/${c.id}/activity`, { body: { action: "report.printed", target: `${c.ref} report` } }).catch(() => {});
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Report"
          description="Generated from the current case record. Print it or save it as a PDF; it prints as a plain black-on-white document."
          actions={
            <Button variant="primary" onClick={print}>
              <Printer className="size-3.5" /> Print or save PDF
            </Button>
          }
        />
      </div>

      <article className="print-sheet mx-auto max-w-[820px] space-y-6 rounded-lg border border-line bg-surface px-6 py-8 sm:px-10">
        <header className="space-y-1">
          <div className="flex justify-between font-mono text-[11.5px] text-dim">
            <span>CASE REPORT</span>
            <span>{c.ref}</span>
          </div>
          <h1 className="pt-2 text-[24px] font-semibold tracking-[-0.01em]">{c.title}</h1>
          <p className="text-[13px] text-muted">{[c.category, c.location, c.status === "open" ? "Open" : "Closed"].filter(Boolean).join(" · ")}</p>
          <p className="pt-3 text-[12px] text-dim">
            Prepared {fmtStamp(new Date().toISOString())} from {m.documents.length} source document{m.documents.length === 1 ? "" : "s"}. This report records what the
            evidence shows. It does not state that anyone is guilty.
          </p>
        </header>

        {c.summary && (
          <Section n={++n} title="Summary">
            <p>{c.summary}</p>
            {c.reported_loss ? <p className="mt-2">Reported loss: {money(c.reported_loss, cur)}.</p> : null}
          </Section>
        )}

        {!!c.brief.findings?.length && (
          <Section n={++n} title="Findings">
            <ol className="list-decimal space-y-1.5 pl-4 marker:text-dim">
              {c.brief.findings.map((f, i) => (
                <li key={i}>
                  {f.text} {f.docs.length > 0 && <span className="font-mono text-[11.5px] text-dim">[{f.docs.join(", ")}]</span>}
                </li>
              ))}
            </ol>
          </Section>
        )}

        {parties.length > 0 && (
          <Section n={++n} title="Parties and identifiers">
            <table className="table">
              <tbody>
                {parties.map((p) => (
                  <tr key={p.id}>
                    <td className="w-44 font-medium">{p.label}</td>
                    <td className="text-muted">{p.role}</td>
                    <td className="font-mono text-[12px] text-muted">{m.identifiersOf(p.id).map((x) => `${x.label} (${ENTITY_TYPE_LABEL[x.type].toLowerCase()})`).join(", ") || "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        )}

        <Section n={++n} title="Evidence">
          {m.documents.length ? (
            <table className="table">
              <tbody>
                {m.documents.map((d) => (
                  <tr key={d.id}>
                    <td className="w-10 font-mono text-[12px] text-dim">{d.code}</td>
                    <td>
                      <div>{d.kind || d.filename}</div>
                      <div className="font-mono text-[11px] text-dim">
                        {d.filename}
                        {d.ref && ` · ${d.ref}`}
                      </div>
                      <div className="break-all font-mono text-[10.5px] text-dim">SHA-256 {d.sha256}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-muted">No documents.</p>
          )}
        </Section>

        {m.transfers.length > 0 && (
          <Section n={++n} title="Transactions">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>From → To</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {m.transfers.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap">{t.occurred_at ? fmtShortDate(t.occurred_at) : "–"}</td>
                    <td>
                      {m.label(t.source)} → {m.label(t.target)}
                    </td>
                    <td className="num text-right font-mono">{money(t.amount!, cur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        )}

        {m.calls.length > 0 && (
          <Section n={++n} title="Communications">
            <table className="table">
              <tbody>
                {m.calls.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{l.occurred_at ? `${fmtShortDate(l.occurred_at)} ${l.occurred_at.slice(11, 16)}` : "–"}</td>
                    <td>
                      {m.label(l.source)} → {m.label(l.target)}
                    </td>
                    <td className="num text-right font-mono">{l.duration_seconds != null ? fmtDuration(l.duration_seconds) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-muted">Metadata only; no content or speaker identity is recorded.</p>
          </Section>
        )}

        {m.events.length > 0 && (
          <Section n={++n} title="Chronology">
            <ul className="space-y-1">
              {m.events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="num w-28 shrink-0 font-mono text-[12px] text-dim">
                    {fmtShortDate(e.at)} {e.date_only ? "" : eventTime(e)}
                  </span>
                  <span>
                    {e.title}
                    {e.basis === "testimony" && <span className="text-dim"> (witness)</span>}
                    {m.doc(e.doc_id) && <span className="font-mono text-[11px] text-dim"> [{m.doc(e.doc_id)!.code}]</span>}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {!!c.brief.open_questions?.length && (
          <Section n={++n} title="Open questions">
            <ul className="list-disc space-y-1.5 pl-4 marker:text-dim">
              {c.brief.open_questions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </Section>
        )}

        <Section n={++n} title="Limitations">
          <p>
            Entities, links and events were extracted from the listed documents and kept only where supporting text was found in them. Records of access, contact,
            ownership or presence establish association, not identity of the actor or intent. Every association requires corroboration before it supports a
            conclusion about any individual.
          </p>
        </Section>

        <footer className="border-t border-line pt-4 font-mono text-[11px] text-dim">
          {c.ref} · case opened {fmtDate(c.created_at)} · Casely
        </footer>
      </article>
    </div>
  );
}
