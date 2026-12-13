"use client";

import { useMemo, useState } from "react";
import { CATEGORY_LABEL, EVENTS, eventTime, fmtDate, fmtTime, type EventCategory } from "@/lib/case";
import { CATEGORY_COLOR, DocRef, EntityLink, Tag, cx } from "@/components/ui";

const CATEGORIES = Object.keys(CATEGORY_LABEL) as EventCategory[];

export default function TimelineList() {
  const [active, setActive] = useState<Set<EventCategory>>(new Set(CATEGORIES));

  const toggle = (c: EventCategory) =>
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(c) && next.size === 1) return new Set(CATEGORIES);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });

  const days = useMemo(() => {
    const groups = new Map<string, typeof EVENTS>();
    for (const e of EVENTS.filter((e) => active.has(e.category))) {
      const day = e.at.slice(0, 10);
      groups.set(day, [...(groups.get(day) ?? []), e]);
    }
    return [...groups.entries()];
  }, [active]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by record type">
        {CATEGORIES.map((c) => {
          const on = active.has(c);
          const count = EVENTS.filter((e) => e.category === c).length;
          return (
            <button
              key={c}
              onClick={() => toggle(c)}
              aria-pressed={on}
              className={cx(
                "inline-flex h-7 items-center gap-2 rounded-md border px-2.5 text-[12.5px] transition-colors",
                on ? "border-line-strong bg-raised text-fg" : "border-line text-dim hover:text-muted",
              )}
            >
              <span className="size-2 rounded-full" style={{ background: on ? CATEGORY_COLOR[c] : "var(--color-line-strong)" }} />
              {CATEGORY_LABEL[c]}
              <span className="num font-mono text-[11px] text-dim">{count}</span>
            </button>
          );
        })}
        {active.size < CATEGORIES.length && (
          <button onClick={() => setActive(new Set(CATEGORIES))} className="h-7 px-2 text-[12.5px] text-muted hover:text-fg">
            Show all
          </button>
        )}
      </div>

      <div className="space-y-6">
        {days.map(([day, events]) => (
          <section key={day} className="rounded-lg border border-line bg-surface">
            <h2 className="sticky top-14 z-10 rounded-t-lg border-b border-line bg-surface/95 px-4 py-2.5 text-[13px] font-medium backdrop-blur">
              {fmtDate(day)}
              <span className="ml-2 font-normal text-dim">
                {events.length} event{events.length > 1 ? "s" : ""}
              </span>
            </h2>
            <ol className="relative">
              {events.map((e) => (
                <li
                  key={e.id}
                  id={e.id}
                  className="grid scroll-mt-28 grid-cols-[64px_16px_1fr] gap-x-3 border-b border-line px-4 py-3.5 last:border-b-0 target:bg-raised sm:grid-cols-[96px_16px_1fr]"
                >
                  <div className="num pt-px font-mono text-[12.5px] text-muted">
                    {eventTime(e)}
                    {e.end && <span className="block text-dim sm:inline">–{fmtTime(e.end)}</span>}
                  </div>
                  <div className="flex justify-center pt-1.5">
                    <span className="size-2 rounded-full" style={{ background: CATEGORY_COLOR[e.category] }} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
                      <p className="text-[13.5px] font-medium">{e.title}</p>
                      <div className="flex items-center gap-1.5">
                        {e.basis === "Testimony" && <Tag>Testimony</Tag>}
                        <DocRef id={e.doc} />
                      </div>
                    </div>
                    {e.detail && <p className="mt-1 text-[13px] text-muted">{e.detail}</p>}
                    {e.entities.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-muted">
                        {e.entities.map((id) => (
                          <EntityLink key={id} id={id} />
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
