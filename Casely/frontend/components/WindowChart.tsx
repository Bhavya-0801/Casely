import Link from "next/link";
import { EVENTS, CATEGORY_LABEL, fmtTime, type EventCategory } from "@/lib/case";
import { CATEGORY_COLOR } from "@/components/ui";

// The evening of 14 October on one time axis, one lane per kind of record.
// Lets an investigator see at a glance which records sit close together in time.

const START = 18 * 60 + 30;
const END = 21 * 60 + 30;
const LANES: EventCategory[] = ["comms", "physical", "digital", "money"];

const SHORT: Record<string, string> = {
  E02: "Call 101 → 202",
  E03: "Visitor on premises",
  E04: "Call 202 → 303",
  E05: "Conversation at gate",
  E06: "Call 101 → 202",
  E07: "DEV-77 attached",
  E08: "Login (complainant's credential)",
  E09: "Credential reset",
  E10: "Three debits, ₹18.5L",
  E11: "Session locked",
  E12: "Call 303 → 404",
  E13: "Sedan at ATM",
};

const minutes = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
const pct = (m: number) => ((m - START) / (END - START)) * 100;

const TICKS = Array.from({ length: 7 }, (_, i) => START + i * 30);
const MARKERS = [
  { at: minutes("2026-10-14T19:41"), label: "19:41 login" },
  { at: minutes("2026-10-14T20:05"), label: "20:05 first debit" },
];

export default function WindowChart() {
  const events = EVENTS.filter((e) => e.at.startsWith("2026-10-14") && SHORT[e.id]);

  return (
    <div>
      <div className="overflow-x-auto">
        <div className="relative min-w-[640px]">
          {/* gridlines */}
          <div className="pointer-events-none absolute inset-y-0 left-32 right-0">
            {TICKS.map((t) => (
              <div key={t} className="absolute inset-y-0 border-l border-line/70" style={{ left: `${pct(t)}%` }} />
            ))}
            {MARKERS.map((m) => (
              <div key={m.label} className="absolute inset-y-0 border-l border-dashed border-line-strong" style={{ left: `${pct(m.at)}%` }}>
                <span className="absolute -top-0.5 left-1.5 whitespace-nowrap font-mono text-[10.5px] text-muted">{m.label}</span>
              </div>
            ))}
          </div>

          <div className="pt-6">
            {LANES.map((lane) => (
              <div key={lane} className="flex h-11 items-center border-b border-line/70 last:border-b-0">
                <div className="flex w-32 shrink-0 items-center gap-2 pr-3 text-[12px] text-muted">
                  <span className="size-2 rounded-full" style={{ background: CATEGORY_COLOR[lane] }} />
                  {CATEGORY_LABEL[lane]}
                </div>
                <div className="relative h-full flex-1">
                  {events
                    .filter((e) => e.category === lane)
                    .map((e) => {
                      const s = minutes(e.at);
                      const w = e.end ? Math.max(pct(minutes(e.end)) - pct(s), 0.8) : 0;
                      const color = CATEGORY_COLOR[e.category];
                      return (
                        <Link
                          key={e.id}
                          href={`/timeline#${e.id}`}
                          className="group absolute top-1/2 -translate-y-1/2"
                          style={{ left: `${pct(s)}%`, width: e.end ? `${w}%` : undefined }}
                          aria-label={`${fmtTime(e.at)} ${e.title}`}
                        >
                          {e.end ? (
                            <span className="block h-2.5 rounded-sm opacity-80 transition-opacity group-hover:opacity-100" style={{ background: color }} />
                          ) : (
                            <span className="-ml-[5px] block size-2.5 rounded-full ring-2 ring-surface transition-transform group-hover:scale-125" style={{ background: color }} />
                          )}
                          <span className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 hidden whitespace-nowrap rounded border border-line-strong bg-raised px-2 py-1 text-[12px] text-fg shadow-lg group-hover:block group-focus-visible:block">
                            <span className="mr-1.5 font-mono text-muted">
                              {fmtTime(e.at)}
                              {e.end && `–${fmtTime(e.end)}`}
                            </span>
                            {SHORT[e.id]}
                          </span>
                        </Link>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>

          <div className="relative ml-32 h-5">
            {TICKS.map((t) => (
              <span key={t} className="absolute -translate-x-1/2 pt-1 font-mono text-[10.5px] text-dim first:translate-x-0 last:-translate-x-full" style={{ left: `${pct(t)}%` }}>
                {String(Math.floor(t / 60)).padStart(2, "0")}:{String(t % 60).padStart(2, "0")}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
