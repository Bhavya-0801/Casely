"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { eventTime, fmtDate, fmtTime } from "@/lib/format";
import type { Category, CaseEvent } from "@/lib/types";
import { useCase } from "@/components/case/CaseProvider";
import WindowChart, { busiestDay } from "@/components/WindowChart";
import { CATEGORY_COLOR, CATEGORY_LABEL, ConfirmDialog, DocRef, EmptyState, EntityLink, PageHeader, Panel, Tag, cx } from "@/components/ui";

const ORDER: Category[] = ["communication", "digital", "financial", "physical", "legal", "other"];

export default function Timeline() {
  const { m, refresh, base } = useCase();
  const present = ORDER.filter((c) => m.events.some((e) => e.category === c));
  const [active, setActive] = useState<Set<Category>>(new Set(ORDER));
  const [removing, setRemoving] = useState<CaseEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "center" });
  }, []);

  const toggle = (c: Category) =>
    setActive((prev) => {
      const next = new Set(prev);
      const visible = present.filter((x) => next.has(x));
      if (next.has(c) && visible.length === 1) return new Set(ORDER);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });

  const days = useMemo(() => {
    const groups = new Map<string, CaseEvent[]>();
    for (const e of m.events.filter((e) => active.has(e.category))) {
      const day = e.at.slice(0, 10);
      groups.set(day, [...(groups.get(day) ?? []), e]);
    }
    return [...groups.entries()];
  }, [m.events, active]);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/cases/${m.case.id}/events/${removing.id}`, { method: "DELETE" });
      await refresh();
      setRemoving(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const first = m.events[0]?.at;
  const last = m.events[m.events.length - 1]?.at;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timeline"
        description={
          m.events.length
            ? `${m.events.length} dated events from ${fmtDate(first)} to ${fmtDate(last)}. Times are as written in the source documents.`
            : "Dated events extracted from the evidence."
        }
      />

      {m.events.length === 0 ? (
        <EmptyState title="No events yet">Events appear here once documents with dates and times have been analysed.</EmptyState>
      ) : (
        <>
          {busiestDay(m.events) && (
            <Panel title="Busiest day">
              <WindowChart events={m.events} base={base} />
            </Panel>
          )}

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by record type">
            {present.map((c) => {
              const on = active.has(c);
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
                  <span className="num font-mono text-[11px] text-dim">{m.events.filter((e) => e.category === c).length}</span>
                </button>
              );
            })}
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
                <ol>
                  {events.map((e) => {
                    const doc = m.doc(e.doc_id);
                    return (
                      <li
                        key={e.id}
                        id={e.id}
                        className="group grid scroll-mt-28 grid-cols-[64px_16px_1fr] gap-x-3 border-b border-line px-4 py-3.5 last:border-b-0 target:bg-raised sm:grid-cols-[96px_16px_1fr]"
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
                              {e.basis === "testimony" && <Tag>Testimony</Tag>}
                              {doc && <DocRef base={base} id={doc.id} code={doc.code} title={doc.filename} />}
                              <button
                                onClick={() => setRemoving(e)}
                                aria-label="Remove event"
                                title="Remove event"
                                className="rounded p-0.5 text-dim opacity-0 hover:text-fg focus:opacity-100 group-hover:opacity-100"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          </div>
                          {e.detail && <p className="mt-1 text-[13px] text-muted">{e.detail}</p>}
                          {e.entities.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-muted">
                              {e.entities.map((id) => {
                                const ent = m.entity(id);
                                return ent ? <EntityLink key={id} base={base} id={id} label={ent.label} mono={ent.type !== "person"} /> : null;
                              })}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} busy={busy} error={error} title="Remove this event?" confirmLabel="Remove">
        <p>
          “{removing?.title}” will be removed from the timeline. The source document is not changed, and re-analysing it would extract the event again.
        </p>
      </ConfirmDialog>
    </div>
  );
}
