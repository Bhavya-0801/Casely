// Operation Silent Ledger (CR-2026-0842): the single source of truth for the case.
// Every figure shown in the UI is derived from the records below, so counts never drift.
// All identities and records are fictional demonstration data.

import { EVIDENCE_TEXT } from "./evidence-text";

// ─── Formatting ──────────────────────────────────────────────────────────────

export function inr(n: number) {
  return "₹" + n.toLocaleString("en-IN");
}

export function lakh(n: number) {
  const v = n / 100000;
  return `₹${Number.isInteger(v) ? v.toFixed(1) : v.toFixed(2).replace(/0$/, "")}L`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function fmtShortDate(iso: string) {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export function fmtTime(iso: string) {
  return iso.slice(11, 16);
}

/** Time of an event, or a dash when the record only gives the date. */
export function eventTime(e: { at: string; dateOnly?: boolean }) {
  return e.dateOnly ? "–" : e.at.slice(11, 16);
}

export function fmtDuration(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export const CASE_ID = "cr-2026-0842";

export const CASE = {
  ref: "CR-2026-0842",
  title: "Operation Silent Ledger",
  status: "Open",
  category: "Unauthorized electronic fund transfer",
  location: "Jaipur, Rajasthan",
  station: "Cyber Crime Police Station, Jaipur",
  firRef: "FIR-JPR-2026-118",
  incidentDate: "2026-10-14",
  registered: "2026-10-15T10:00",
  sections: "Sec. 420/120B IPC · Sec. 66D IT Act",
  summary:
    "On the evening of 14 October 2026, three transfers totalling ₹18,50,000 left the business current account of Jishu Ghosh within a 27-minute window. The complainant states he authorised none of them and shared no OTPs. The record set covers the workstation access log, the device issue register, call metadata for four SIMs, the bank ledger, a CCTV observation and one witness statement.",
};

// ─── Evidence documents ──────────────────────────────────────────────────────

export type DocId = "D1" | "D2" | "D3" | "D4" | "D5" | "D6";

export interface EvidenceDoc {
  id: DocId;
  file: string;
  ref: string;
  kind: string;
  received: string;
  summary: string;
  text: string;
}

const doc = (d: Omit<EvidenceDoc, "text">): EvidenceDoc => ({ ...d, text: EVIDENCE_TEXT[d.file] ?? "" });

export const DOCUMENTS: EvidenceDoc[] = [
  doc({
    id: "D1",
    file: "01_FIR_JISHU_GHOSH.txt",
    ref: "FIR-JPR-2026-118",
    kind: "First Information Report",
    received: "2026-10-15",
    summary: "Complaint of three unauthorised RTGS/NEFT transfers totalling ₹18,50,000 on 14 Oct, 20:05–20:32.",
  }),
  doc({
    id: "D2",
    file: "02_FINANCIAL_TRANSACTIONS.csv",
    ref: "BNK-TXN-2026-881",
    kind: "Bank ledger",
    received: "2026-10-15",
    summary: "Six transfers: three disputed debits from the complainant and three onward movements between recipient accounts.",
  }),
  doc({
    id: "D3",
    file: "03_COMMUNICATION_RECORDS.csv",
    ref: "TEL-CDR-2026-104",
    kind: "Call detail records",
    received: "2026-10-15",
    summary: "Five voice calls between SIM-101, SIM-202, SIM-303 and SIM-404 on 14–15 Oct. Metadata only.",
  }),
  doc({
    id: "D4",
    file: "04_DIGITAL_ACCESS_KRISHNA_TAYAL.txt",
    ref: "SYS-AUDIT-441",
    kind: "System access audit",
    received: "2026-10-15",
    summary: "Login on WORKSTATION-FIN-02 at 19:41 with the complainant's credential while DEV-77 (issued to Krishna Tayal) was attached.",
  }),
  doc({
    id: "D5",
    file: "05_CCTV_VEHICLE_ROHAN.txt",
    ref: "CCTV-JPR-209",
    kind: "CCTV observation",
    received: "2026-10-15",
    summary: "White sedan, partial plate RJ14-DEMO-4821, at an ATM kiosk 21:18–21:21. Occupant not identifiable.",
  }),
  doc({
    id: "D6",
    file: "06_WITNESS_STATEMENT.txt",
    ref: "WIT-2026-031",
    kind: "Witness statement",
    received: "2026-10-15",
    summary: "Security guard saw an unfamiliar person in a grey hooded jacket on the premises 19:15–19:35. No identification.",
  }),
];

export const docById = (id: DocId) => DOCUMENTS.find((d) => d.id === id)!;

// ─── People and identifiers ──────────────────────────────────────────────────

export type EntityType = "person" | "sim" | "account" | "device" | "vehicle" | "place";

export interface Entity {
  id: string;
  label: string;
  type: EntityType;
  role: string;
  note: string;
  owner?: string; // person id this identifier is registered to
  docs: DocId[];
}

export const ENTITIES: Entity[] = [
  { id: "jishu", label: "Jishu Ghosh", type: "person", role: "Complainant", note: "Proprietor, Ghosh Industrial Supplies. Reported the three debits and states he shared no OTPs.", docs: ["D1", "D2", "D4"] },
  { id: "krishna", label: "Krishna Tayal", type: "person", role: "Contract IT specialist", note: "Was issued diagnostic adapter DEV-77 on 10 Oct for network servicing; returned it 16 Oct. Subscriber of SIM-101.", docs: ["D3", "D4"] },
  { id: "manthan", label: "Manthan", type: "person", role: "Recipient · Acc-1042", note: "Holder of the account that received ₹8,50,000. Subscriber of SIM-202.", docs: ["D1", "D2", "D3"] },
  { id: "naman", label: "Naman", type: "person", role: "Recipient · Acc-2281", note: "Holder of the account that received ₹6,00,000. Subscriber of SIM-303.", docs: ["D1", "D2", "D3"] },
  { id: "rohan", label: "Rohan", type: "person", role: "Recipient · Acc-9033", note: "Holder of the account that received ₹4,00,000. Subscriber of SIM-404. Registry match for vehicle RJ14-DEMO-4821.", docs: ["D1", "D2", "D3", "D5"] },

  { id: "sim101", label: "SIM-101", type: "sim", role: "Mobile subscriber line", note: "Registered to Krishna Tayal.", owner: "krishna", docs: ["D3"] },
  { id: "sim202", label: "SIM-202", type: "sim", role: "Mobile subscriber line", note: "Registered to Manthan.", owner: "manthan", docs: ["D3"] },
  { id: "sim303", label: "SIM-303", type: "sim", role: "Mobile subscriber line", note: "Registered to Naman.", owner: "naman", docs: ["D3"] },
  { id: "sim404", label: "SIM-404", type: "sim", role: "Mobile subscriber line", note: "Registered to Rohan.", owner: "rohan", docs: ["D3"] },

  { id: "acc1042", label: "Acc-1042", type: "account", role: "Bank account (suffix)", note: "Held by Manthan.", owner: "manthan", docs: ["D1", "D2"] },
  { id: "acc2281", label: "Acc-2281", type: "account", role: "Bank account (suffix)", note: "Held by Naman.", owner: "naman", docs: ["D1", "D2"] },
  { id: "acc9033", label: "Acc-9033", type: "account", role: "Bank account (suffix)", note: "Held by Rohan.", owner: "rohan", docs: ["D1", "D2"] },

  { id: "dev77", label: "DEV-77", type: "device", role: "Diagnostic & network adapter", note: "Issued to Krishna Tayal 10 Oct, returned 16 Oct. Attached to WORKSTATION-FIN-02 from 19:40 to 20:35 on 14 Oct.", owner: "krishna", docs: ["D4"] },
  { id: "rj14", label: "RJ14-DEMO-4821", type: "vehicle", role: "White sedan (partial plate)", note: "Seen at the JLN Marg ATM kiosk at 21:18. Synthetic registry match: Rohan.", owner: "rohan", docs: ["D5"] },
  { id: "fin02", label: "WORKSTATION-FIN-02", type: "place", role: "Finance workstation", note: "2nd floor, Ghosh Industrial Supplies. Internal IP 192.168.1.45.", docs: ["D4"] },
];

export const entityById = (id: string) => ENTITIES.find((e) => e.id === id);
export const PEOPLE = ENTITIES.filter((e) => e.type === "person");
export const identifiersOf = (personId: string) => ENTITIES.filter((e) => e.owner === personId);

// ─── Money ───────────────────────────────────────────────────────────────────

export interface Transfer {
  id: string;
  date: string;
  from: string; // entity id (person for initial debit, account otherwise)
  to: string; // account entity id
  amount: number;
  kind: "disputed" | "onward";
}

export const TRANSFERS: Transfer[] = [
  { id: "TXN-001", date: "2026-10-14", from: "jishu", to: "acc1042", amount: 850000, kind: "disputed" },
  { id: "TXN-002", date: "2026-10-14", from: "jishu", to: "acc2281", amount: 600000, kind: "disputed" },
  { id: "TXN-003", date: "2026-10-14", from: "jishu", to: "acc9033", amount: 400000, kind: "disputed" },
  { id: "TXN-004", date: "2026-10-14", from: "acc1042", to: "acc2281", amount: 500000, kind: "onward" },
  { id: "TXN-005", date: "2026-10-14", from: "acc1042", to: "acc9033", amount: 200000, kind: "onward" },
  { id: "TXN-006", date: "2026-10-15", from: "acc2281", to: "acc9033", amount: 350000, kind: "onward" },
];

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const DISPUTED = TRANSFERS.filter((t) => t.kind === "disputed");
export const ONWARD = TRANSFERS.filter((t) => t.kind === "onward");
export const REPORTED_LOSS = sum(DISPUTED.map((t) => t.amount));
export const ONWARD_TOTAL = sum(ONWARD.map((t) => t.amount));

export const RECIPIENT_ACCOUNTS = ["acc1042", "acc2281", "acc9033"];

/** Where the disputed money sits at the end of the ledger, per recipient account. */
export const ACCOUNT_POSITIONS = RECIPIENT_ACCOUNTS.map((acc) => {
  const received = sum(DISPUTED.filter((t) => t.to === acc).map((t) => t.amount));
  const inflow = sum(ONWARD.filter((t) => t.to === acc).map((t) => t.amount));
  const outflow = sum(ONWARD.filter((t) => t.from === acc).map((t) => t.amount));
  return { account: acc, holder: entityById(acc)!.owner!, received, inflow, outflow, held: received + inflow - outflow };
});

// ─── Calls ───────────────────────────────────────────────────────────────────

export interface Call {
  id: string;
  date: string;
  time: string;
  from: string; // sim id
  to: string;
  seconds: number;
}

export const CALLS: Call[] = [
  { id: "CALL-001", date: "2026-10-14", time: "18:42", from: "sim101", to: "sim202", seconds: 186 },
  { id: "CALL-002", date: "2026-10-14", time: "19:16", from: "sim202", to: "sim303", seconds: 94 },
  { id: "CALL-003", date: "2026-10-14", time: "19:38", from: "sim101", to: "sim202", seconds: 72 },
  { id: "CALL-004", date: "2026-10-14", time: "20:48", from: "sim303", to: "sim404", seconds: 210 },
  { id: "CALL-005", date: "2026-10-15", time: "08:52", from: "sim202", to: "sim404", seconds: 145 },
];

export const SIMS = ["sim101", "sim202", "sim303", "sim404"];

// ─── Timeline ────────────────────────────────────────────────────────────────

export type EventCategory = "comms" | "digital" | "money" | "physical" | "legal";

export const CATEGORY_LABEL: Record<EventCategory, string> = {
  comms: "Communication",
  digital: "Digital access",
  money: "Financial",
  physical: "CCTV & witness",
  legal: "Legal",
};

export interface CaseEvent {
  id: string;
  at: string; // ISO local time, IST
  end?: string; // for windows
  category: EventCategory;
  title: string;
  detail?: string;
  entities: string[];
  doc: DocId;
  basis: "Record" | "Testimony";
  dateOnly?: boolean; // the record gives a date but no time
}

export const EVENTS: CaseEvent[] = [
  { id: "E01", at: "2026-10-10T00:00", dateOnly: true, category: "digital", title: "DEV-77 issued to Krishna Tayal", detail: "Logged in the device issue register for scheduled network servicing.", entities: ["dev77", "krishna"], doc: "D4", basis: "Record" },
  { id: "E02", at: "2026-10-14T18:42", category: "comms", title: "SIM-101 calls SIM-202 (3 min 06 s)", entities: ["sim101", "sim202", "krishna", "manthan"], doc: "D3", basis: "Record" },
  { id: "E03", at: "2026-10-14T19:15", end: "2026-10-14T19:30", category: "physical", title: "Unfamiliar person in grey hooded jacket enters premises", detail: "Seen using the side pedestrian entrance. Face not identifiable.", entities: [], doc: "D6", basis: "Testimony" },
  { id: "E04", at: "2026-10-14T19:16", category: "comms", title: "SIM-202 calls SIM-303 (1 min 34 s)", entities: ["sim202", "sim303", "manthan", "naman"], doc: "D3", basis: "Record" },
  { id: "E05", at: "2026-10-14T19:35", category: "physical", title: "Brief conversation with a second man at the gate", detail: "Under two minutes; words not heard. Both left in different directions.", entities: [], doc: "D6", basis: "Testimony" },
  { id: "E06", at: "2026-10-14T19:38", category: "comms", title: "SIM-101 calls SIM-202 (1 min 12 s)", entities: ["sim101", "sim202", "krishna", "manthan"], doc: "D3", basis: "Record" },
  { id: "E07", at: "2026-10-14T19:40", end: "2026-10-14T20:35", category: "digital", title: "DEV-77 attached to WORKSTATION-FIN-02", entities: ["dev77", "fin02"], doc: "D4", basis: "Record" },
  { id: "E08", at: "2026-10-14T19:41", category: "digital", title: "Login with Jishu Ghosh's credential", detail: "Interactive login at 19:41:02 on the finance workstation.", entities: ["fin02", "jishu"], doc: "D4", basis: "Record" },
  { id: "E09", at: "2026-10-14T19:42", category: "digital", title: "Banking portal security credential reset", detail: "Recorded at 19:42:15.", entities: ["fin02"], doc: "D4", basis: "Record" },
  { id: "E10", at: "2026-10-14T20:05", end: "2026-10-14T20:32", category: "money", title: "Three transfers debit ₹18,50,000", detail: "₹8,50,000 → Acc-1042, ₹6,00,000 → Acc-2281, ₹4,00,000 → Acc-9033.", entities: ["jishu", "acc1042", "acc2281", "acc9033"], doc: "D1", basis: "Record" },
  { id: "E11", at: "2026-10-14T20:34", category: "digital", title: "Workstation session locked", detail: "Session terminated at 20:34:10.", entities: ["fin02"], doc: "D4", basis: "Record" },
  { id: "E12", at: "2026-10-14T20:48", category: "comms", title: "SIM-303 calls SIM-404 (3 min 30 s)", entities: ["sim303", "sim404", "naman", "rohan"], doc: "D3", basis: "Record" },
  { id: "E13", at: "2026-10-14T21:18", end: "2026-10-14T21:21", category: "physical", title: "Sedan RJ14-DEMO-4821 stops at ATM kiosk", detail: "Occupant in dark jacket and cap uses the ATM 21:19–21:21. Not identifiable.", entities: ["rj14", "rohan"], doc: "D5", basis: "Record" },
  { id: "E14", at: "2026-10-15T08:52", category: "comms", title: "SIM-202 calls SIM-404 (2 min 25 s)", entities: ["sim202", "sim404", "manthan", "rohan"], doc: "D3", basis: "Record" },
  { id: "E15", at: "2026-10-15T10:00", category: "legal", title: "FIR-JPR-2026-118 registered", detail: "Sec. 420/120B IPC and Sec. 66D IT Act.", entities: ["jishu"], doc: "D1", basis: "Record" },
  { id: "E16", at: "2026-10-15T14:30", category: "legal", title: "Witness statement recorded (WIT-2026-031)", entities: [], doc: "D6", basis: "Record" },
  { id: "E17", at: "2026-10-16T00:00", dateOnly: true, category: "digital", title: "DEV-77 returned by Krishna Tayal", entities: ["dev77", "krishna"], doc: "D4", basis: "Record" },
];

// ─── Relationship graph ──────────────────────────────────────────────────────

export type LinkType = "disputed" | "onward" | "holds" | "call" | "device";

export interface Link {
  id: string;
  source: string;
  target: string;
  type: LinkType;
  label: string;
  basis: string;
  caveat: string;
  doc: DocId;
}

const callLinks: Link[] = CALLS.map((c, i) => ({
  id: `L-C${i + 1}`,
  source: c.from,
  target: c.to,
  type: "call",
  label: `${c.time}${c.date.endsWith("15") ? " (15 Oct)" : ""} · ${c.seconds}s`,
  basis: `${c.id}, ${c.seconds} seconds`,
  caveat: "Shows the lines were in contact. Who spoke and what was said is not recorded.",
  doc: "D3",
}));

export const LINKS: Link[] = [
  ...DISPUTED.map((t, i) => ({
    id: `L-T${i + 1}`,
    source: t.from,
    target: t.to,
    type: "disputed" as const,
    label: lakh(t.amount),
    basis: `${t.id}, ${inr(t.amount)}`,
    caveat: "Confirms the transfer executed. Who authorised it is the open question.",
    doc: "D2" as DocId,
  })),
  ...ONWARD.map((t, i) => ({
    id: `L-O${i + 1}`,
    source: t.from,
    target: t.to,
    type: "onward" as const,
    label: lakh(t.amount),
    basis: `${t.id}, ${inr(t.amount)} on ${fmtDate(t.date)}`,
    caveat: "Movement between recipient accounts. Not an additional loss.",
    doc: "D2" as DocId,
  })),
  ...ENTITIES.filter((e) => e.owner && (e.type === "account" || e.type === "sim" || e.type === "vehicle")).map((e) => ({
    id: `L-H-${e.id}`,
    source: e.owner!,
    target: e.id,
    type: "holds" as const,
    label: e.type === "account" ? "account holder" : e.type === "sim" ? "subscriber" : "registry match",
    basis: e.type === "account" ? "Bank beneficiary record" : e.type === "sim" ? "Telecom subscriber record" : "Synthetic vehicle registry",
    caveat:
      e.type === "account"
        ? "Holding the account does not show knowledge of where the money came from."
        : e.type === "sim"
          ? "Subscriber identity only. The person using the phone is not established."
          : "Registration match only. The driver was not identified.",
    doc: e.docs[0],
  })),
  ...callLinks,
  { id: "L-D1", source: "krishna", target: "dev77", type: "device", label: "issued 10–16 Oct", basis: "Device issue and return register", caveat: "Issued to him; who handled it on 14 Oct is not recorded.", doc: "D4" },
  { id: "L-D2", source: "dev77", target: "fin02", type: "device", label: "attached 19:40–20:35", basis: "SYS-AUDIT-441 hardware log", caveat: "Attachment is logged; the person at the keyboard is not.", doc: "D4" },
  { id: "L-D3", source: "jishu", target: "fin02", type: "device", label: "credential used 19:41", basis: "SYS-AUDIT-441 login event", caveat: "His credential was used. The log cannot say by whom.", doc: "D4" },
];

export const linksOf = (id: string) => LINKS.filter((l) => l.source === id || l.target === id);
export const eventsOf = (id: string) => EVENTS.filter((e) => e.entities.includes(id));

// ─── Findings ────────────────────────────────────────────────────────────────

export const KEY_FINDINGS = [
  { text: "The complainant's credential was used on the finance workstation at 19:41, 24 minutes before the first transfer.", doc: "D4" as DocId },
  { text: "DEV-77, issued to Krishna Tayal four days earlier, was attached to that workstation for the whole session.", doc: "D4" as DocId },
  { text: "SIM-101 (Krishna Tayal) called SIM-202 (Manthan) at 19:38, three minutes before the login.", doc: "D3" as DocId },
  { text: "After onward transfers, Acc-9033 (Rohan) holds the largest share: ₹9,50,000 of the ₹18,50,000.", doc: "D2" as DocId },
  { text: "A sedan registered to Rohan stopped at an ATM 46 minutes after the last transfer. The occupant was not identified.", doc: "D5" as DocId },
];

export const OPEN_QUESTIONS = [
  "Who was physically at WORKSTATION-FIN-02 at 19:41? There is no camera inside the office.",
  "Does the grey-jacketed visitor (19:15–19:35) connect to the workstation session?",
  "Request ATM withdrawal logs for the kiosk at 21:19–21:21.",
  "Request bank timestamps for TXN-004 and TXN-005, which the ledger dates but does not time.",
  "Establish who used SIM-101 to SIM-404 during the calls; subscriber records name owners, not callers.",
];

export const STATS = {
  people: PEOPLE.length,
  identifiers: ENTITIES.length - PEOPLE.length,
  documents: DOCUMENTS.length,
  transfers: TRANSFERS.length,
  calls: CALLS.length,
  events: EVENTS.length,
  links: LINKS.length,
};
