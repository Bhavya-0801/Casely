"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ENTITIES, entityById, eventsOf, eventTime, fmtShortDate, identifiersOf, linksOf, type EntityType } from "@/lib/case";
import { CATEGORY_COLOR, DocRef, ENTITY_COLOR, ENTITY_TYPE_LABEL, EntityLink, Panel, cx } from "@/components/ui";
import { logActivity } from "@/lib/activity";

const ORDER: EntityType[] = ["person", "account", "sim", "device", "vehicle", "place"];
const GROUP_LABEL: Record<EntityType, string> = { person: "People", account: "Accounts", sim: "SIMs", device: "Devices", vehicle: "Vehicles", place: "Workstations" };

export default function EntityBrowser() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const selectedId = params.get("id") && entityById(params.get("id")!) ? params.get("id")! : "jishu";
  const selected = entityById(selectedId)!;

  useEffect(() => {
    if (params.get("id")) logActivity("Viewed entity", selected.label);
  }, [params, selected.label]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ENTITIES.filter((e) => !q || `${e.label} ${e.role} ${e.note}`.toLowerCase().includes(q));
    return ORDER.map((t) => ({ type: t, items: list.filter((e) => e.type === t) })).filter((g) => g.items.length);
  }, [query]);

  const select = (id: string) => router.replace(`${pathname}?id=${id}`, { scroll: false });

  const owner = selected.owner ? entityById(selected.owner) : undefined;
  const ids = identifiersOf(selected.id);
  const links = linksOf(selected.id);
  const events = eventsOf(selected.id);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, role, note"
            aria-label="Filter entities"
            className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-3 text-[13px] placeholder:text-dim focus:border-line-strong focus:outline-none"
          />
        </div>
        <div className="rounded-lg border border-line bg-surface lg:sticky lg:top-20 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">
          {groups.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-dim">No matches.</p>}
          {groups.map((g) => (
            <div key={g.type} className="border-b border-line py-1.5 last:border-b-0">
              <div className="eyebrow px-4 pb-1 pt-1.5">{GROUP_LABEL[g.type]}</div>
              {g.items.map((e) => (
                <button
                  key={e.id}
                  onClick={() => select(e.id)}
                  aria-current={e.id === selected.id}
                  className={cx("flex w-full items-center gap-2.5 px-4 py-1.5 text-left transition-colors", e.id === selected.id ? "bg-raised" : "hover:bg-raised/50")}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: ENTITY_COLOR[e.type] }} />
                  <span className={cx("flex-1 truncate text-[13px]", e.type !== "person" && "font-mono text-[12.5px]")}>{e.label}</span>
                  <span className="truncate text-[12px] text-dim">{e.type === "person" ? e.role : entityById(e.owner ?? "")?.label ?? ""}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-6 lg:col-span-8">
        <section>
          <div className="flex items-center gap-2 text-[12px] text-dim">
            <span className="size-2 rounded-full" style={{ background: ENTITY_COLOR[selected.type] }} />
            {ENTITY_TYPE_LABEL[selected.type]}
          </div>
          <h2 className={cx("mt-1 text-[20px] font-semibold", selected.type !== "person" && "font-mono")}>{selected.label}</h2>
          <p className="text-[13.5px] text-muted">{selected.role}</p>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed">{selected.note}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-dim">
            {owner && (
              <span className="mr-2">
                Registered to <EntityLink id={owner.id} className="text-muted" />
              </span>
            )}
            Named in {selected.docs.map((d) => <DocRef key={d} id={d} />)}
          </div>
        </section>

        {ids.length > 0 && (
          <Panel title="Registered identifiers" bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {ids.map((x) => (
                <li key={x.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="size-2 rounded-full" style={{ background: ENTITY_COLOR[x.type] }} />
                  <button onClick={() => select(x.id)} className="font-mono text-[13px] hover:underline">
                    {x.label}
                  </button>
                  <span className="text-[12.5px] text-dim">{x.role}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        <Panel title="Documented links" meta={links.length} bodyClassName="p-0">
          {links.length === 0 ? (
            <p className="px-4 py-4 text-[13px] text-dim">No direct links in the graph.</p>
          ) : (
            <ul className="divide-y divide-line">
              {links.map((l) => {
                const other = l.source === selected.id ? l.target : l.source;
                const outgoing = l.source === selected.id;
                return (
                  <li key={l.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-[13.5px]">
                        <span className="text-dim">{outgoing ? "→" : "←"}</span>{" "}
                        <button onClick={() => select(other)} className={cx("hover:underline", entityById(other)!.type !== "person" && "font-mono text-[13px]")}>
                          {entityById(other)!.label}
                        </button>
                        <span className="ml-2 text-muted">{l.label}</span>
                      </div>
                      <DocRef id={l.doc} />
                    </div>
                    <p className="mt-1 text-[12.5px] text-dim">
                      {l.basis}. {l.caveat}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Events" meta={events.length} bodyClassName="p-0">
          {events.length === 0 ? (
            <p className="px-4 py-4 text-[13px] text-dim">Not named in any dated event.</p>
          ) : (
            <ul className="divide-y divide-line">
              {events.map((e) => (
                <li key={e.id}>
                  <Link href={`/timeline#${e.id}`} className="flex gap-3 px-4 py-2.5 transition-colors hover:bg-raised/50">
                    <span className="num w-[86px] shrink-0 font-mono text-[11.5px] text-dim">
                      {fmtShortDate(e.at)} {eventTime(e)}
                    </span>
                    <span className="mt-[6px] size-1.5 shrink-0 rounded-full" style={{ background: CATEGORY_COLOR[e.category] }} />
                    <span className="text-[13px]">{e.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
