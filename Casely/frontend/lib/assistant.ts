// Evidence-grounded question answering over the case record.
//
// If NEXT_PUBLIC_API_URL is set, questions go to the Casely backend first.
// Otherwise (or if the backend is unreachable) answers are composed locally from
// lib/case.ts: the engine recognises people and identifiers in the question,
// works out what is being asked, and assembles facts with document citations.
// Anything it cannot place falls back to passage retrieval over the evidence text.

import {
  CALLS, CASE, DISPUTED, DOCUMENTS, ENTITIES, EVENTS, KEY_FINDINGS, LINKS, ONWARD,
  OPEN_QUESTIONS, ACCOUNT_POSITIONS, REPORTED_LOSS, ONWARD_TOTAL, TRANSFERS,
  docById, entityById, identifiersOf, inr, fmtDuration, fmtShortDate, fmtTime,
  type DocId, type Entity,
} from "./case";

export interface Citation {
  doc: DocId;
  excerpt: string;
}

export interface Answer {
  answer: string;
  facts: string[];
  inferences: string[];
  citations: Citation[];
  limitations: string;
  origin: "local" | "api";
}

export const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

export async function ask(question: string): Promise<Answer> {
  if (API_URL) {
    try {
      const res = await fetch(`${API_URL}/api/cases/${CASE.ref}/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal: AbortSignal.timeout(20000),
      });
      if (res.ok) return fromApi(await res.json());
    } catch {
      // fall through to the local engine
    }
  }
  return answerLocally(question);
}

interface ApiAnswer {
  answer?: string;
  documented_facts?: string[];
  possible_inferences?: string[];
  evidence_references?: { document_name?: string; supporting_excerpt?: string }[];
  limitations?: string;
}

function fromApi(r: ApiAnswer): Answer {
  const citations: Citation[] = [];
  for (const ref of r.evidence_references ?? []) {
    const stem = (ref.document_name ?? "").replace(/\.\w+$/, "");
    const d = DOCUMENTS.find((x) => x.file.startsWith(stem));
    if (d && ref.supporting_excerpt) citations.push({ doc: d.id, excerpt: ref.supporting_excerpt });
  }
  return {
    answer: r.answer ?? "",
    facts: r.documented_facts ?? [],
    inferences: r.possible_inferences ?? [],
    citations,
    limitations: r.limitations ?? "",
    origin: "api",
  };
}

// ─── Local engine ────────────────────────────────────────────────────────────

const ALIASES: Record<string, string[]> = {
  jishu: ["jishu", "ghosh", "complainant", "victim"],
  krishna: ["krishna", "tayal", "contractor", "it specialist"],
  manthan: ["manthan"],
  naman: ["naman"],
  rohan: ["rohan"],
  sim101: ["sim-101", "sim101", "sim 101"],
  sim202: ["sim-202", "sim202", "sim 202"],
  sim303: ["sim-303", "sim303", "sim 303"],
  sim404: ["sim-404", "sim404", "sim 404"],
  acc1042: ["1042"],
  acc2281: ["2281"],
  acc9033: ["9033"],
  dev77: ["dev-77", "dev77", "dev 77", "adapter", "device"],
  rj14: ["rj14", "4821", "sedan", "vehicle", "car"],
  fin02: ["workstation", "fin-02", "fin02", "computer"],
};

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

function findEntities(q: string): Entity[] {
  return ENTITIES.filter((e) => (ALIASES[e.id] ?? [e.label.toLowerCase()]).some((a) => q.includes(a)));
}

/** People named directly, or owning an identifier named in the question. */
function peopleIn(ents: Entity[]) {
  const ids = new Set<string>();
  for (const e of ents) {
    if (e.type === "person") ids.add(e.id);
    else if (e.owner) ids.add(e.owner);
  }
  return [...ids];
}

function excerpt(doc: DocId, needle: string): Citation {
  const lines = docById(doc).text.split("\n").map((l) => l.trim()).filter(Boolean);
  const n = needle.toLowerCase();
  const line = lines.find((l) => l.toLowerCase().includes(n)) ?? lines[0];
  return { doc, excerpt: clip(line.replace(/^[-•]\s*/, "")) };
}

function clip(text: string, max = 240) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…";
}

const label = (id: string) => entityById(id)?.label ?? id;
const holder = (acc: string) => label(entityById(acc)?.owner ?? acc);

function transferLine(t: (typeof TRANSFERS)[number]) {
  const from = t.kind === "disputed" ? label(t.from) : `${label(t.from)} (${holder(t.from)})`;
  return `${t.id}, ${fmtShortDate(t.date)}: ${from} → ${label(t.to)} (${holder(t.to)}), ${inr(t.amount)}${t.kind === "onward" ? ", onward movement" : ", disputed debit"}.`;
}

function callLine(c: (typeof CALLS)[number]) {
  return `${c.id}, ${fmtShortDate(c.date)} ${c.time}: ${label(c.from)} (${holder(c.from)}) → ${label(c.to)} (${holder(c.to)}), ${fmtDuration(c.seconds)}.`;
}

const STANDARD_LIMIT = "Answers are drawn only from the six case documents. Association, contact or timing does not establish guilt or intent.";

export function answerLocally(question: string): Answer {
  const q = question.toLowerCase();
  const ents = findEntities(q);
  const people = peopleIn(ents);

  const wantsMoney = has(q, "transaction", "transfer", "money", "fund", "₹", "rupee", "loss", "account", "paid", "payment", "lakh", "bank");
  const wantsCalls = has(q, "call", "communicat", "phone", "sim", "contact", "spoke", "talk", "cdr");
  const wantsTimeline = has(q, "timeline", "sequence", "chronolog", "order of", "what happened on", "14 oct", "october 14", "when did");
  const wantsDevice = has(q, "dev-77", "dev77", "device", "adapter", "login", "workstation", "credential", "access log", "logged in");
  const wantsCctv = has(q, "cctv", "camera", "atm", "sedan", "vehicle", "car", "footage");
  const wantsWitness = has(q, "witness", "guard", "jacket", "hood");
  const wantsGaps = has(q, "gap", "missing", "unknown", "weak", "limitation", "next step", "lead", "what else", "follow up", "follow-up");
  const wantsLinks = has(q, "relationship", "documented link", "linked", "connection", "connect", "associated", "network");
  const wantsSummary = has(q, "summar", "overview", "what is this case", "brief", "what happened", "explain the case", "pattern");
  const wantsGuilt = has(q, "guilty", "culprit", "who did", "who stole", "criminal", "mastermind", "suspect");

  if (wantsGuilt) return guilt();
  if (wantsSummary && !people.length) return summary();
  if (wantsGaps) return gaps();
  if (wantsDevice && (has(q, "dev-77", "dev77", "device", "adapter") || people.includes("krishna"))) return device();
  if (wantsCctv) return cctv();
  if (wantsWitness) return witness();
  if (wantsMoney) return money(people, ents);
  if (wantsCalls) return calls(people);
  if (wantsTimeline) return timeline();
  if (wantsDevice) return device();
  if (wantsLinks && !people.length) return relationships();
  if (people.length === 1 || ents.length === 1) return profile(people[0] ?? ents[0].owner ?? ents[0].id, ents[0]);
  if (people.length > 1) return between(people);
  return retrieve(question);
}

function summary(): Answer {
  return {
    answer: CASE.summary,
    facts: KEY_FINDINGS.map((f) => f.text),
    inferences: [
      "The calls, the login and the transfers fall inside a two-hour window on one evening. The sequence is worth testing, but timing alone does not show coordination.",
    ],
    citations: [excerpt("D1", "Total reported"), excerpt("D4", "19:41:02"), excerpt("D5", "21:18:22")],
    limitations: STANDARD_LIMIT,
    origin: "local",
  };
}

function guilt(): Answer {
  return {
    answer:
      "Casely does not name a culprit. The records show who holds which accounts, phones and devices, and when they were used. They do not show who acted, or with what intent. The strongest documented points of interest are below; each needs corroboration.",
    facts: KEY_FINDINGS.map((f) => f.text),
    inferences: [],
    citations: [excerpt("D4", "DO NOT independently establish"), excerpt("D5", "DOES NOT prove")],
    limitations: "Attributing responsibility is a legal determination outside the scope of this tool.",
    origin: "local",
  };
}

function gaps(): Answer {
  return {
    answer: "The record establishes what happened to the money and which identifiers were active. It does not establish who operated them. These are the open gaps:",
    facts: OPEN_QUESTIONS,
    inferences: [],
    citations: [
      excerpt("D4", "DO NOT independently establish"),
      excerpt("D5", "Facial Recognition Status"),
      excerpt("D6", "cannot positively identify"),
    ],
    limitations: "Call records carry no audio. There is no camera inside the finance office.",
    origin: "local",
  };
}

function device(): Answer {
  return {
    answer:
      "DEV-77 links Krishna Tayal to the workstation through the device register, not through any direct observation. It was issued to him on 10 October, was attached to WORKSTATION-FIN-02 from 19:40 to 20:35 on 14 October, and was returned on 16 October.",
    facts: [
      "10 Oct: DEV-77 issued to Krishna Tayal for network servicing.",
      "14 Oct 19:40–20:35: DEV-77 attached to WORKSTATION-FIN-02.",
      "14 Oct 19:41:02: interactive login using Jishu Ghosh's credential.",
      "14 Oct 19:42:15: banking portal security credential reset.",
      "14 Oct 20:05–20:32: session used for the banking gateway; locked at 20:34:10.",
      "16 Oct: DEV-77 returned.",
    ],
    inferences: [
      "SIM-101, registered to Krishna Tayal, called SIM-202 at 19:38, three minutes before the login. The proximity is notable but does not connect the two events.",
    ],
    citations: [excerpt("D4", "formally issued"), excerpt("D4", "Hardware Log"), excerpt("D4", "DO NOT independently establish")],
    limitations: "The audit log records the device and the credential, not the person at the keyboard.",
    origin: "local",
  };
}

function cctv(): Answer {
  return {
    answer:
      "Camera pole #14 at the JLN Marg / Malviya Nagar junction recorded a white sedan, partial plate RJ14-DEMO-4821, stopping at an ATM kiosk at 21:18 on 14 October. The synthetic registry associates that plate with Rohan.",
    facts: [
      "21:18:22: sedan enters frame and halts near the ATM kiosk.",
      "21:19:05: a person in a dark jacket and cap enters the kiosk.",
      "21:21:40: the person leaves; the vehicle departs towards Malviya Nagar.",
      "Facial recognition: inconclusive (low light, camera angle).",
    ],
    inferences: [
      "The visit is 46 minutes after the last disputed transfer, and Acc-9033 (Rohan) ends up holding ₹9,50,000. ATM withdrawal logs would show whether the visit touched that account.",
    ],
    citations: [excerpt("D5", "21:18:22"), excerpt("D5", "indicates an association"), excerpt("D5", "DOES NOT prove")],
    limitations: "The footage places the vehicle, not Rohan. The driver was not identified.",
    origin: "local",
  };
}

function witness(): Answer {
  return {
    answer:
      "The only witness is the security guard on duty at the commercial plaza parking. The statement was recorded on 15 October under Sec. 161 Cr.P.C.",
    facts: [
      "19:15–19:30: an unfamiliar person in a grey hooded jacket entered through the side pedestrian entrance.",
      "Around 19:35: that person spoke for under two minutes with another man near the gate; words not heard.",
      "Neither face could be identified; the area was dimly lit and both wore caps or hoods.",
    ],
    inferences: ["The visit ends about six minutes before the 19:41 login. Nothing in the record ties the visitor to the finance office."],
    citations: [excerpt("D6", "grey hooded jacket"), excerpt("D6", "19:35"), excerpt("D6", "cannot positively identify")],
    limitations: "Testimony only. The guard cannot say whether the visit related to the transfers.",
    origin: "local",
  };
}

function money(people: string[], ents: Entity[]): Answer {
  const accountIds = new Set<string>();
  for (const p of people) identifiersOf(p).filter((e) => e.type === "account").forEach((e) => accountIds.add(e.id));
  ents.filter((e) => e.type === "account").forEach((e) => accountIds.add(e.id));
  const involvesJishu = people.includes("jishu");

  const relevant = accountIds.size || involvesJishu
    ? TRANSFERS.filter((t) => accountIds.has(t.to) || accountIds.has(t.from) || (involvesJishu && t.from === "jishu"))
    : TRANSFERS;

  const facts = relevant.map(transferLine);
  const positions = ACCOUNT_POSITIONS.filter((p) => !accountIds.size || accountIds.has(p.account));
  for (const p of positions) {
    facts.push(`${label(p.account)} (${label(p.holder)}) received ${inr(p.received)} directly, ${inr(p.inflow)} onward, sent ${inr(p.outflow)}; holds ${inr(p.held)} at the end of the ledger.`);
  }

  const who = people.filter((p) => p !== "jishu").map(label);
  const answer = who.length
    ? `${relevant.length} of the ${TRANSFERS.length} recorded transfers involve ${who.join(" and ")}.`
    : `The ledger has ${TRANSFERS.length} transfers. Three are the disputed debits from Jishu Ghosh, totalling ${inr(REPORTED_LOSS)}. The other three move ${inr(ONWARD_TOTAL)} between the recipient accounts and do not add to the loss.`;

  return {
    answer,
    facts,
    inferences: [
      "Onward transfers all flow toward Acc-9033, which ends with about half of the disputed amount. Consolidation like this is common in mule-account layering, but the ledger alone does not show intent.",
    ],
    citations: [excerpt("D1", "Total reported"), excerpt("D2", relevant[0]?.id ?? "TXN-001")],
    limitations: `The reported loss is ${inr(REPORTED_LOSS)}. Onward movements are counted once, inside that figure. TXN-004 to TXN-006 are dated but not timed.`,
    origin: "local",
  };
}

function calls(people: string[]): Answer {
  const sims = new Set(people.flatMap((p) => identifiersOf(p).filter((e) => e.type === "sim").map((e) => e.id)));
  let relevant = CALLS;
  if (people.length >= 2) relevant = CALLS.filter((c) => sims.has(c.from) && sims.has(c.to));
  else if (people.length === 1) relevant = CALLS.filter((c) => sims.has(c.from) || sims.has(c.to));

  const names = people.map(label);
  let answer = `There are ${CALLS.length} call records across SIM-101, SIM-202, SIM-303 and SIM-404, from 18:42 on 14 October to 08:52 on 15 October.`;
  if (names.length && relevant.length) answer = `${relevant.length} call record${relevant.length > 1 ? "s" : ""} involve${relevant.length > 1 ? "" : "s"} the line${names.length > 1 ? "s" : ""} registered to ${names.join(" and ")}.`;
  if (names.length && !relevant.length) answer = `No call records connect the lines registered to ${names.join(" and ")}${names.includes("Jishu Ghosh") ? "; no SIM for Jishu Ghosh appears in the CDR" : ""}.`;

  return {
    answer,
    facts: relevant.map(callLine),
    inferences: relevant.length
      ? ["Three of the five calls fall in the two hours around the login and transfers. That pattern is worth testing against tower data, but contact is not coordination."]
      : [],
    citations: relevant.slice(0, 3).map((c) => excerpt("D3", c.id)),
    limitations: "Call records show which lines connected and for how long. They do not record who was speaking or what was said.",
    origin: "local",
  };
}

function timeline(): Answer {
  const day = EVENTS.filter((e) => e.at.startsWith("2026-10-14"));
  return {
    answer: `${day.length} documented events fall on 14 October, between 18:42 and 21:21.`,
    facts: day.map((e) => `${fmtTime(e.at)}${e.end ? `–${fmtTime(e.end)}` : ""}: ${e.title}${e.basis === "Testimony" ? " (witness)" : ""}.`),
    inferences: [],
    citations: [excerpt("D3", "CALL-001"), excerpt("D4", "19:41:02"), excerpt("D5", "21:18:22")],
    limitations: "The ledger gives the transfer window (20:05–20:32) but not the time of each onward transfer.",
    origin: "local",
  };
}

function relationships(): Answer {
  const by = (t: string) => LINKS.filter((l) => l.type === t).length;
  return {
    answer: `The graph holds ${LINKS.length} relationships. Each one comes from a document; none is inferred.`,
    facts: [
      `${by("disputed")} disputed transfers and ${by("onward")} onward transfers (bank ledger).`,
      `${by("holds")} registrations: accounts, SIMs and the vehicle (bank, telecom and registry records).`,
      `${by("call")} call records between SIMs (CDR).`,
      `${by("device")} device and credential links on the finance workstation (audit log).`,
    ],
    inferences: [],
    citations: [excerpt("D2", "TXN-001"), excerpt("D3", "CALL-001"), excerpt("D4", "formally issued")],
    limitations: "A documented link records an association. It does not explain it.",
    origin: "local",
  };
}

function profile(id: string, named?: Entity): Answer {
  const e = entityById(id)!;
  const ids = identifiersOf(id);
  const allIds = new Set([id, ...ids.map((x) => x.id)]);
  const tx = TRANSFERS.filter((t) => allIds.has(t.from) || allIds.has(t.to));
  const cl = CALLS.filter((c) => allIds.has(c.from) || allIds.has(c.to));
  const facts = [
    ...(ids.length ? [`Registered identifiers: ${ids.map((x) => x.label).join(", ")}.`] : []),
    ...tx.map(transferLine),
    ...cl.map(callLine),
  ];
  const focus = named && named.id !== id ? `${named.label} is registered to ${e.label}. ` : "";
  return {
    answer: `${focus}${e.label}: ${e.role}. ${e.note}`,
    facts,
    inferences: [],
    citations: e.docs.slice(0, 3).map((d) => excerpt(d, e.label.split(" ")[0])),
    limitations: STANDARD_LIMIT,
    origin: "local",
  };
}

function between(people: string[]): Answer {
  const res = calls(people);
  const accA = people.flatMap((p) => identifiersOf(p).filter((x) => x.type === "account").map((x) => x.id));
  const tx = TRANSFERS.filter((t) => accA.includes(t.from) && accA.includes(t.to));
  const fromJishu = people.includes("jishu") ? DISPUTED.filter((t) => accA.includes(t.to)) : [];
  const money = [...fromJishu, ...ONWARD.filter((t) => tx.includes(t))].map(transferLine);
  return {
    ...res,
    answer: `${res.answer}${money.length ? ` ${money.length} transfer${money.length > 1 ? "s" : ""} also link${money.length > 1 ? "" : "s"} them.` : ""}`,
    facts: [...res.facts, ...money],
  };
}

const STOP = new Set("the a an of to in on and or is was were for with by at what which who whom when where how why does did do any all show me tell about there this that from are be it its as case".split(" "));

function retrieve(question: string): Answer {
  const terms = question.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t));
  const scored: { doc: DocId; line: string; score: number }[] = [];
  for (const d of DOCUMENTS) {
    for (const raw of d.text.split("\n")) {
      const line = raw.trim();
      if (line.length < 20 || line.startsWith("DISCLAIMER")) continue;
      const l = line.toLowerCase();
      const score = terms.reduce((s, t) => s + (l.includes(t) ? 1 : 0), 0);
      if (score) scored.push({ doc: d.id, line, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 4);

  if (!top.length) {
    return {
      answer:
        "I couldn't find that in the case documents. I can answer questions about the people, accounts, transfers, calls, the workstation log, DEV-77, the CCTV observation, the witness statement and the evidence gaps.",
      facts: [],
      inferences: [],
      citations: [],
      limitations: STANDARD_LIMIT,
      origin: "local",
    };
  }
  return {
    answer: "These are the passages in the evidence that match your question most closely:",
    facts: [],
    inferences: [],
    citations: top.map((t) => ({ doc: t.doc, excerpt: clip(t.line.replace(/^[-•]\s*/, "")) })),
    limitations: "Passage match only; read the full document before relying on it.",
    origin: "local",
  };
}
