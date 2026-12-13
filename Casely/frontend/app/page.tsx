import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  ACCOUNT_POSITIONS, CASE, CASE_ID, DOCUMENTS, KEY_FINDINGS, ONWARD, ONWARD_TOTAL, OPEN_QUESTIONS,
  REPORTED_LOSS, STATS, DISPUTED, entityById, fmtDate, inr, lakh,
} from "@/lib/case";
import { ButtonLink, DocRef, PageHeader, Panel, Stat } from "@/components/ui";
import WindowChart from "@/components/WindowChart";

const HOLD_COLORS = ["#8a6a33", "#b48a42", "var(--color-money)"];

export default function OverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title={CASE.title}
        description={
          <>
            {CASE.category} · {CASE.location} · reported {fmtDate(CASE.registered)} under{" "}
            <span className="font-mono text-[12.5px]">{CASE.firRef}</span>
          </>
        }
        actions={
          <>
            <ButtonLink href="/assistant">Ask the record</ButtonLink>
            <ButtonLink href={`/investigations/${CASE_ID}`} variant="primary">
              Open case file
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-lg border border-line bg-surface p-5 sm:grid-cols-3 xl:grid-cols-6">
        <Stat label="Reported loss" value={inr(REPORTED_LOSS)} tone="var(--color-loss)" note={`${DISPUTED.length} debits in 27 minutes`} />
        <Stat label="Moved onward" value={inr(ONWARD_TOTAL)} note={`${ONWARD.length} transfers, not extra loss`} />
        <Stat label="People" value={STATS.people} note="1 complainant, 4 named" />
        <Stat label="Identifiers" value={STATS.identifiers} note="SIMs, accounts, device, car" />
        <Stat label="Evidence" value={STATS.documents} note="Source documents" />
        <Stat label="Documented links" value={STATS.links} note={`${STATS.events} dated events`} />
      </div>

      <Panel
        title="The evening of 14 October"
        meta={
          <Link href="/timeline" className="inline-flex items-center gap-1 hover:text-fg">
            Full timeline <ArrowRight className="size-3.5" />
          </Link>
        }
      >
        <WindowChart />
        <p className="mt-3 text-[12.5px] text-dim">
          The 19:38 call ends about two minutes before the login. The first debit follows 24 minutes later, and the sedan reaches the ATM 46 minutes after the last.
        </p>
      </Panel>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <Panel title="What the record shows" className="lg:col-span-7" bodyClassName="p-0">
          <ol className="divide-y divide-line">
            {KEY_FINDINGS.map((f, i) => (
              <li key={i} className="flex gap-4 px-4 py-3.5">
                <span className="num w-4 shrink-0 font-mono text-[12px] text-dim">{i + 1}</span>
                <p className="flex-1 text-[13.5px] leading-relaxed text-fg">{f.text}</p>
                <span className="shrink-0">
                  <DocRef id={f.doc} />
                </span>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Still unknown" className="lg:col-span-5" bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {OPEN_QUESTIONS.map((q, i) => (
              <li key={i} className="px-4 py-3.5 text-[13.5px] leading-relaxed text-muted">
                {q}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <Panel
          title="Where the disputed money sits"
          className="lg:col-span-7"
          meta={
            <Link href="/financial-intelligence" className="inline-flex items-center gap-1 hover:text-fg">
              Money trail <ArrowRight className="size-3.5" />
            </Link>
          }
        >
          <div className="flex h-3 overflow-hidden rounded-sm">
            {ACCOUNT_POSITIONS.map((p, i) => (
              <div key={p.account} style={{ width: `${(p.held / REPORTED_LOSS) * 100}%`, background: HOLD_COLORS[i] }} className="border-r border-surface last:border-r-0" />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4">
            {ACCOUNT_POSITIONS.map((p, i) => (
              <div key={p.account}>
                <div className="flex items-center gap-2 text-[12px] text-muted">
                  <span className="size-2 rounded-sm" style={{ background: HOLD_COLORS[i] }} />
                  <span className="font-mono">{entityById(p.account)!.label}</span>
                </div>
                <div className="num mt-1 font-mono text-[17px]">{lakh(p.held)}</div>
                <div className="text-[12px] text-dim">
                  {entityById(p.holder)!.label} · received {lakh(p.received)}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="Evidence"
          className="lg:col-span-5"
          bodyClassName="p-0"
          meta={
            <Link href="/documents" className="inline-flex items-center gap-1 hover:text-fg">
              Read <ArrowRight className="size-3.5" />
            </Link>
          }
        >
          <ul className="divide-y divide-line">
            {DOCUMENTS.map((d) => (
              <li key={d.id}>
                <Link href={`/documents?doc=${d.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-raised/50">
                  <span className="w-5 font-mono text-[11.5px] text-dim">{d.id}</span>
                  <span className="flex-1 truncate text-[13px]">{d.kind}</span>
                  <span className="font-mono text-[11.5px] text-dim">{d.ref}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
