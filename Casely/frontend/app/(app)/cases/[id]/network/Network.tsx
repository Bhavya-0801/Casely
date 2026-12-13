"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import cytoscape from "cytoscape";
import fcose from "cytoscape-fcose";
import { LayoutGrid, Maximize, Minus, Plus, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import type { EntityType, LinkType } from "@/lib/types";
import { PALETTE } from "@/lib/palette";
import { useCase } from "@/components/case/CaseProvider";
import { Button, ConfirmDialog, DocRef, ENTITY_TYPE_LABEL, EmptyState, LINK_LABEL, PageHeader, Tag, cx } from "@/components/ui";

cytoscape.use(fcose);

const NODE: Record<EntityType, { color: string; shape: cytoscape.Css.NodeShape; w: number; h: number }> = {
  person: { color: PALETTE.fg, shape: "ellipse", w: 24, h: 24 },
  organization: { color: "#c4a17f", shape: "round-rectangle", w: 26, h: 20 },
  phone: { color: PALETTE.comms, shape: "diamond", w: 18, h: 18 },
  account: { color: PALETTE.money, shape: "round-rectangle", w: 22, h: 16 },
  device: { color: PALETTE.digital, shape: "hexagon", w: 20, h: 20 },
  vehicle: { color: PALETTE.physical, shape: "round-triangle", w: 20, h: 20 },
  place: { color: PALETTE.digital, shape: "round-rectangle", w: 24, h: 16 },
  other: { color: PALETTE.muted, shape: "ellipse", w: 16, h: 16 },
};

const EDGE: { type: LinkType; color: string; dash?: string }[] = [
  { type: "transfer", color: PALETTE.money },
  { type: "call", color: PALETTE.comms, dash: "2 3" },
  { type: "message", color: PALETTE.comms, dash: "2 3" },
  { type: "access", color: PALETTE.digital },
  { type: "association", color: PALETTE.muted, dash: "6 4" },
  { type: "ownership", color: PALETTE.lineStrong },
  { type: "other", color: PALETTE.dim, dash: "6 4" },
];

type Sel = { kind: "node" | "edge"; id: string } | null;

const posKey = (id: string) => `casely.layout.${id}`;

export default function Network() {
  const { m, refresh, base } = useCase();
  const container = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const [sel, setSel] = useState<Sel>(null);
  const [hidden, setHidden] = useState<Set<LinkType>>(new Set());
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const present = EDGE.filter((e) => m.links.some((l) => l.type === e.type));
  const signature = m.entities.map((e) => e.id).join() + "|" + m.links.map((l) => l.id).join();

  useEffect(() => {
    if (!container.current || !m.entities.length) return;
    let saved: Record<string, { x: number; y: number }> = {};
    try {
      saved = JSON.parse(localStorage.getItem(posKey(m.case.id)) || "{}");
    } catch {
      saved = {};
    }
    const allSaved = m.entities.every((e) => saved[e.id]);

    const cy = cytoscape({
      container: container.current,
      elements: [
        ...m.entities.map((e) => ({ data: { id: e.id, label: e.label, type: e.type }, position: saved[e.id] ? { ...saved[e.id] } : undefined })),
        ...m.links
          .filter((l) => l.source !== l.target)
          .map((l) => ({ data: { id: l.id, source: l.source, target: l.target, type: l.type, label: l.type === "ownership" ? "" : l.label } })),
      ],
      minZoom: 0.2,
      maxZoom: 2.5,
      boxSelectionEnabled: false,
      style: [
        {
          selector: "node",
          style: {
            label: "data(label)",
            color: PALETTE.muted,
            "font-family": "IBM Plex Mono, monospace",
            "font-size": 10.5,
            "text-valign": "bottom",
            "text-margin-y": 6,
            "text-max-width": "140px",
            "text-wrap": "ellipsis",
            "overlay-opacity": 0,
          },
        },
        ...Object.entries(NODE).map(([type, s]) => ({
          selector: `node[type = "${type}"]`,
          style: { "background-color": s.color, shape: s.shape, width: s.w, height: s.h },
        })),
        { selector: 'node[type = "person"], node[type = "organization"]', style: { color: PALETTE.fg, "font-family": "IBM Plex Sans, sans-serif", "font-size": 12, "font-weight": 500 } },
        {
          selector: "edge",
          style: {
            width: 1.4,
            "curve-style": "bezier",
            "target-arrow-shape": "triangle",
            "arrow-scale": 0.7,
            label: "data(label)",
            "font-family": "IBM Plex Mono, monospace",
            "font-size": 9.5,
            color: PALETTE.muted,
            "text-background-color": PALETTE.canvas,
            "text-background-opacity": 1,
            "text-background-padding": "2px",
            "text-max-width": "120px",
            "text-wrap": "ellipsis",
            "overlay-opacity": 0,
          },
        },
        ...EDGE.map((t) => ({
          selector: `edge[type = "${t.type}"]`,
          style: {
            "line-color": t.color,
            "target-arrow-color": t.color,
            "line-style": (t.dash ? (t.dash.startsWith("2") ? "dotted" : "dashed") : "solid") as cytoscape.Css.LineStyle,
            width: t.type === "transfer" ? 2.2 : t.type === "ownership" ? 1 : 1.5,
          },
        })),
        { selector: 'edge[type = "ownership"]', style: { "target-arrow-shape": "none" } },
        { selector: ".faded", style: { opacity: 0.12 } },
        { selector: "node.focus", style: { "border-width": 2, "border-color": PALETTE.accent } },
        { selector: "edge.focus", style: { width: 3, "z-index": 10 } },
      ],
      layout: allSaved
        ? { name: "preset", padding: 30 }
        : ({ name: "fcose", quality: "proof", animate: false, nodeRepulsion: 22000, idealEdgeLength: 150, nodeSeparation: 120, edgeElasticity: 0.3, gravity: 0.15, padding: 30 } as cytoscape.LayoutOptions),
    });

    const save = () => {
      const pos: Record<string, { x: number; y: number }> = {};
      cy.nodes().forEach((n) => {
        pos[n.id()] = n.position();
      });
      try {
        localStorage.setItem(posKey(m.case.id), JSON.stringify(pos));
      } catch {
        // storage unavailable: layout just won't persist
      }
    };
    if (!allSaved) save();
    cy.on("dragfree", "node", save);

    const focus = (ele: cytoscape.SingularElementArgument) => {
      cy.elements().removeClass("faded focus");
      const hood = ele.isNode() ? ele.closedNeighborhood() : ele.union(ele.connectedNodes());
      cy.elements().not(hood).addClass("faded");
      ele.addClass("focus");
    };
    cy.on("tap", "node", (e) => {
      focus(e.target);
      setSel({ kind: "node", id: e.target.id() });
    });
    cy.on("tap", "edge", (e) => {
      focus(e.target);
      setSel({ kind: "edge", id: e.target.id() });
    });
    cy.on("tap", (e) => {
      if (e.target === cy) {
        cy.elements().removeClass("faded focus");
        setSel(null);
      }
    });
    cy.fit(undefined, 30);
    const ro = new ResizeObserver(() => cy.resize());
    ro.observe(container.current);
    cyRef.current = cy;
    return () => {
      ro.disconnect();
      cy.destroy();
      cyRef.current = null;
    };
    // Rebuild only when the set of entities or links changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(() => {
    cyRef.current?.edges().forEach((edge) => {
      edge.style("display", hidden.has(edge.data("type")) ? "none" : "element");
    });
  }, [hidden, signature]);

  const relayout = () => {
    const cy = cyRef.current;
    if (!cy) return;
    try {
      localStorage.removeItem(posKey(m.case.id));
    } catch {}
    cy.layout({ name: "fcose", quality: "proof", animate: true, animationDuration: 500, randomize: true, nodeRepulsion: 22000, idealEdgeLength: 150, nodeSeparation: 120, edgeElasticity: 0.3, gravity: 0.15, padding: 30 } as cytoscape.LayoutOptions)
      .on("layoutstop", () => {
        const pos: Record<string, { x: number; y: number }> = {};
        cy.nodes().forEach((n) => {
          pos[n.id()] = n.position();
        });
        try {
          localStorage.setItem(posKey(m.case.id), JSON.stringify(pos));
        } catch {}
      })
      .run();
  };

  const zoom = (f: number) => {
    const cy = cyRef.current;
    if (cy) cy.zoom({ level: cy.zoom() * f, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
  };

  const clear = () => {
    cyRef.current?.elements().removeClass("faded focus");
    setSel(null);
  };

  const selectNode = (id: string) => {
    const cy = cyRef.current;
    if (!cy) return;
    const n = cy.getElementById(id);
    cy.elements().removeClass("faded focus");
    cy.elements().not(n.closedNeighborhood()).addClass("faded");
    n.addClass("focus");
    setSel({ kind: "node", id });
  };

  const removeLink = async () => {
    if (sel?.kind !== "edge") return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/cases/${m.case.id}/links/${sel.id}`, { method: "DELETE" });
      setRemoving(false);
      setSel(null);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!m.entities.length) {
    return (
      <div className="space-y-6">
        <PageHeader title="Network" description="Relationships between people, accounts, phones and devices." />
        <EmptyState title="Nothing to draw yet">The graph fills in as documents are analysed.</EmptyState>
      </div>
    );
  }

  const link = sel?.kind === "edge" ? m.links.find((l) => l.id === sel.id) : undefined;
  const ent = sel?.kind === "node" ? m.entity(sel.id) : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Network"
        description={`${m.entities.length} entities and ${m.links.length} documented links. Select anything to see the record behind it and what it does not show.`}
      />
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {present.map((t) => {
              const on = !hidden.has(t.type);
              return (
                <button
                  key={t.type}
                  aria-pressed={on}
                  onClick={() =>
                    setHidden((prev) => {
                      const next = new Set(prev);
                      if (next.has(t.type)) next.delete(t.type);
                      else next.add(t.type);
                      return next;
                    })
                  }
                  className={cx(
                    "inline-flex h-7 items-center gap-2 rounded-md border px-2.5 text-[12.5px] transition-colors",
                    on ? "border-line-strong bg-raised text-fg" : "border-line text-dim line-through decoration-dim",
                  )}
                >
                  <svg width="18" height="6" aria-hidden>
                    <line x1="0" y1="3" x2="18" y2="3" stroke={t.color} strokeWidth="2" strokeDasharray={t.dash} />
                  </svg>
                  {LINK_LABEL[t.type]}
                </button>
              );
            })}
          </div>
          <div className="relative h-[560px] overflow-hidden rounded-lg border border-line bg-canvas sm:h-[640px]">
            <div ref={container} className="h-full w-full" role="img" aria-label="Relationship graph" />
            <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-md border border-line bg-surface">
              <button aria-label="Zoom in" onClick={() => zoom(1.25)} className="p-2 text-muted hover:bg-raised hover:text-fg">
                <Plus className="size-4" />
              </button>
              <button aria-label="Zoom out" onClick={() => zoom(0.8)} className="border-t border-line p-2 text-muted hover:bg-raised hover:text-fg">
                <Minus className="size-4" />
              </button>
              <button aria-label="Fit to view" onClick={() => cyRef.current?.fit(undefined, 30)} className="border-t border-line p-2 text-muted hover:bg-raised hover:text-fg">
                <Maximize className="size-4" />
              </button>
              <button aria-label="Re-arrange" title="Re-arrange" onClick={relayout} className="border-t border-line p-2 text-muted hover:bg-raised hover:text-fg">
                <LayoutGrid className="size-4" />
              </button>
            </div>
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-line bg-surface/90 px-3 py-2 text-[11.5px] text-muted">
              {(Object.keys(NODE) as EntityType[])
                .filter((t) => m.entities.some((e) => e.type === t))
                .map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5">
                    <span className={cx("size-2", NODE[t].shape === "ellipse" ? "rounded-full" : NODE[t].shape === "diamond" ? "rotate-45" : "rounded-[2px]")} style={{ background: NODE[t].color }} />
                    {ENTITY_TYPE_LABEL[t]}
                  </span>
                ))}
            </div>
          </div>
          <p className="mt-2 text-[12.5px] text-dim">Drag to pan, scroll to zoom. Moved nodes keep their place in this browser.</p>
        </div>

        <aside className="xl:col-span-4">
          <div className="rounded-lg border border-line bg-surface xl:sticky xl:top-20">
            {!sel && (
              <div className="p-5">
                <h2 className="text-[13.5px] font-medium">Nothing selected</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">Select a person, phone, account or link to see the record it comes from.</p>
                <p className="mt-5 border-t border-line pt-4 text-[12.5px] text-dim">A link records an association. It is not evidence of intent.</p>
              </div>
            )}
            {(link || ent) && (
              <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <div className="eyebrow">{link ? LINK_LABEL[link.type] : ENTITY_TYPE_LABEL[ent!.type]}</div>
                  <h2 className={cx("mt-1 break-words text-[16px] font-medium", ent && ent.type !== "person" && "font-mono text-[15px]")}>
                    {link ? link.label || LINK_LABEL[link.type] : ent!.label}
                  </h2>
                </div>
                <button aria-label="Clear selection" onClick={clear} className="rounded-md p-1 text-dim hover:bg-raised hover:text-fg">
                  <X className="size-4" />
                </button>
              </div>
            )}
            {link && (
              <div className="space-y-4 px-5 py-4 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => selectNode(link.source)} className="hover:underline">
                    {m.label(link.source)}
                  </button>
                  <span className="text-dim">→</span>
                  <button onClick={() => selectNode(link.target)} className="hover:underline">
                    {m.label(link.target)}
                  </button>
                  {link.classification !== "documented" && <Tag>{link.classification === "testimony" ? "Testimony" : "Inferred"}</Tag>}
                </div>
                {(link.basis || link.doc_id) && (
                  <div>
                    <div className="text-[12px] text-dim">Record</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      {link.basis}
                      {m.doc(link.doc_id) && <DocRef base={base} id={link.doc_id!} code={m.doc(link.doc_id)!.code} title={m.doc(link.doc_id)!.filename} />}
                    </div>
                  </div>
                )}
                {link.caveat && (
                  <div className="rounded-md border border-line bg-raised/50 px-3 py-2.5 text-muted" style={{ boxShadow: `inset 2px 0 0 ${PALETTE.money}` }}>
                    <span className="font-medium text-fg">Does not show: </span>
                    {link.caveat}
                  </div>
                )}
                <Button variant="ghost" onClick={() => setRemoving(true)} className="-ml-2">
                  <Trash2 className="size-3.5" /> Remove link
                </Button>
              </div>
            )}
            {ent && (
              <div className="space-y-4 px-5 py-4">
                {ent.role && <p className="text-[13px] text-muted">{ent.role}</p>}
                {ent.note && <p className="text-[13.5px] leading-relaxed">{ent.note}</p>}
                <div className="border-t border-line pt-3">
                  <div className="text-[12px] text-dim">{m.linksOf(ent.id).length} links</div>
                  <ul className="mt-1.5 space-y-1.5">
                    {m.linksOf(ent.id).map((l) => {
                      const other = l.source === ent.id ? l.target : l.source;
                      return (
                        <li key={l.id} className="flex items-baseline gap-2 text-[13px]">
                          <span className="size-1.5 shrink-0 -translate-y-0.5 rounded-full" style={{ background: EDGE.find((t) => t.type === l.type)?.color }} />
                          <button onClick={() => selectNode(other)} className="hover:underline">
                            {m.label(other)}
                          </button>
                          <span className="truncate text-[12px] text-dim">{l.label || LINK_LABEL[l.type]}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <Link href={`${base}/entities?id=${ent.id}`} className="block border-t border-line pt-3 text-[12.5px] text-muted hover:text-fg">
                  Open full record →
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>
      <ConfirmDialog open={removing} onClose={() => setRemoving(false)} onConfirm={removeLink} busy={busy} error={error} title="Remove this link?" confirmLabel="Remove">
        <p>The link is removed from the case graph. Re-analysing its source document would extract it again.</p>
      </ConfirmDialog>
    </div>
  );
}
