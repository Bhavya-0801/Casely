import type { CaseData, Doc, Entity, Link } from "./types";

/** Lookup tables and derived figures for one case, computed once per load. */
export function buildModel(data: CaseData) {
  const entities = new Map(data.entities.map((e) => [e.id, e]));
  const docs = new Map(data.documents.map((d) => [d.id, d]));
  const transfers = data.links.filter((l) => l.type === "transfer" && l.amount != null);
  const calls = data.links.filter((l) => l.type === "call" || l.type === "message");

  const positions = new Map<string, { id: string; inflow: number; outflow: number }>();
  for (const t of transfers) {
    for (const [id, dir] of [
      [t.source, "outflow"],
      [t.target, "inflow"],
    ] as const) {
      const p = positions.get(id) ?? { id, inflow: 0, outflow: 0 };
      p[dir] += t.amount!;
      positions.set(id, p);
    }
  }

  return {
    ...data,
    entity: (id: string | null | undefined) => (id ? entities.get(id) : undefined),
    doc: (id: string | null | undefined) => (id ? docs.get(id) : undefined),
    docByCode: (code: string) => data.documents.find((d) => d.code === code),
    label: (id: string | null | undefined) => (id ? (entities.get(id)?.label ?? "Unknown") : "Unknown"),
    owner: (e: Entity | undefined) => (e?.owner_id ? entities.get(e.owner_id) : undefined),
    identifiersOf: (id: string) => data.entities.filter((e) => e.owner_id === id),
    linksOf: (id: string) => data.links.filter((l) => l.source === id || l.target === id),
    eventsOf: (id: string) => data.events.filter((e) => e.entities.includes(id)),
    docsOf: (e: Entity) => e.doc_ids.map((d) => docs.get(d)).filter(Boolean) as Doc[],
    transfers,
    calls,
    positions: [...positions.values()].map((p) => ({ ...p, net: p.inflow - p.outflow })),
    processing: data.documents.some((d) => d.status === "queued" || d.status === "processing"),
  };
}

export type CaseModel = ReturnType<typeof buildModel>;
export type { Link };
