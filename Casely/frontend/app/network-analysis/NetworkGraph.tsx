"use client";

import { useEffect, useRef, useState } from "react";
import cytoscape from "cytoscape";
import { Maximize, Minus, Plus, X } from "lucide-react";
import { ENTITIES, LINKS, entityById, linksOf, type LinkType } from "@/lib/case";
import { PALETTE } from "@/lib/palette";
import Link from "next/link";
import { DocRef, ENTITY_TYPE_LABEL, cx } from "@/components/ui";
import { logActivity } from "@/lib/activity";

// Fixed positions: complainant and workstation in the middle, money flowing right
// to the recipient accounts and their holders, phones on the far right.
const POSITIONS: Record<string, { x: number; y: number }> = {
  krishna: { x: -300, y: -200 },
  dev77: { x: -150, y: -200 },
  fin02: { x: 0, y: -200 },
  jishu: { x: 0, y: 10 },
  acc1042: { x: 180, y: -110 },
  acc2281: { x: 180, y: 30 },
  acc9033: { x: 180, y: 170 },
  manthan: { x: 360, y: -110 },
  naman: { x: 360, y: 30 },
  rohan: { x: 360, y: 170 },
  rj14: { x: 360, y: 290 },
  sim101: { x: 540, y: -250 },
  sim202: { x: 540, y: -110 },
  sim303: { x: 540, y: 30 },
  sim404: { x: 540, y: 170 },
};

const NODE_STYLE: Record<string, { color: string; shape: cytoscape.Css.NodeShape; w: number; h: number }> = {
  person: { color: PALETTE.fg, shape: "ellipse", w: 24, h: 24 },
  sim: { color: PALETTE.comms, shape: "diamond", w: 18, h: 18 },
  account: { color: PALETTE.money, shape: "round-rectangle", w: 22, h: 16 },
  device: { color: PALETTE.digital, shape: "hexagon", w: 20, h: 20 },
  vehicle: { color: PALETTE.physical, shape: "round-triangle", w: 20, h: 20 },
  place: { color: PALETTE.digital, shape: "round-rectangle", w: 24, h: 16 },
};

const LINK_TYPES: { type: LinkType; label: string; color: string; dash?: string }[] = [
  { type: "disputed", label: "Disputed debit", color: PALETTE.loss },
  { type: "onward", label: "Onward transfer", color: PALETTE.money, dash: "6 4" },
  { type: "call", label: "Call", color: PALETTE.comms, dash: "2 3" },
  { type: "device", label: "Device & login", color: PALETTE.digital },
  { type: "holds", label: "Registered to", color: PALETTE.lineStrong },
];

// Spread parallel or overlapping edges apart.
const CURVE: Record<string, number> = { "L-C1": -28, "L-C3": 28, "L-C5": -60, "L-O2": 60 };

type Selection = { kind: "node"; id: string } | { kind: "edge"; id: string } | null;

export default function NetworkGraph() {
  const container = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [hidden, setHidden] = useState<Set<LinkType>>(new Set());

  useEffect(() => {
    if (!container.current) return;

    const cy = cytoscape({
      container: container.current,
      elements: [
        ...ENTITIES.map((e) => ({ data: { id: e.id, label: e.label, type: e.type }, position: { ...POSITIONS[e.id] } })),
        ...LINKS.map((l) => ({
          data: { id: l.id, source: l.source, target: l.target, type: l.type, label: l.type === "holds" ? "" : l.label, cpd: CURVE[l.id] ?? 0 },
        })),
      ],
      layout: { name: "preset", padding: 40 },
      minZoom: 0.35,
      maxZoom: 2.5,
      autoungrabify: false,
      boxSelectionEnabled: false,
      style: [
        {
          selector: "node",
          style: {
            label: "data(label)",
            color: PALETTE.muted,
            "font-family": "IBM Plex Sans, sans-serif",
            "font-size": 11,
            "text-valign": "bottom",
            "text-margin-y": 6,
            "border-width": 0,
            "overlay-opacity": 0,
          },
        },
        ...Object.entries(NODE_STYLE).map(([type, s]) => ({
          selector: `node[type = "${type}"]`,
          style: { "background-color": s.color, shape: s.shape, width: s.w, height: s.h },
        })),
        { selector: 'node[type = "person"]', style: { color: PALETTE.fg, "font-size": 12, "font-weight": 500 } },
        { selector: 'node[type != "person"]', style: { "font-family": "IBM Plex Mono, monospace", "font-size": 10.5 } },
        {
          selector: "edge",
          style: {
            width: 1.4,
            "curve-style": "unbundled-bezier",
            "control-point-distances": "data(cpd)",
            "control-point-weights": 0.5,
            "target-arrow-shape": "triangle",
            "arrow-scale": 0.7,
            label: "data(label)",
            "font-family": "IBM Plex Mono, monospace",
            "font-size": 9.5,
            color: PALETTE.muted,
            "text-background-color": PALETTE.canvas,
            "text-background-opacity": 1,
            "text-background-padding": "2px",
            "overlay-opacity": 0,
          },
        },
        ...LINK_TYPES.map((t) => ({
          selector: `edge[type = "${t.type}"]`,
          style: {
            "line-color": t.color,
            "target-arrow-color": t.color,
            "line-style": (t.dash ? (t.type === "call" ? "dotted" : "dashed") : "solid") as cytoscape.Css.LineStyle,
            width: t.type === "disputed" ? 2.4 : t.type === "holds" ? 1 : 1.5,
          },
        })),
        { selector: 'edge[type = "holds"]', style: { "target-arrow-shape": "none" } },
        { selector: ".faded", style: { opacity: 0.12 } },
        { selector: "node.focus", style: { "border-width": 2, "border-color": PALETTE.accent } },
        { selector: "edge.focus", style: { width: 3, "z-index": 10 } },
      ],
    });

    const focus = (ele: cytoscape.SingularElementArgument) => {
      cy.elements().removeClass("faded focus");
      const hood = ele.isNode() ? ele.closedNeighborhood() : ele.union(ele.connectedNodes());
      cy.elements().not(hood).addClass("faded");
      ele.addClass("focus");
    };

    cy.on("tap", "node", (e) => {
      focus(e.target);
      setSelection({ kind: "node", id: e.target.id() });
      logActivity("Inspected graph node", entityById(e.target.id())?.label ?? e.target.id());
    });
    cy.on("tap", "edge", (e) => {
      focus(e.target);
      setSelection({ kind: "edge", id: e.target.id() });
    });
    cy.on("tap", (e) => {
      if (e.target === cy) {
        cy.elements().removeClass("faded focus");
        setSelection(null);
      }
    });

    const fit = () => cy.fit(undefined, 28);
    fit();
    const ro = new ResizeObserver(() => {
      cy.resize();
      fit();
    });
    ro.observe(container.current);

    cyRef.current = cy;
    return () => {
      ro.disconnect();
      cy.destroy();
      cyRef.current = null;
    };
  }, []);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.edges().forEach((edge) => {
      edge.style("display", hidden.has(edge.data("type")) ? "none" : "element");
    });
  }, [hidden]);

  const toggle = (t: LinkType) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });

  const zoom = (factor: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({ level: cy.zoom() * factor, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
  };

  const clear = () => {
    cyRef.current?.elements().removeClass("faded focus");
    cyRef.current?.elements().unselect();
    setSelection(null);
  };

  const selectNode = (id: string) => {
    const cy = cyRef.current;
    if (!cy) return;
    const n = cy.getElementById(id);
    cy.elements().removeClass("faded focus");
    cy.elements().not(n.closedNeighborhood()).addClass("faded");
    n.addClass("focus");
    setSelection({ kind: "node", id });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <div className="xl:col-span-8">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {LINK_TYPES.map((t) => {
            const on = !hidden.has(t.type);
            return (
              <button
                key={t.type}
                onClick={() => toggle(t.type)}
                aria-pressed={on}
                className={cx(
                  "inline-flex h-7 items-center gap-2 rounded-md border px-2.5 text-[12.5px] transition-colors",
                  on ? "border-line-strong bg-raised text-fg" : "border-line text-dim line-through decoration-dim",
                )}
              >
                <svg width="18" height="6" aria-hidden>
                  <line x1="0" y1="3" x2="18" y2="3" stroke={t.color} strokeWidth="2" strokeDasharray={t.dash} />
                </svg>
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="relative h-[560px] overflow-hidden rounded-lg border border-line bg-canvas sm:h-[620px]">
          <div ref={container} className="h-full w-full" aria-label="Relationship graph" role="img" />
          <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-md border border-line bg-surface">
            <button aria-label="Zoom in" onClick={() => zoom(1.25)} className="p-2 text-muted hover:bg-raised hover:text-fg">
              <Plus className="size-4" />
            </button>
            <button aria-label="Zoom out" onClick={() => zoom(0.8)} className="border-t border-line p-2 text-muted hover:bg-raised hover:text-fg">
              <Minus className="size-4" />
            </button>
            <button aria-label="Fit to view" onClick={() => cyRef.current?.fit(undefined, 40)} className="border-t border-line p-2 text-muted hover:bg-raised hover:text-fg">
              <Maximize className="size-4" />
            </button>
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-line bg-surface/90 px-3 py-2 text-[11.5px] text-muted">
            {Object.entries(NODE_STYLE).map(([type, s]) => (
              <span key={type} className="inline-flex items-center gap-1.5">
                <span className={cx("size-2", s.shape === "ellipse" ? "rounded-full" : s.shape === "diamond" ? "rotate-45" : "rounded-[2px]")} style={{ background: s.color }} />
                {ENTITY_TYPE_LABEL[type as keyof typeof ENTITY_TYPE_LABEL]}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-2 text-[12.5px] text-dim">Drag to pan, scroll to zoom. Nodes can be moved.</p>
      </div>

      <aside className="xl:col-span-4">
        <div className="rounded-lg border border-line bg-surface xl:sticky xl:top-20">
          <Inspector selection={selection} onClear={clear} onSelectNode={selectNode} />
        </div>
      </aside>
    </div>
  );
}

function Inspector({ selection, onClear, onSelectNode }: { selection: Selection; onClear: () => void; onSelectNode: (id: string) => void }) {
  if (!selection) {
    return (
      <div className="p-5">
        <h2 className="text-[13.5px] font-medium">Nothing selected</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          Select a person, phone, account or link. You&apos;ll see the record it comes from and the limit on what it shows.
        </p>
        <div className="mt-5 space-y-2 border-t border-line pt-4 text-[12.5px] text-dim">
          <p>Every link in this graph is taken from a document. Casely draws no inferred edges.</p>
          <p>A link records an association. It is not evidence of intent.</p>
        </div>
      </div>
    );
  }

  const header = (eyebrow: string, title: string, mono: boolean) => (
    <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <div className="eyebrow">{eyebrow}</div>
        <h2 className={cx("mt-1 text-[16px] font-medium", mono && "font-mono text-[15px]")}>{title}</h2>
      </div>
      <button aria-label="Clear selection" onClick={onClear} className="rounded-md p-1 text-dim hover:bg-raised hover:text-fg">
        <X className="size-4" />
      </button>
    </div>
  );

  if (selection.kind === "edge") {
    const l = LINKS.find((x) => x.id === selection.id)!;
    const meta = LINK_TYPES.find((t) => t.type === l.type)!;
    return (
      <div>
        {header(meta.label, l.label || meta.label, false)}
        <div className="space-y-4 px-5 py-4 text-[13px]">
          <div className="flex items-center gap-2">
            <button onClick={() => onSelectNode(l.source)} className="hover:underline">
              {entityById(l.source)!.label}
            </button>
            <span className="text-dim">→</span>
            <button onClick={() => onSelectNode(l.target)} className="hover:underline">
              {entityById(l.target)!.label}
            </button>
          </div>
          <div>
            <div className="text-[12px] text-dim">Record</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              {l.basis} <DocRef id={l.doc} />
            </div>
          </div>
          <div className="rounded-md border border-line bg-raised/50 px-3 py-2.5 text-muted" style={{ boxShadow: `inset 2px 0 0 ${PALETTE.money}` }}>
            <span className="font-medium text-fg">Does not show: </span>
            {l.caveat}
          </div>
        </div>
      </div>
    );
  }

  const e = entityById(selection.id)!;
  const links = linksOf(e.id);
  return (
    <div>
      {header(ENTITY_TYPE_LABEL[e.type], e.label, e.type !== "person")}
      <div className="space-y-4 px-5 py-4">
        <div>
          <p className="text-[13px] text-muted">{e.role}</p>
          <p className="mt-2 text-[13.5px] leading-relaxed">{e.note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-dim">
          Named in {e.docs.map((d) => <DocRef key={d} id={d} />)}
        </div>
        <div className="border-t border-line pt-3">
          <div className="text-[12px] text-dim">{links.length} links</div>
          <ul className="mt-1.5 space-y-1.5">
            {links.map((l) => {
              const other = l.source === e.id ? l.target : l.source;
              return (
                <li key={l.id} className="flex items-baseline gap-2 text-[13px]">
                  <span className="size-1.5 shrink-0 translate-y-[-2px] rounded-full" style={{ background: LINK_TYPES.find((t) => t.type === l.type)!.color }} />
                  <button onClick={() => onSelectNode(other)} className="hover:underline">
                    {entityById(other)!.label}
                  </button>
                  <span className="truncate text-[12px] text-dim">{l.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="border-t border-line pt-3 text-[12.5px]">
          <Link href={`/entity-explorer?id=${e.id}`} className="text-muted hover:text-fg">
            Open full record →
          </Link>
        </div>
      </div>
    </div>
  );
}
