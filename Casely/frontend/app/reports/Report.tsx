"use client";

import type { ReactNode } from "react";
import { Printer } from "lucide-react";
import {
  ACCOUNT_POSITIONS, CALLS, CASE, DOCUMENTS, EVENTS, KEY_FINDINGS, ONWARD_TOTAL, OPEN_QUESTIONS, PEOPLE,
  REPORTED_LOSS, TRANSFERS, entityById, fmtDate, fmtDuration, fmtShortDate, fmtTime, identifiersOf, inr,
} from "@/lib/case";
import { Button, PageHeader } from "@/components/ui";
import { logActivity } from "@/lib/activity";

const label = (id: string) => entityById(id)?.label ?? id;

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
  const print = () => {
    logActivity("Printed report", CASE.ref);
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Report"
          description="Generated from the case record. Use Print to save it as a PDF; the page prints as a plain black-on-white document."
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
            <span>{CASE.ref}</span>
          </div>
          <h1 className="pt-2 text-[24px] font-semibold tracking-[-0.01em]">{CASE.title}</h1>
          <p className="text-[13px] text-muted">
            {CASE.station} · {CASE.firRef} · {CASE.sections}
          </p>
          <p className="pt-3 text-[12px] text-dim">
            Demonstration record. Every person, account and event in this report is fictional. This report does not state that anyone is guilty.
          </p>
        </header>

        <Section n={1} title="Summary">
          <p>{CASE.summary}</p>
        </Section>

        <Section n={2} title="Findings">
          <ol className="list-decimal space-y-1.5 pl-4 marker:text-dim">
            {KEY_FINDINGS.map((f) => (
              <li key={f.text}>
                {f.text} <span className="font-mono text-[11.5px] text-dim">[{f.doc}]</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section n={3} title="Parties and identifiers">
          <table className="table">
            <tbody>
              {PEOPLE.map((p) => (
                <tr key={p.id}>
                  <td className="w-40 font-medium">{p.label}</td>
                  <td className="text-muted">{p.role}</td>
                  <td className="font-mono text-[12px] text-muted">{identifiersOf(p.id).map((x) => x.label).join(", ") || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section n={4} title="Evidence">
          <table className="table">
            <tbody>
              {DOCUMENTS.map((d) => (
                <tr key={d.id}>
                  <td className="w-10 font-mono text-[12px] text-dim">{d.id}</td>
                  <td>
                    <div>{d.kind}</div>
                    <div className="font-mono text-[11.5px] text-dim">
                      {d.file} · {d.ref}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section n={5} title="Transactions">
          <p className="mb-3 text-muted">
            Reported loss {inr(REPORTED_LOSS)} across three debits. A further {inr(ONWARD_TOTAL)} moved between recipient accounts; this is part of the same money, not
            additional loss.
          </p>
          <table className="table">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Date</th>
                <th>From → To</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {TRANSFERS.map((t) => (
                <tr key={t.id}>
                  <td className="font-mono text-[12px]">{t.id}</td>
                  <td className="whitespace-nowrap">{fmtShortDate(t.date)}</td>
                  <td>
                    {label(t.from)} → {label(t.to)} {t.kind === "onward" && <span className="text-dim">(onward)</span>}
                  </td>
                  <td className="num text-right font-mono">{inr(t.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-muted">
            End positions:{" "}
            {ACCOUNT_POSITIONS.map((p) => `${label(p.account)} (${label(p.holder)}) ${inr(p.held)}`).join("; ")}.
          </p>
        </Section>

        <Section n={6} title="Communications">
          <table className="table">
            <tbody>
              {CALLS.map((c) => (
                <tr key={c.id}>
                  <td className="font-mono text-[12px]">{c.id}</td>
                  <td className="whitespace-nowrap">
                    {fmtShortDate(c.date)} {c.time}
                  </td>
                  <td>
                    {label(c.from)} ({label(entityById(c.from)!.owner!)}) → {label(c.to)} ({label(entityById(c.to)!.owner!)})
                  </td>
                  <td className="num text-right font-mono">{fmtDuration(c.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-muted">Metadata only; no content or speaker identity is recorded.</p>
        </Section>

        <Section n={7} title="Chronology">
          <ul className="space-y-1">
            {EVENTS.map((e) => (
              <li key={e.id} className="flex gap-3">
                <span className="num w-28 shrink-0 font-mono text-[12px] text-dim">
                  {fmtShortDate(e.at)} {e.dateOnly ? "" : fmtTime(e.at)}
                </span>
                <span>
                  {e.title}
                  {e.basis === "Testimony" && <span className="text-dim"> (witness)</span>}
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section n={8} title="Open questions">
          <ul className="list-disc space-y-1.5 pl-4 marker:text-dim">
            {OPEN_QUESTIONS.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </Section>

        <Section n={9} title="Limitations">
          <p>
            The access log records a credential and a device, not the operator. The CCTV places a vehicle, not a person. Call records show contact, not content. The
            witness could identify no one. Every association in this report requires corroboration before it can support a conclusion about any individual.
          </p>
        </Section>

        <footer className="border-t border-line pt-4 font-mono text-[11px] text-dim">
          Prepared with Casely from {DOCUMENTS.length} source documents · case registered {fmtDate(CASE.registered)}
        </footer>
      </article>
    </div>
  );
}
