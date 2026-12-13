"use client";

import { fmtShortDate, fmtTime, money } from "@/lib/format";
import { useCase } from "@/components/case/CaseProvider";
import FlowDiagram from "@/components/FlowDiagram";
import { Callout, DocRef, ENTITY_TYPE_LABEL, EmptyState, EntityLink, PageHeader, Panel, Stat } from "@/components/ui";

export default function Money() {
  const { m, base } = useCase();
  const cur = m.case.currency;
  const total = m.transfers.reduce((s, t) => s + t.amount!, 0);
  const positions = [...m.positions].sort((a, b) => b.net - a.net);
  const holders = positions.filter((p) => p.net > 0);

  const ent = (id: string) => {
    const e = m.entity(id);
    return e ? <EntityLink base={base} id={id} label={e.label} mono={e.type !== "person" && e.type !== "organization"} /> : "Unknown";
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Money trail" description="Every transfer recorded in the evidence, and where the money sits at the end of the record." />

      {m.transfers.length === 0 ? (
        <EmptyState title="No transfers recorded">Transfers appear here when bank statements, ledgers or similar records have been analysed.</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-lg border border-line bg-surface p-5 md:grid-cols-4">
            {m.case.reported_loss ? (
              <Stat label="Reported loss" value={money(m.case.reported_loss, cur)} tone="var(--color-loss)" />
            ) : (
              <Stat label="Transfers" value={m.transfers.length} />
            )}
            <Stat label="Total moved" value={money(total, cur)} tone="var(--color-money)" note={`${m.transfers.length} transfers`} />
            <Stat label="Parties" value={positions.length} note="Accounts and people involved" />
            <Stat label="Largest net receiver" value={holders[0] ? money(holders[0].net, cur) : "–"} note={holders[0] ? m.label(holders[0].id) : undefined} />
          </div>

          {m.case.reported_loss ? (
            <Callout title="Counting the loss.">
              The reported loss is {money(m.case.reported_loss, cur)}. When money moves again between recipients, those onward transfers are part of the same funds, so
              the total moved can exceed the loss.
            </Callout>
          ) : null}

          <Panel title="Flow of funds">
            <FlowDiagram m={m} />
            <p className="mt-2 text-[12.5px] text-dim">
              Columns follow the money left to right. Red bands leave the original source; amber bands are onward movements. Amounts are labelled where each band
              arrives.
            </p>
          </Panel>

          <Panel title="Position by party" bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="table min-w-[620px]">
                <thead>
                  <tr>
                    <th>Party</th>
                    <th>Type</th>
                    <th className="text-right">Received</th>
                    <th className="text-right">Sent</th>
                    <th className="text-right">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((p) => {
                    const e = m.entity(p.id);
                    return (
                      <tr key={p.id}>
                        <td>
                          {ent(p.id)}
                          {m.owner(e) && <span className="ml-2 text-[12.5px] text-dim">{m.owner(e)!.label}</span>}
                        </td>
                        <td className="text-muted">{e ? ENTITY_TYPE_LABEL[e.type] : ""}</td>
                        <td className="num text-right font-mono">{p.inflow ? money(p.inflow, cur) : "–"}</td>
                        <td className="num text-right font-mono text-muted">{p.outflow ? money(p.outflow, cur) : "–"}</td>
                        <td className="num text-right font-mono font-medium" style={{ color: p.net < 0 ? "var(--color-loss)" : undefined }}>
                          {money(p.net, cur)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Ledger" meta={`${m.transfers.length} transfers`} bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="table min-w-[720px]">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Record</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {[...m.transfers]
                    .sort((a, b) => (a.occurred_at ?? "").localeCompare(b.occurred_at ?? ""))
                    .map((t) => {
                      const d = m.doc(t.doc_id);
                      return (
                        <tr key={t.id}>
                          <td className="num whitespace-nowrap font-mono text-[12.5px] text-muted">
                            {t.occurred_at ? `${fmtShortDate(t.occurred_at)}${t.occurred_at.length > 10 ? " " + fmtTime(t.occurred_at) : ""}` : "–"}
                          </td>
                          <td>{ent(t.source)}</td>
                          <td>{ent(t.target)}</td>
                          <td className="text-[12.5px] text-muted">
                            <span className="mr-2">{t.basis}</span>
                            {d && <DocRef base={base} id={d.id} code={d.code} title={d.filename} />}
                          </td>
                          <td className="num text-right font-mono">{money(t.amount!, cur)}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
