import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CASE, CASE_ID, PEOPLE, REPORTED_LOSS, STATS, fmtDate, inr } from "@/lib/case";
import { PageHeader, Tag } from "@/components/ui";

export const metadata: Metadata = { title: "Cases" };

export default function CasesPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Cases" description="Investigations loaded in this workspace." />

      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="overflow-x-auto">
          <table className="table min-w-[720px]">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Case</th>
                <th>Opened</th>
                <th>Status</th>
                <th className="text-right">Reported loss</th>
                <th className="text-right">Records</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr className="cursor-pointer">
                <td className="font-mono text-[12.5px] text-muted">{CASE.ref}</td>
                <td>
                  <Link href={`/investigations/${CASE_ID}`} className="font-medium hover:underline">
                    {CASE.title}
                  </Link>
                  <div className="text-[12.5px] text-dim">
                    {CASE.category} · {CASE.location} · {PEOPLE.length} people
                  </div>
                </td>
                <td className="whitespace-nowrap text-muted">{fmtDate(CASE.registered)}</td>
                <td>
                  <Tag color="var(--color-accent)">{CASE.status}</Tag>
                </td>
                <td className="num text-right font-mono text-loss">{inr(REPORTED_LOSS)}</td>
                <td className="num text-right font-mono text-muted">{STATS.documents} docs</td>
                <td className="text-right">
                  <Link href={`/investigations/${CASE_ID}`} aria-label="Open case file" className="inline-flex text-dim hover:text-fg">
                    <ArrowRight className="size-4" />
                  </Link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[12.5px] text-dim">
        This deployment ships with one demonstration case. Connect the Casely backend (see Settings) to load more.
      </p>
    </div>
  );
}
