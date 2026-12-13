import { ACCOUNT_POSITIONS, DISPUTED, ONWARD, REPORTED_LOSS, entityById, lakh } from "@/lib/case";

// Three columns: the complainant's account → what each recipient received → what each
// holds after onward transfers. Onward transfers are drawn out of each account's
// original receipt; money is fungible, so this is a simplification of order, not amount.

const W = 960;
const H = 330;
const TOP = 26;
const GAP = 22;
const NODE = 10;
const X = [170, 480, 790];
const SPAN = H - TOP - GAP * 2;
const k = SPAN / REPORTED_LOSS;

const ACCS = ACCOUNT_POSITIONS.map((p) => p.account);

function stack(values: number[]) {
  let y = TOP;
  return values.map((v) => {
    const node = { y, h: v * k };
    y += v * k + GAP;
    return node;
  });
}

function band(x1: number, y1: number, x2: number, y2: number, h: number) {
  const m = (x1 + x2) / 2;
  return `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2} L${x2},${y2 + h} C${m},${y2 + h} ${m},${y1 + h} ${x1},${y1 + h} Z`;
}

export default function FlowDiagram() {
  const mid = stack(ACCS.map((a) => DISPUTED.find((t) => t.to === a)!.amount));
  const end = stack(ACCOUNT_POSITIONS.map((p) => p.held));
  const srcY = TOP + GAP; // centre the single source against the stacked column
  const srcH = REPORTED_LOSS * k;

  // Disputed: source → middle
  const disputed = ACCS.map((a, i) => {
    const before = mid.slice(0, i).reduce((s, n) => s + n.h, 0);
    return { key: a, path: band(X[0] + NODE, srcY + before, X[1], mid[i].y, mid[i].h) };
  });

  // Middle → end: retained amount + onward transfers, ordered by target.
  const outCursor = mid.map((n) => n.y);
  const inCursor = end.map((n) => n.y);
  const flows: { key: string; path: string; onward: boolean; amount: number; mx: number; my: number }[] = [];
  ACCS.forEach((a, i) => {
    const received = DISPUTED.find((t) => t.to === a)!.amount;
    const outs = ONWARD.filter((t) => t.from === a);
    const retained = received - outs.reduce((s, t) => s + t.amount, 0);
    const parts = [{ to: a, amount: retained, onward: false }, ...outs.map((t) => ({ to: t.to, amount: t.amount, onward: true }))].sort(
      (p, q) => ACCS.indexOf(p.to) - ACCS.indexOf(q.to),
    );
    for (const p of parts) {
      const j = ACCS.indexOf(p.to);
      const h = p.amount * k;
      const y1 = outCursor[i];
      const y2 = inCursor[j];
      flows.push({ key: `${a}-${p.to}`, path: band(X[1] + NODE, y1, X[2], y2, h), onward: p.onward, amount: p.amount, mx: (X[1] + X[2]) / 2, my: (y1 + y2) / 2 + h / 2 });
      outCursor[i] += h;
      inCursor[j] += h;
    }
  });

  const label = (id: string) => entityById(id)!.label;
  const holder = (id: string) => entityById(entityById(id)!.owner!)!.label;

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H + 10}`} className="min-w-[640px]" role="img" aria-label="Flow of the disputed ₹18.5 lakh from the complainant to recipient accounts and onward">
        <g fontFamily="var(--font-mono)" fontSize="11" fill="var(--color-dim)">
          <text x={X[0] + NODE} y={12} textAnchor="end">DEBITED</text>
          <text x={X[1] + NODE / 2} y={12} textAnchor="middle">RECEIVED</text>
          <text x={X[2]} y={12}>HELD AT END</text>
        </g>

        {disputed.map((d) => (
          <path key={d.key} d={d.path} fill="var(--color-loss)" fillOpacity={0.28} />
        ))}
        {flows.map((f) => (
          <path key={f.key} d={f.path} fill={f.onward ? "var(--color-money)" : "var(--color-dim)"} fillOpacity={f.onward ? 0.42 : 0.2}>
            <title>{f.onward ? `Onward ${lakh(f.amount)}` : `Retained ${lakh(f.amount)}`}</title>
          </path>
        ))}
        {flows
          .filter((f) => f.onward)
          .map((f) => (
            <text key={f.key + "t"} x={f.mx} y={f.my + 4} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="11" fill="var(--color-fg)" stroke="var(--color-surface)" strokeWidth={3} paintOrder="stroke">
              {lakh(f.amount)}
            </text>
          ))}

        {/* nodes */}
        <rect x={X[0]} y={srcY} width={NODE} height={srcH} rx={2} fill="var(--color-loss)" />
        <text x={X[0] - 10} y={srcY + srcH / 2 - 4} textAnchor="end" fontSize="13" fill="var(--color-fg)">Jishu Ghosh</text>
        <text x={X[0] - 10} y={srcY + srcH / 2 + 13} textAnchor="end" fontSize="12" fontFamily="var(--font-mono)" fill="var(--color-loss)">{lakh(REPORTED_LOSS)}</text>

        {ACCS.map((a, i) => (
          <g key={a}>
            <rect x={X[1]} y={mid[i].y} width={NODE} height={mid[i].h} rx={2} fill="var(--color-money)" />
            <text x={X[1] - 8} y={mid[i].y + 12} textAnchor="end" fontSize="12" fontFamily="var(--font-mono)" fill="var(--color-fg)" stroke="var(--color-surface)" strokeWidth={3} paintOrder="stroke">
              {label(a)}
            </text>
            <text x={X[1] - 8} y={mid[i].y + 27} textAnchor="end" fontSize="11" fill="var(--color-muted)" stroke="var(--color-surface)" strokeWidth={3} paintOrder="stroke">
              {holder(a)} · {lakh(DISPUTED.find((t) => t.to === a)!.amount)}
            </text>

            <rect x={X[2]} y={end[i].y} width={NODE} height={Math.max(end[i].h, 2)} rx={2} fill="var(--color-money)" />
            <text x={X[2] + NODE + 10} y={end[i].y + end[i].h / 2 - 3} fontSize="12" fontFamily="var(--font-mono)" fill="var(--color-fg)">
              {label(a)}
            </text>
            <text x={X[2] + NODE + 10} y={end[i].y + end[i].h / 2 + 12} fontSize="11" fill="var(--color-muted)">
              {holder(a)} · {lakh(ACCOUNT_POSITIONS[i].held)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
