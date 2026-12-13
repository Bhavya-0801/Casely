"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button, cx } from "@/components/ui";

const STAGES = ["Parse", "Extract entities", "Extract links", "Correlate", "Summarise", "Report"];

const PROMPTS = [
  {
    id: "entities",
    stage: 1,
    name: "Entity extraction",
    purpose: "Pulls every explicitly named person, account, SIM, device, vehicle and location out of a document, with the supporting text.",
    system: `You are an investigative document analyst.
Extract every entity explicitly named in the document.

Return a JSON array. Each item has:
  entity_name, entity_type (Person | Account | SIM | Device | Vehicle | Location),
  supporting_text, source_document, confidence

Rules:
1. Do not invent entities or fill in missing identities.
2. Keep identifiers exactly as written (DEV-77, SIM-101).
3. Every entity must quote the text that supports it.`,
    input: "SYS-AUDIT-441: Interactive login at 19:41 on WORKSTATION-FIN-02 using credential assigned to Jishu Ghosh. Diagnostic adapter DEV-77 was attached.",
    output: `[
  { "entity_name": "Jishu Ghosh", "entity_type": "Person",
    "supporting_text": "credential assigned to Jishu Ghosh", "confidence": 1.0 },
  { "entity_name": "DEV-77", "entity_type": "Device",
    "supporting_text": "Diagnostic adapter DEV-77 was attached", "confidence": 1.0 },
  { "entity_name": "WORKSTATION-FIN-02", "entity_type": "Location",
    "supporting_text": "on WORKSTATION-FIN-02", "confidence": 1.0 }
]`,
  },
  {
    id: "links",
    stage: 2,
    name: "Relationship extraction",
    purpose: "Finds the links a document actually records, and states what each link does not prove.",
    system: `You extract relationships that a document explicitly records.

Classify each as:
  Documented: stated in a bank, telecom, registry or system record.
  Inferred:   suggested by timing or overlap, with no direct record.
  Unverified: from testimony or inconclusive observation.

Rules:
1. Contact between phones is not coordination.
2. Holding an account is not knowledge of where money came from.
3. Every relationship must include a "limitations" field.`,
    input: "TEL-CDR-2026-104: SIM-101 placed a voice call to SIM-202 on 14 Oct 2026 at 19:38 IST (duration 72 seconds).",
    output: `[
  { "source": "SIM-101", "target": "SIM-202",
    "relationship": "voice call, 72 s", "classification": "Documented",
    "limitations": "Shows the lines connected. Speakers and content are not recorded." }
]`,
  },
  {
    id: "correlate",
    stage: 3,
    name: "Cross-document correlation",
    purpose: "Lines up timestamps from different records and reports how close they are, without claiming cause.",
    system: `Compare timestamps across the supplied records.
Report events that fall within 15 minutes of each other, with the gap in minutes.
Describe proximity only. Never state or imply that one event caused another.`,
    input: "03_COMMUNICATION_RECORDS.csv: CALL-003 at 19:38 (72 s).\n04_DIGITAL_ACCESS.txt: login at 19:41:02.",
    output: `{
  "pairs": [
    { "a": "CALL-003 ends ≈19:39", "b": "Login 19:41:02", "gap_minutes": 2 }
  ],
  "note": "Temporal proximity only. No causal link is established."
}`,
  },
  {
    id: "summary",
    stage: 4,
    name: "Document summary",
    purpose: "Summarises one record, keeping its own stated limitations next to its findings.",
    system: `Summarise the record in three parts:
  findings: what the record states, with times and names as written
  limitations: what the record itself says it cannot show
  gaps: what a reader would still need to know
Do not add interpretation beyond the text.`,
    input: "05_CCTV_VEHICLE_ROHAN.txt: White sedan RJ14-DEMO-4821 at ATM kiosk at 21:18. Person entered ATM. Facial recognition inconclusive.",
    output: `{
  "findings": "Vehicle with partial plate RJ14-DEMO-4821 stopped at the ATM 21:18–21:21; one occupant used the kiosk.",
  "limitations": "Occupant not identifiable; footage does not show Rohan was present.",
  "gaps": "ATM transaction log for 21:19–21:21."
}`,
  },
  {
    id: "report",
    stage: 5,
    name: "Case report",
    purpose: "Assembles the structured report from verified facts only, with a limitations section that cannot be omitted.",
    system: `Write the case report from the supplied structured facts.
Sections: summary, parties, evidence, transactions, communications,
digital access, physical observations, timeline, open questions, limitations.
Neutral tone. Do not name anyone as responsible.
The limitations section is mandatory.`,
    input: "Structured fact set for CR-2026-0842 (entities, links, events, transfers).",
    output: "See the Report page for the rendered output.",
  },
];

export default function PromptLibrary() {
  const [selected, setSelected] = useState(PROMPTS[0].id);
  const [copied, setCopied] = useState(false);
  const p = PROMPTS.find((x) => x.id === selected)!;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(p.system);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-[12.5px]">
        {STAGES.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={cx("rounded border px-2 py-0.5", i === p.stage ? "border-accent/60 text-fg" : "border-line text-dim")}>{s}</span>
            {i < STAGES.length - 1 && <span className="text-line-strong">→</span>}
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-12">
        <ul className="overflow-hidden rounded-lg border border-line bg-surface lg:col-span-4 lg:self-start">
          {PROMPTS.map((x) => (
            <li key={x.id} className="border-b border-line last:border-b-0">
              <button
                onClick={() => setSelected(x.id)}
                aria-current={x.id === selected}
                className={cx("block w-full px-4 py-3 text-left transition-colors", x.id === selected ? "bg-raised" : "hover:bg-raised/50")}
              >
                <div className="text-[13.5px] font-medium">{x.name}</div>
                <div className="mt-0.5 line-clamp-2 text-[12.5px] text-muted">{x.purpose}</div>
              </button>
            </li>
          ))}
        </ul>

        <div className="space-y-5 rounded-lg border border-line bg-surface p-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-medium">{p.name}</h2>
              <p className="mt-0.5 text-[13px] text-muted">{p.purpose}</p>
            </div>
            <Button onClick={copy}>
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy prompt"}
            </Button>
          </div>

          <Block label="System prompt" text={p.system} />
          <Block label="Example input" text={p.input} />
          <Block label="Expected output" text={p.output} />
        </div>
      </div>
    </div>
  );
}

function Block({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <div className="eyebrow mb-1.5">{label}</div>
      <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-line bg-canvas p-3.5 font-mono text-[12px] leading-relaxed text-fg/85">{text}</pre>
    </div>
  );
}
