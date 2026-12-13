import type { Metadata } from "next";
import {
  ACCOUNT_POSITIONS, DISPUTED, ONWARD, ONWARD_TOTAL, REPORTED_LOSS, TRANSFERS,
  entityById, fmtShortDate, inr,
} from "@/lib/case";
import { Callout, DocRef, EntityLink, PageHeader, Panel, Stat, Tag } from "@/components/ui";
import FlowDiagram from "@/components/FlowDiagram";

export const metadata: Metadata = { title: "Money trail" };

export default function MoneyTrailPage() {
  const largest = [...ACCOUNT_POSITIONS].sort((a, b) => b.held - a.held)[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Money trail"
        description="The three disputed debits and every onward movement between recipient accounts, from the bank ledger."
        actions={<DocRef id="D2" showFile />}
      />

      <div className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-lg border border-line bg-surface p-5 md:grid-cols-4">
        <Stat label="Reported loss" value={inr(REPORTED_LOSS)} tone="var(--color-loss)" note={`${DISPUTED.length} debits, 20:05–20:32`} />
        <Stat label="Moved onward" value={inr(ONWARD_TOTAL)} tone="var(--color-money)" note={`${ONWARD.length} transfers between recipients`} />
        <Stat label="Recipient accounts" value={ACCOUNT_POSITIONS.length} note="Acc-1042, Acc-2281, Acc-9033" />
        <Stat label="Largest end balance" value={inr(largest.held)} note={`${entityById(largest.account)!.label} (${entityById(largest.holder)!.label})`} />
      </div>

      <Callout title="How the loss is counted.">
        The loss is the three debits from the complainant&apos;s account: {inr(REPORTED_LOSS)}. Onward transfers move part of that same money between the recipients, so
        they are never added to it.
      </Callout>

      <Panel title="Flow of funds" meta="Amounts in lakh">
        <FlowDiagram />
        <p className="mt-2 text-[12.5px] text-dim">
          Red bands are the disputed debits; amber bands are onward transfers; grey is money that stayed put. Onward transfers are drawn from each account&apos;s
          original receipt for readability; the amounts are exact.
        </p>
      </Panel>

      <Panel title="Position by account" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="table min-w-[640px]">
            <thead>
              <tr>
                <th>Account</th>
                <th>Holder</th>
                <th className="text-right">Received (disputed)</th>
                <th className="text-right">Onward in</th>
                <th className="text-right">Onward out</th>
                <th className="text-right">Held at end</th>
              </tr>
            </thead>
            <tbody>
              {ACCOUNT_POSITIONS.map((p) => (
                <tr key={p.account}>
                  <td>
                    <EntityLink id={p.account} />
                  </td>
                  <td>
                    <EntityLink id={p.holder} />
                  </td>
                  <td className="num text-right font-mono">{inr(p.received)}</td>
                  <td className="num text-right font-mono text-muted">{p.inflow ? `+${inr(p.inflow)}` : "–"}</td>
                  <td className="num text-right font-mono text-muted">{p.outflow ? `−${inr(p.outflow)}` : "–"}</td>
                  <td className="num text-right font-mono font-medium">{inr(p.held)}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={2} className="text-muted">
                  Total
                </td>
                <td className="num text-right font-mono text-loss">{inr(REPORTED_LOSS)}</td>
                <td className="num text-right font-mono text-muted">+{inr(ONWARD_TOTAL)}</td>
                <td className="num text-right font-mono text-muted">−{inr(ONWARD_TOTAL)}</td>
                <td className="num text-right font-mono font-medium">{inr(ACCOUNT_POSITIONS.reduce((s, p) => s + p.held, 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Ledger" meta={`${TRANSFERS.length} transfers`} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="table min-w-[640px]">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Date</th>
                <th>From</th>
                <th>To</th>
                <th>Type</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {TRANSFERS.map((t) => (
                <tr key={t.id}>
                  <td className="font-mono text-[12.5px] text-muted">{t.id}</td>
                  <td className="whitespace-nowrap text-muted">{fmtShortDate(t.date)}</td>
                  <td>
                    <EntityLink id={t.from} />
                  </td>
                  <td>
                    <EntityLink id={t.to} /> <span className="text-[12.5px] text-dim">({entityById(entityById(t.to)!.owner!)!.label})</span>
                  </td>
                  <td>
                    {t.kind === "disputed" ? <Tag color="var(--color-loss)">Disputed debit</Tag> : <Tag color="var(--color-money)">Onward</Tag>}
                  </td>
                  <td className="num text-right font-mono">{inr(t.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <p className="text-[12.5px] text-dim">
        The ledger dates TXN-004 to TXN-006 but does not time them, so their order relative to the 21:18 ATM visit is unknown.
      </p>
    </div>
  );
}
