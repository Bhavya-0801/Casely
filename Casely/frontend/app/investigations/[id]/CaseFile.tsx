import Link from "next/link";
import {
  CASE, DOCUMENTS, EVENTS, KEY_FINDINGS, OPEN_QUESTIONS, PEOPLE, REPORTED_LOSS,
  fmtDate, fmtShortDate, fmtTime, identifiersOf, inr,
} from "@/lib/case";
import { ButtonLink, CATEGORY_COLOR, Callout, DocRef, ENTITY_COLOR, EntityLink, PageHeader, Panel } from "@/components/ui";

const RECORD_NOTES = [
  {
    title: "Workstation access",
    doc: "D4" as const,
    body: "WORKSTATION-FIN-02 logged an interactive login at 19:41:02 using the credential assigned to Jishu Ghosh. A banking-portal security reset followed at 19:42:15, and the session was used for the banking gateway from 20:05 to 20:32 before locking at 20:34:10. Diagnostic adapter DEV-77, issued to Krishna Tayal on 10 October, was attached from 19:40 to 20:35.",
    limit: "The log establishes the credential and the device, not who was at the keyboard.",
  },
  {
    title: "CCTV, JLN Marg ATM kiosk",
    doc: "D5" as const,
    body: "Camera pole #14 recorded a white sedan, partial plate RJ14-DEMO-4821, halting by the ATM at 21:18:22. A person in a dark jacket and cap used the kiosk from 21:19 to 21:21, then the car left towards Malviya Nagar. The synthetic registry associates the plate with Rohan.",
    limit: "Face recognition was inconclusive. The footage places the vehicle, not Rohan.",
  },
  {
    title: "Witness, plaza security guard",
    doc: "D6" as const,
    body: "Between 19:15 and 19:30 the guard saw an unfamiliar person in a grey hooded jacket enter by the side pedestrian door. At about 19:35 that person spoke with another man at the gate for under two minutes. Both then left separately.",
    limit: "Neither person could be identified, and the guard cannot link the visit to the transfers.",
  },
];

export default function CaseFile() {
  const meta = [
    ["Reference", CASE.ref],
    ["FIR", CASE.firRef],
    ["Station", CASE.station],
    ["Sections", CASE.sections],
    ["Registered", fmtDate(CASE.registered)],
    ["Reported loss", inr(REPORTED_LOSS)],
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={CASE.title}
        description={CASE.category}
        actions={
          <>
            <ButtonLink href="/network-analysis">Network</ButtonLink>
            <ButtonLink href="/reports" variant="primary">
              Prepare report
            </ButtonLink>
          </>
        }
      />

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
        {meta.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[12px] text-dim">{k}</dt>
            <dd className={k === "Reported loss" ? "num font-mono text-[13.5px] text-loss" : "truncate text-[13.5px]"} title={v}>
              {v}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Panel title="Summary">
            <p className="text-[14px] leading-relaxed text-fg">{CASE.summary}</p>
          </Panel>

          <Panel title="Findings" bodyClassName="p-0">
            <ol className="divide-y divide-line">
              {KEY_FINDINGS.map((f, i) => (
                <li key={i} className="flex gap-4 px-4 py-3">
                  <span className="num w-4 shrink-0 font-mono text-[12px] text-dim">{i + 1}</span>
                  <p className="flex-1 text-[13.5px] leading-relaxed">{f.text}</p>
                  <DocRef id={f.doc} />
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Record notes">
            <div className="space-y-6">
              {RECORD_NOTES.map((n) => (
                <article key={n.title} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[13.5px] font-medium">{n.title}</h3>
                    <DocRef id={n.doc} />
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-muted">{n.body}</p>
                  <Callout title="Limit:">{n.limit}</Callout>
                </article>
              ))}
            </div>
          </Panel>

          <Panel title="Open questions" bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {OPEN_QUESTIONS.map((q) => (
                <li key={q} className="flex gap-3 px-4 py-3 text-[13.5px] text-muted">
                  <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-dim" />
                  {q}
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <Panel title="People" bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {PEOPLE.map((p) => (
                <li key={p.id} className="px-4 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <EntityLink id={p.id} className="text-[13.5px] font-medium" />
                    <span className="text-[12px] text-dim">{p.role}</span>
                  </div>
                  {identifiersOf(p.id).length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                      {identifiersOf(p.id).map((x) => (
                        <span key={x.id} className="inline-flex items-center gap-1.5 text-[12px] text-muted">
                          <span className="size-1.5 rounded-full" style={{ background: ENTITY_COLOR[x.type] }} />
                          <EntityLink id={x.id} />
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel
            title="Key moments"
            bodyClassName="p-0"
            meta={
              <Link href="/timeline" className="hover:text-fg">
                All {EVENTS.length}
              </Link>
            }
          >
            <ul className="divide-y divide-line">
              {EVENTS.filter((e) => ["E06", "E08", "E10", "E13", "E15"].includes(e.id)).map((e) => (
                <li key={e.id} className="flex gap-3 px-4 py-2.5">
                  <span className="num w-[86px] shrink-0 font-mono text-[11.5px] text-dim">
                    {fmtShortDate(e.at)} {fmtTime(e.at)}
                  </span>
                  <span className="mt-[6px] size-1.5 shrink-0 rounded-full" style={{ background: CATEGORY_COLOR[e.category] }} />
                  <span className="text-[13px]">{e.title}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Evidence index" bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {DOCUMENTS.map((d) => (
                <li key={d.id}>
                  <Link href={`/documents?doc=${d.id}`} className="block px-4 py-2.5 transition-colors hover:bg-raised/50">
                    <div className="text-[13px]">{d.kind}</div>
                    <div className="font-mono text-[11.5px] text-dim">{d.file}</div>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
