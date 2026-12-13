"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { eventTime, fmtShortDate } from "@/lib/format";
import type { Entity, EntityType } from "@/lib/types";
import { useCase } from "@/components/case/CaseProvider";
import {
  Button, CATEGORY_COLOR, ConfirmDialog, Dialog, DocRef, ENTITY_COLOR, ENTITY_TYPE_LABEL, ENTITY_TYPE_PLURAL, EmptyState,
  Field, FormError, LINK_LABEL, PageHeader, Panel, Tag, cx, inputClass,
} from "@/components/ui";

const ORDER: EntityType[] = ["person", "organization", "account", "phone", "device", "vehicle", "place", "other"];
const isPersonish = (e?: Entity) => e?.type === "person" || e?.type === "organization";

export default function Entities() {
  const { m, refresh, base } = useCase();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Entity | "new" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = m.entity(params.get("id")) ?? m.entities.find((e) => e.type === "person") ?? m.entities[0];
  const select = (id: string) => router.replace(`${pathname}?id=${id}`, { scroll: false });

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = m.entities.filter((e) => !q || `${e.label} ${e.role} ${e.note} ${e.aliases.join(" ")}`.toLowerCase().includes(q));
    return ORDER.map((t) => ({ type: t, items: list.filter((e) => e.type === t) })).filter((g) => g.items.length);
  }, [m.entities, query]);

  if (m.entities.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Entities" description="People, organisations and identifiers named in the evidence." />
        <EmptyState title="No entities yet" action={<Button onClick={() => setEditing("new")}>Add an entity</Button>}>
          They appear as documents are analysed. You can also add one by hand.
        </EmptyState>
        <EntityDialog open={editing === "new"} onClose={() => setEditing(null)} />
      </div>
    );
  }

  const remove = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/cases/${m.case.id}/entities/${selected.id}`, { method: "DELETE" });
      setDeleting(false);
      router.replace(pathname, { scroll: false });
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const owner = m.owner(selected);
  const ids = selected ? m.identifiersOf(selected.id) : [];
  const links = selected ? m.linksOf(selected.id) : [];
  const events = selected ? m.eventsOf(selected.id) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Entities"
        description={`${m.entities.filter(isPersonish).length} people and organisations, ${m.entities.filter((e) => !isPersonish(e)).length} identifiers, with every documented link and event for each.`}
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Add entity
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by name, role, note" aria-label="Filter entities" className={inputClass + " h-8 pl-8"} />
          </div>
          <div className="rounded-lg border border-line bg-surface lg:sticky lg:top-20 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">
            {groups.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-dim">No matches.</p>}
            {groups.map((g) => (
              <div key={g.type} className="border-b border-line py-1.5 last:border-b-0">
                <div className="eyebrow px-4 pb-1 pt-1.5">{ENTITY_TYPE_PLURAL[g.type]}</div>
                {g.items.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => select(e.id)}
                    aria-current={e.id === selected?.id}
                    className={cx("flex w-full items-center gap-2.5 px-4 py-1.5 text-left transition-colors", e.id === selected?.id ? "bg-raised" : "hover:bg-raised/50")}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: ENTITY_COLOR[e.type] }} />
                    <span className={cx("flex-1 truncate text-[13px]", !isPersonish(e) && "font-mono text-[12.5px]")}>{e.label}</span>
                    <span className="max-w-[45%] truncate text-[12px] text-dim">{isPersonish(e) ? e.role : (m.owner(e)?.label ?? "")}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>

        {selected && (
          <div className="space-y-6 lg:col-span-8">
            <section>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[12px] text-dim">
                    <span className="size-2 rounded-full" style={{ background: ENTITY_COLOR[selected.type] }} />
                    {ENTITY_TYPE_LABEL[selected.type]}
                    {selected.origin === "manual" && <Tag>Added by hand</Tag>}
                  </div>
                  <h2 className={cx("mt-1 break-words text-[20px] font-semibold", !isPersonish(selected) && "font-mono")}>{selected.label}</h2>
                  {selected.role && <p className="text-[13.5px] text-muted">{selected.role}</p>}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" onClick={() => setEditing(selected)} aria-label="Edit entity">
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button variant="ghost" onClick={() => setDeleting(true)} aria-label="Delete entity">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
              {selected.note && <p className="mt-3 max-w-2xl text-[14px] leading-relaxed">{selected.note}</p>}
              {selected.aliases.length > 0 && <p className="mt-2 text-[12.5px] text-dim">Also written as: {selected.aliases.join(", ")}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-dim">
                {owner && (
                  <span className="mr-2">
                    Registered to{" "}
                    <button onClick={() => select(owner.id)} className="text-muted underline decoration-line-strong underline-offset-[3px] hover:text-fg">
                      {owner.label}
                    </button>
                  </span>
                )}
                {m.docsOf(selected).length > 0 && (
                  <>
                    Named in
                    {m.docsOf(selected).map((d) => (
                      <DocRef key={d.id} base={base} id={d.id} code={d.code} title={d.filename} />
                    ))}
                  </>
                )}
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
                      <span className="text-[12.5px] text-dim">{ENTITY_TYPE_LABEL[x.type]}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <Panel title="Documented links" meta={links.length} bodyClassName="p-0">
              {links.length === 0 ? (
                <p className="px-4 py-4 text-[13px] text-dim">No links recorded.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {links.map((l) => {
                    const other = l.source === selected.id ? l.target : l.source;
                    const d = m.doc(l.doc_id);
                    return (
                      <li key={l.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="text-[13.5px]">
                            <span className="text-dim">{l.source === selected.id ? "→" : "←"}</span>{" "}
                            <button onClick={() => select(other)} className={cx("hover:underline", !isPersonish(m.entity(other)) && "font-mono text-[13px]")}>
                              {m.label(other)}
                            </button>
                            <span className="ml-2 text-muted">{l.label || LINK_LABEL[l.type]}</span>
                            {l.classification !== "documented" && (
                              <span className="ml-2">
                                <Tag>{l.classification === "testimony" ? "Testimony" : "Inferred"}</Tag>
                              </span>
                            )}
                          </div>
                          {d && <DocRef base={base} id={d.id} code={d.code} title={d.filename} />}
                        </div>
                        {(l.basis || l.caveat) && <p className="mt-1 text-[12.5px] text-dim">{[l.basis, l.caveat].filter(Boolean).join(". ")}</p>}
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
                      <Link href={`${base}/timeline#${e.id}`} className="flex gap-3 px-4 py-2.5 transition-colors hover:bg-raised/50">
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
        )}
      </div>

      <EntityDialog open={editing !== null} entity={editing === "new" ? undefined : (editing ?? undefined)} onClose={() => setEditing(null)} onSaved={select} />
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} busy={busy} error={error} title={`Delete ${selected?.label}?`}>
        <p>The entity and its {links.length} link{links.length === 1 ? "" : "s"} will be removed from this case. Source documents are not changed.</p>
      </ConfirmDialog>
    </div>
  );
}

function EntityDialog({ open, entity, onClose, onSaved }: { open: boolean; entity?: Entity; onClose: () => void; onSaved?: (id: string) => void }) {
  const { m, refresh } = useCase();
  return (
    <Dialog open={open} onClose={onClose} title={entity ? "Edit entity" : "Add entity"}>
      {open && <EntityForm key={entity?.id ?? "new"} entity={entity} caseId={m.case.id} onDone={async (id) => {
        await refresh();
        onClose();
        onSaved?.(id);
      }} onCancel={onClose} />}
    </Dialog>
  );
}

function EntityForm({ entity, caseId, onDone, onCancel }: { entity?: Entity; caseId: string; onDone: (id: string) => Promise<void>; onCancel: () => void }) {
  const [v, setV] = useState({ label: entity?.label ?? "", type: entity?.type ?? "person", role: entity?.role ?? "", note: entity?.note ?? "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ entity: Entity }>(entity ? `/api/cases/${caseId}/entities/${entity.id}` : `/api/cases/${caseId}/entities`, {
        method: entity ? "PATCH" : "POST",
        body: v,
      });
      await onDone(res.entity.id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Name or identifier" htmlFor="label">
        <input id="label" required maxLength={200} value={v.label} onChange={set("label")} className={inputClass} />
      </Field>
      <Field label="Type" htmlFor="type">
        <select id="type" value={v.type} onChange={set("type")} className={inputClass}>
          {ORDER.map((t) => (
            <option key={t} value={t}>
              {ENTITY_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Role" htmlFor="role">
        <input id="role" maxLength={200} value={v.role} onChange={set("role")} className={inputClass} placeholder="e.g. Witness, Account holder" />
      </Field>
      <Field label="Note" htmlFor="note">
        <textarea id="note" rows={3} maxLength={2000} value={v.note} onChange={set("note")} className={inputClass + " h-auto py-2"} />
      </Field>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" busy={busy}>
          {entity ? "Save" : "Add entity"}
        </Button>
      </div>
    </form>
  );
}
