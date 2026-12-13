export type EntityType = "person" | "organization" | "phone" | "account" | "device" | "vehicle" | "place" | "other";
export type LinkType = "transfer" | "call" | "message" | "ownership" | "access" | "association" | "other";
export type Category = "communication" | "digital" | "financial" | "physical" | "legal" | "other";
export type DocStatus = "queued" | "processing" | "ready" | "stored" | "failed";

export interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export interface CaseSummary {
  id: string;
  ref: string;
  title: string;
  category: string;
  location: string;
  status: "open" | "closed";
  summary: string;
  reported_loss: number | null;
  currency: string;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  counts: { documents?: number; entities?: number; events?: number };
}

export interface Brief {
  findings?: { text: string; docs: string[] }[];
  open_questions?: string[];
}

export interface CaseDetail extends CaseSummary {
  brief: Brief;
  brief_updated_at: string | null;
}

export interface Doc {
  id: string;
  code: string;
  seq: number;
  filename: string;
  kind: string;
  ref: string;
  summary: string;
  mime: string;
  size: number;
  sha256: string;
  status: DocStatus;
  error: string;
  counts: { entities?: number; links?: number; events?: number; dropped?: number };
  created_at: string;
  text?: string;
}

export interface Entity {
  id: string;
  label: string;
  type: EntityType;
  role: string;
  note: string;
  owner_id: string | null;
  aliases: string[];
  doc_ids: string[];
  origin: string;
}

export interface Link {
  id: string;
  source: string;
  target: string;
  type: LinkType;
  label: string;
  amount: number | null;
  occurred_at: string | null;
  duration_seconds: number | null;
  basis: string;
  caveat: string;
  classification: "documented" | "testimony" | "inferred";
  doc_id: string | null;
  origin: string;
}

export interface CaseEvent {
  id: string;
  at: string;
  end: string | null;
  date_only: boolean;
  category: Category;
  title: string;
  detail: string;
  basis: "record" | "testimony";
  entities: string[];
  doc_id: string | null;
  origin: string;
}

export interface CaseData {
  case: CaseDetail;
  documents: Doc[];
  entities: Entity[];
  links: Link[];
  events: CaseEvent[];
  ai_enabled: boolean;
}

export interface AuditEntry {
  id: number;
  at: string;
  actor: string;
  action: string;
  target: string;
  hash: string;
}

export interface Verification {
  intact: boolean;
  count: number;
  head?: string;
  broken_at?: number;
}

export interface Answer {
  answer: string;
  facts: string[];
  inferences: string[];
  citations: { doc: string; doc_id: string; excerpt: string }[];
  limitations: string;
  mode: "ai" | "search";
}
