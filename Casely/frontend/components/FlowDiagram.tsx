"use client";

import type { CaseModel } from "@/lib/model";
import { shortMoney } from "@/lib/format";

// A Sankey-style view of every transfer. Columns are assigned by the longest path
// from an account that only sends money, so funds read left to right.

const W = 960;
const NODE = 10;
const GAP = 22;
const TOP = 28;

function band(x1: number, y1: number, x2: number, y2: number, h: number) {
  const m = (x1 + x2) / 2;
  return `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2} L${x2},${y2 + h} C${m},${y2 + h} ${m},${y1 + h} ${x1},${y1 + h} Z`;
}

export default function FlowDiagram({ m }: { m: CaseModel }) {
  const transfers = m.transfers;
  const ids = [...new Set(transfers.flatMap((t) => [t.source, t.target]))];
  const out = new Map(ids.map((id) => [id, transfers.filter((t) => t.source === id)]));

  // Longest-path layering, ignoring edges that would close a cycle.
  const layer = new Map<string, number>();
  const visiting = new Set<string>();
  const depth = (id: string): number => {
    if (layer.has(id)) return layer.get(id)!;
    visiting.add(id);
    const incoming = transfers.filter((t) => t.target === id && !visiting.has(t.source));
    const d = incoming.length ? Math.max(...incoming.map((t) => depth(t.source) + 1)) : 0;
    visiting.delete(id);
    layer.set(id, d);
    return d;
  };
  ids.forEach(depth);

  const cols = Math.max(...layer.values()) + 1;
  const columns: string[][] = Array.from({ length: cols }, () => []);
  ids.forEach((id) => columns[layer.get(id)!].push(id));

  const size = (id: string) => {
    const inflow = transfers.filter((t) => t.target === id).reduce((s, t) => s + t.amount!, 0);
    const outflow = (out.get(id) ?? []).reduce((s, t) => s + t.amount!, 0);
    return Math.max(inflow, outflow);
  };
  columns.forEach((c) => c.sort((a, b) => size(b) - size(a)));

  const tallest = Math.max(...columns.map((c) => c.length));
  const H = Math.max(260, tallest * 74);
  const span = H - TOP - GAP * (tallest - 1);
  const maxTotal = Math.max(...columns.map((c) => c.reduce((s, id) => s + size(id), 0)));
  const k = span / maxTotal;

  const x0 = 170;
  const x1 = W - 190;
  const X = (col: number) => (cols === 1 ? x0 : x0 + ((x1 - x0) * col) / (cols - 1));
  const pos = new Map<string, { x: number; y: number; h: number }>();
  columns.forEach((c, ci) => {
    const total = c.reduce((s, id) => s + size(id) * k, 0) + GAP * (c.length - 1);
    let y = TOP + (H - TOP - total) / 2;
    for (const id of c) {
      const h = Math.max(size(id) * k, 3);
      pos.set(id, { x: X(ci), y, h });
      y += h + GAP;
    }
  });

  const outCur = new Map(ids.map((id) => [id, pos.get(id)!.y]));
  const inCur = new Map(ids.map((id) => [id, pos.get(id)!.y]));
  const sorted = [...transfers].sort((a, b) => pos.get(a.target)!.y - pos.get(b.target)!.y);
  const bands = sorted.map((t) => {
    const h = t.amount! * k;
    const s = pos.get(t.source)!;
    const d = pos.get(t.target)!;
    const y1 = outCur.get(t.source)!;
    const y2 = inCur.get(t.target)!;
    outCur.set(t.source, y1 + h);
    inCur.set(t.target, y2 + h);
    const back = d.x <= s.x;
    return { t, h, origin: layer.get(t.source) === 0, path: band(s.x + NODE, y1, back ? d.x + NODE : d.x, y2, h), lx: d.x - 6, ly: y2 + h / 2 + 4 };
  });

  const color = (id: string) => {
    const e = m.entity(id);
    return e?.type === "person" || e?.type === "organization" ? "var(--color-fg)" : "var(--color-money)";
  };

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H + 12}`} className="min-w-[640px]" role="img" aria-label="Flow of funds between accounts">
        {bands.map(({ t, path, origin }) => (
          <path key={t.id} d={path} fill={origin ? "var(--color-loss)" : "var(--color-money)"} fillOpacity={origin ? 0.22 : 0.36}>
            <title>{`${m.label(t.source)} → ${m.label(t.target)}: ${shortMoney(t.amount!, m.case.currency)}`}</title>
          </path>
        ))}
        {bands
          .filter((b) => b.h >= 12)
          .map((b) => (
            <text key={b.t.id + "l"} x={b.lx} y={b.ly} textAnchor="end" fontFamily="var(--font-mono)" fontSize="11" fill="var(--color-fg)" stroke="var(--color-surface)" strokeWidth={3} paintOrder="stroke">
              {shortMoney(b.t.amount!, m.case.currency)}
            </text>
          ))}
        {ids.map((id) => {
          const p = pos.get(id)!;
          const left = layer.get(id) === 0;
          const e = m.entity(id);
          return (
            <g key={id}>
              <rect x={p.x} y={p.y} width={NODE} height={p.h} rx={2} fill={color(id)} />
              <text
                x={left ? p.x - 8 : p.x + NODE + 8}
                y={p.y + p.h / 2 - 2}
                textAnchor={left ? "end" : "start"}
                fontSize="12"
                fontFamily={e?.type === "person" ? "var(--font-sans)" : "var(--font-mono)"}
                fill="var(--color-fg)"
                stroke="var(--color-surface)"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {m.label(id)}
              </text>
              <text x={left ? p.x - 8 : p.x + NODE + 8} y={p.y + p.h / 2 + 13} textAnchor={left ? "end" : "start"} fontSize="11" fill="var(--color-muted)" stroke="var(--color-surface)" strokeWidth={3} paintOrder="stroke">
                {[m.owner(e)?.label, shortMoney(size(id), m.case.currency)].filter(Boolean).join(" · ")}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
