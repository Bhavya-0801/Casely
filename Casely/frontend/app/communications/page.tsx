import type { Metadata } from "next";
import { CALLS, SIMS, entityById, fmtDuration, fmtShortDate } from "@/lib/case";
import { Callout, DocRef, EntityLink, PageHeader, Panel } from "@/components/ui";

export const metadata: Metadata = { title: "Calls" };

const LOGIN = Date.parse("2026-10-14T19:41:00");

function relative(date: string, time: string) {
  const mins = Math.round((Date.parse(`${date}T${time}:00`) - LOGIN) / 60000);
  if (Math.abs(mins) >= 600) return null;
  return `${mins < 0 ? "−" : "+"}${Math.abs(mins)} min`;
}

export default function CallsPage() {
  const owner = (sim: string) => entityById(entityById(sim)!.owner!)!;
  const cell = (a: string, b: string) => CALLS.filter((c) => c.from === a && c.to === b);
  const maxSeconds = Math.max(...SIMS.flatMap((a) => SIMS.map((b) => cell(a, b).reduce((s, c) => s + c.seconds, 0))));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calls"
        description={`${CALLS.length} call detail records between four subscriber lines, 14–15 October.`}
        actions={<DocRef id="D3" showFile />}
      />

      <Callout title="Metadata only." tone="var(--color-comms)">
        These records show that two lines connected and for how long. They do not show who held the phones or what was said.
      </Callout>

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel title="Who called whom" className="lg:col-span-5" meta="caller → receiver">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[340px] border-separate border-spacing-1 text-[12px]">
              <thead>
                <tr>
                  <th />
                  {SIMS.map((s) => (
                    <th key={s} className="pb-1 text-center font-mono font-normal text-dim">
                      {entityById(s)!.label.replace("SIM-", "")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SIMS.map((a) => (
                  <tr key={a}>
                    <th className="pr-2 text-right font-normal whitespace-nowrap">
                      <span className="font-mono text-dim">{entityById(a)!.label.replace("SIM-", "")}</span>{" "}
                      <span className="text-muted">{owner(a).label.split(" ")[0]}</span>
                    </th>
                    {SIMS.map((b) => {
                      const calls = cell(a, b);
                      const secs = calls.reduce((s, c) => s + c.seconds, 0);
                      return (
                        <td
                          key={b}
                          title={calls.length ? `${calls.length} call(s), ${fmtDuration(secs)} total` : undefined}
                          className="h-12 rounded text-center align-middle"
                          style={{
                            background: a === b ? "transparent" : secs ? `color-mix(in srgb, var(--color-comms) ${18 + (secs / maxSeconds) * 50}%, transparent)` : "var(--color-raised)",
                          }}
                        >
                          {a === b ? <span className="text-line-strong">·</span> : calls.length ? <span className="num font-mono text-fg">{calls.length}</span> : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12.5px] text-dim">Shade shows total talk time. SIM-101 never calls 303 or 404 directly; contact passes through 202.</p>
        </Panel>

        <Panel title="Lines" className="lg:col-span-7" bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {SIMS.map((s) => {
              const n = CALLS.filter((c) => c.from === s || c.to === s);
              return (
                <li key={s} className="flex items-center gap-4 px-4 py-3">
                  <EntityLink id={s} className="w-16" />
                  <div className="min-w-0 flex-1">
                    <EntityLink id={owner(s).id} className="text-[13.5px]" />
                    <div className="text-[12px] text-dim">{owner(s).role}</div>
                  </div>
                  <div className="num text-right font-mono text-[12.5px] text-muted">
                    {n.length} calls · {fmtDuration(n.reduce((t, c) => t + c.seconds, 0))}
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <Panel title="Call records" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="table min-w-[680px]">
            <thead>
              <tr>
                <th>Record</th>
                <th>When</th>
                <th>From</th>
                <th>To</th>
                <th className="text-right">Duration</th>
                <th className="text-right">vs. 19:41 login</th>
              </tr>
            </thead>
            <tbody>
              {CALLS.map((c) => (
                <tr key={c.id}>
                  <td className="font-mono text-[12.5px] text-muted">{c.id}</td>
                  <td className="num whitespace-nowrap font-mono text-[12.5px]">
                    {fmtShortDate(c.date)} {c.time}
                  </td>
                  <td>
                    <EntityLink id={c.from} /> <span className="text-[12.5px] text-dim">{owner(c.from).label}</span>
                  </td>
                  <td>
                    <EntityLink id={c.to} /> <span className="text-[12.5px] text-dim">{owner(c.to).label}</span>
                  </td>
                  <td className="num text-right font-mono">{fmtDuration(c.seconds)}</td>
                  <td className="num text-right font-mono text-muted">{relative(c.date, c.time) ?? "next day"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
