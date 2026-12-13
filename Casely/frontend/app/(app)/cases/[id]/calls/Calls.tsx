"use client";

import { fmtDuration, fmtShortDate, fmtTime } from "@/lib/format";
import { useCase } from "@/components/case/CaseProvider";
import { Callout, DocRef, EmptyState, EntityLink, PageHeader, Panel, Tag } from "@/components/ui";

export default function Calls() {
  const { m, base } = useCase();
  const calls = [...m.calls].sort((a, b) => (a.occurred_at ?? "").localeCompare(b.occurred_at ?? ""));
  const lines = [...new Set(calls.flatMap((c) => [c.source, c.target]))];
  const cell = (a: string, b: string) => calls.filter((c) => c.source === a && c.target === b);
  const maxSecs = Math.max(1, ...lines.flatMap((a) => lines.map((b) => cell(a, b).reduce((s, c) => s + (c.duration_seconds ?? 60), 0))));
  const short = (id: string) => {
    const l = m.label(id);
    return l.length > 10 ? l.slice(-8) : l;
  };
  const ent = (id: string) => {
    const e = m.entity(id);
    return e ? <EntityLink base={base} id={id} label={e.label} mono={e.type !== "person" && e.type !== "organization"} /> : "Unknown";
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Calls" description="Calls and messages between phones and people, from call detail records and similar evidence." />

      {calls.length === 0 ? (
        <EmptyState title="No calls or messages recorded">These appear once call detail records or message logs have been analysed.</EmptyState>
      ) : (
        <>
          <Callout title="Metadata only." tone="var(--color-comms)">
            These records show that two lines connected and for how long. They do not show who held the phones or what was said.
          </Callout>

          <div className="grid items-start gap-6 lg:grid-cols-12">
            {lines.length <= 12 && (
              <Panel title="Who contacted whom" meta="from → to" className="lg:col-span-5">
                <div className="overflow-x-auto">
                  <table className="w-full border-separate border-spacing-1 text-[12px]">
                    <thead>
                      <tr>
                        <th />
                        {lines.map((s) => (
                          <th key={s} className="pb-1 text-center font-mono font-normal text-dim" title={m.label(s)}>
                            {short(s)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((a) => (
                        <tr key={a}>
                          <th className="whitespace-nowrap pr-2 text-right font-mono font-normal text-dim" title={m.label(a)}>
                            {short(a)}
                          </th>
                          {lines.map((b) => {
                            const list = cell(a, b);
                            const secs = list.reduce((s, c) => s + (c.duration_seconds ?? 60), 0);
                            return (
                              <td
                                key={b}
                                title={list.length ? `${list.length} record(s)` : undefined}
                                className="h-11 min-w-11 rounded text-center align-middle"
                                style={{
                                  background:
                                    a === b ? "transparent" : list.length ? `color-mix(in srgb, var(--color-comms) ${18 + (secs / maxSecs) * 50}%, transparent)` : "var(--color-raised)",
                                }}
                              >
                                {list.length > 0 && <span className="num font-mono text-fg">{list.length}</span>}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-[12.5px] text-dim">Shade shows total talk time.</p>
              </Panel>
            )}

            <Panel title="Lines" bodyClassName="p-0" className={lines.length <= 12 ? "lg:col-span-7" : "lg:col-span-12"}>
              <ul className="divide-y divide-line">
                {lines.map((id) => {
                  const list = calls.filter((c) => c.source === id || c.target === id);
                  const owner = m.owner(m.entity(id));
                  return (
                    <li key={id} className="flex items-center gap-4 px-4 py-3">
                      <span className="w-40 truncate">{ent(id)}</span>
                      <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{owner ? ent(owner.id) : <span className="text-dim">Subscriber not recorded</span>}</span>
                      <span className="num font-mono text-[12.5px] text-muted">
                        {list.length} · {fmtDuration(list.reduce((s, c) => s + (c.duration_seconds ?? 0), 0))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          </div>

          <Panel title="Records" meta={`${calls.length}`} bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="table min-w-[680px]">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Type</th>
                    <th className="text-right">Duration</th>
                    <th className="text-right">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {calls.map((c) => {
                    const d = m.doc(c.doc_id);
                    return (
                      <tr key={c.id}>
                        <td className="num whitespace-nowrap font-mono text-[12.5px]">
                          {c.occurred_at ? `${fmtShortDate(c.occurred_at)}${c.occurred_at.length > 10 ? " " + fmtTime(c.occurred_at) : ""}` : "–"}
                        </td>
                        <td>{ent(c.source)}</td>
                        <td>{ent(c.target)}</td>
                        <td>
                          <Tag>{c.type === "call" ? "Call" : "Message"}</Tag>
                        </td>
                        <td className="num text-right font-mono">{c.duration_seconds != null ? fmtDuration(c.duration_seconds) : "–"}</td>
                        <td className="text-right">{d && <DocRef base={base} id={d.id} code={d.code} title={d.filename} />}</td>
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
