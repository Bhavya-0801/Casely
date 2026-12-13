"use client";

import Link from "next/link";
import { fmtDate, fmtTime } from "@/lib/format";
import type { CaseEvent, Category } from "@/lib/types";
import { CATEGORY_COLOR, CATEGORY_LABEL } from "@/components/ui";

// The busiest day of the case on one time axis, one lane per kind of record,
// so it's easy to see which records sit close together in time.

const ORDER: Category[] = ["communication", "physical", "digital", "financial", "legal", "other"];
const minutes = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function busiestDay(events: CaseEvent[]) {
  const counts = new Map<string, number>();
  for (const e of events) if (!e.date_only) counts.set(e.at.slice(0, 10), (counts.get(e.at.slice(0, 10)) ?? 0) + 1);
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 2 ? best[0] : null;
}

export default function WindowChart({ events, base }: { events: CaseEvent[]; base: string }) {
  const day = busiestDay(events);
  if (!day) return null;
  const list = events.filter((e) => !e.date_only && e.at.startsWith(day));
  const starts = list.map((e) => minutes(e.at));
  const ends = list.map((e) => (e.end && e.end.startsWith(day) ? minutes(e.end) : minutes(e.at)));
  let start = Math.floor((Math.min(...starts) - 15) / 30) * 30;
  let end = Math.ceil((Math.max(...ends) + 15) / 30) * 30;
  if (end - start < 120) {
    const pad = (120 - (end - start)) / 2;
    start = Math.floor((start - pad) / 30) * 30;
    end = start + 120;
  }
  start = Math.max(0, start);
  end = Math.min(24 * 60, end);
  const span = end - start;
  const step = span <= 240 ? 30 : span <= 600 ? 60 : 120;
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => start + i * step);
  const pct = (m: number) => ((m - start) / span) * 100;
  const lanes = ORDER.filter((c) => list.some((e) => e.category === c));

  return (
    <div>
      <div className="mb-2 text-[12px] text-dim">{fmtDate(day)}</div>
      <div className="overflow-x-auto">
        <div className="relative min-w-[640px]">
          <div className="pointer-events-none absolute inset-y-0 left-36 right-0">
            {ticks.map((t) => (
              <div key={t} className="absolute inset-y-0 border-l border-line/70" style={{ left: `${pct(t)}%` }} />
            ))}
          </div>
          <div>
            {lanes.map((lane) => (
              <div key={lane} className="flex h-11 items-center border-b border-line/70 last:border-b-0">
                <div className="flex w-36 shrink-0 items-center gap-2 pr-3 text-[12px] text-muted">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: CATEGORY_COLOR[lane] }} />
                  {CATEGORY_LABEL[lane]}
                </div>
                <div className="relative h-full flex-1">
                  {list
                    .filter((e) => e.category === lane)
                    .map((e) => {
                      const s = minutes(e.at);
                      const endM = e.end && e.end.startsWith(day) ? minutes(e.end) : null;
                      const w = endM != null ? Math.max(pct(endM) - pct(s), 0.8) : 0;
                      const color = CATEGORY_COLOR[e.category];
                      return (
                        <Link
                          key={e.id}
                          href={`${base}/timeline#${e.id}`}
                          className="group absolute top-1/2 -translate-y-1/2"
                          style={{ left: `${pct(s)}%`, width: endM != null ? `${w}%` : undefined }}
                          aria-label={`${fmtTime(e.at)} ${e.title}`}
                        >
                          {endM != null ? (
                            <span className="block h-2.5 rounded-sm opacity-80 transition-opacity group-hover:opacity-100" style={{ background: color }} />
                          ) : (
                            <span className="-ml-[5px] block size-2.5 rounded-full ring-2 ring-surface transition-transform group-hover:scale-125" style={{ background: color }} />
                          )}
                          <span className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 hidden max-w-[320px] truncate whitespace-nowrap rounded border border-line-strong bg-raised px-2 py-1 text-[12px] text-fg shadow-lg group-hover:block group-focus-visible:block">
                            <span className="mr-1.5 font-mono text-muted">
                              {fmtTime(e.at)}
                              {e.end && `–${fmtTime(e.end)}`}
                            </span>
                            {e.title}
                          </span>
                        </Link>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
          <div className="relative ml-36 h-5">
            {ticks.map((t, i) => (
              <span
                key={t}
                className="absolute pt-1 font-mono text-[10.5px] text-dim"
                style={{ left: `${pct(t)}%`, transform: i === 0 ? undefined : i === ticks.length - 1 ? "translateX(-100%)" : "translateX(-50%)" }}
              >
                {hhmm(t)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
