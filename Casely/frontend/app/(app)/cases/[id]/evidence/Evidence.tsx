"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import useSWR from "swr";
import { Check, Copy, Download, RotateCw, Trash2 } from "lucide-react";
import { api, fetcher } from "@/lib/api";
import { fmtBytes, fmtStamp } from "@/lib/format";
import type { Doc, Entity } from "@/lib/types";
import { useCase } from "@/components/case/CaseProvider";
import Uploader from "@/components/case/Uploader";
import { Button, ConfirmDialog, ENTITY_COLOR, EmptyState, PageHeader, Spinner, StatusBadge, cx, useCopy } from "@/components/ui";

function buildMatcher(entities: Entity[]) {
  const terms = entities
    .flatMap((e) => [e.label, ...e.aliases].filter((t) => t.length >= 3).map((t) => ({ t, e })))
    .sort((a, b) => b.t.length - a.t.length);
  if (!terms.length) return null;
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
  return {
    pattern: new RegExp(`(${terms.map((x) => esc(x.t)).join("|")})`, "gi"),
    find: (s: string) => terms.find((x) => x.t.toLowerCase() === s.toLowerCase())?.e,
  };
}

function useLinkify(entities: Entity[], base: string) {
  const matcher = useMemo(() => buildMatcher(entities), [entities]);
  return (text: string, key = ""): ReactNode[] => {
    if (!matcher) return [text];
    return text.split(matcher.pattern).map((part, i) => {
      const e = i % 2 ? matcher.find(part) : undefined;
      if (!e) return part;
      return (
        <Link
          key={`${key}-${i}`}
          href={`${base}/entities?id=${e.id}`}
          className="rounded-sm underline decoration-1 underline-offset-2"
          style={{ textDecorationColor: `color-mix(in srgb, ${ENTITY_COLOR[e.type]} 70%, transparent)` }}
        >
          {part}
        </Link>
      );
    });
  };
}

function parseCsv(text: string) {
  const sep = text.split("\n")[0].includes("\t") ? "\t" : ",";
  return text.split("\n").filter(Boolean).map((line) => {
    const out: string[] = [];
    let cur = "";
    let q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === sep && !q) {
        out.push(cur);
        cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out;
  });
}

export default function Evidence() {
  const { m, refresh } = useCase();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const selectedId = m.documents.some((d) => d.id === params.get("doc")) ? params.get("doc")! : m.documents[0]?.id;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evidence"
        description="Source documents for this case. Each file is fingerprinted with SHA-256 on upload; downloads are checked against it."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <Uploader caseId={m.case.id} compact onUploaded={(docs) => refresh().then(() => docs[0] && router.replace(`${pathname}?doc=${docs[0].id}`, { scroll: false }))} />
          {m.documents.length > 0 && (
            <ul className="overflow-hidden rounded-lg border border-line bg-surface">
              {m.documents.map((d) => (
                <li key={d.id} className="border-b border-line last:border-b-0">
                  <button
                    onClick={() => router.replace(`${pathname}?doc=${d.id}`, { scroll: false })}
                    aria-current={d.id === selectedId}
                    className={cx("block w-full px-4 py-3 text-left transition-colors", d.id === selectedId ? "bg-raised" : "hover:bg-raised/50")}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13.5px] font-medium">{d.kind || d.filename}</span>
                      <span className="shrink-0 font-mono text-[11px] text-dim">{d.code}</span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11.5px] text-dim">{d.filename}</div>
                    {d.summary && <div className="mt-1 line-clamp-2 text-[12.5px] text-muted">{d.summary}</div>}
                    {d.status !== "ready" && (
                      <div className="mt-1.5">
                        <StatusBadge status={d.status} />
                      </div>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0 lg:col-span-8">
          {selectedId ? (
            <Reader key={selectedId} docId={selectedId} />
          ) : (
            <EmptyState title="No documents yet">Upload files on the left to start building the case.</EmptyState>
          )}
        </div>
      </div>
    </div>
  );
}

function Reader({ docId }: { docId: string }) {
  const { m, refresh, base } = useCase();
  const router = useRouter();
  const pathname = usePathname();
  const summary = m.doc(docId)!;
  const { data, error } = useSWR<{ document: Doc }>(`/api/cases/${m.case.id}/documents/${docId}`, fetcher, { revalidateOnFocus: false });
  const { copied, copy } = useCopy();
  const linkify = useLinkify(m.entities, base);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const doc = data?.document;

  const reprocess = async () => {
    setBusy("reprocess");
    setErr(null);
    try {
      await api(`/api/cases/${m.case.id}/documents/${docId}/reprocess`, { method: "POST" });
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("delete");
    setErr(null);
    try {
      await api(`/api/cases/${m.case.id}/documents/${docId}`, { method: "DELETE" });
      setConfirm(false);
      await refresh();
      router.replace(pathname, { scroll: false });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const isTable = /\.(csv|tsv)$/i.test(summary.filename);
  const counts = summary.counts;

  return (
    <article className="rounded-lg border border-line bg-surface">
      <header className="space-y-3 border-b border-line px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-all font-mono text-[14px]">{summary.filename}</h2>
            <p className="mt-0.5 text-[12.5px] text-dim">
              {[summary.code, summary.kind, summary.ref, fmtBytes(summary.size), `added ${fmtStamp(summary.created_at)}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/cases/${m.case.id}/documents/${docId}/download`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-raised px-3 text-[13px] font-medium hover:border-line-strong hover:bg-hover"
            >
              <Download className="size-3.5" /> Original
            </a>
            {m.ai_enabled && summary.status !== "queued" && summary.status !== "processing" && (
              <Button onClick={reprocess} busy={busy === "reprocess"} title="Run extraction again">
                {busy !== "reprocess" && <RotateCw className="size-3.5" />} Re-analyse
              </Button>
            )}
            <Button variant="ghost" onClick={() => setConfirm(true)} aria-label="Delete document" disabled={summary.status === "processing"}>
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-dim">
          <StatusBadge status={summary.status} />
          {summary.status === "ready" && (
            <span>
              Extracted {counts.entities ?? 0} entities, {counts.events ?? 0} events, {counts.links ?? 0} links
              {counts.dropped ? ` · ${counts.dropped} unverifiable item${counts.dropped > 1 ? "s" : ""} discarded` : ""}
            </span>
          )}
          {summary.error && <span className="text-money">{summary.error}</span>}
        </div>
        <button onClick={() => copy(summary.sha256)} className="group flex max-w-full items-center gap-2 text-left font-mono text-[11px] text-dim hover:text-muted" title="Copy SHA-256">
          <span className="shrink-0">SHA-256</span>
          <span className="truncate">{summary.sha256}</span>
          {copied ? <Check className="size-3 shrink-0 text-accent" /> : <Copy className="size-3 shrink-0 opacity-0 group-hover:opacity-100" />}
        </button>
        {err && <p className="text-[12.5px] text-loss">{err}</p>}
      </header>

      <div className="px-5 py-5">
        {error ? (
          <p className="text-[13px] text-loss">{error.message}</p>
        ) : !doc ? (
          <div className="flex items-center gap-2 text-[13px] text-dim">
            <Spinner /> Loading document…
          </div>
        ) : !doc.text ? (
          <p className="text-[13px] text-dim">No readable text in this file.</p>
        ) : isTable ? (
          <div className="overflow-x-auto">
            <table className="table min-w-[600px] font-mono text-[12px]">
              {(() => {
                const [head, ...rows] = parseCsv(doc.text);
                return (
                  <>
                    <thead>
                      <tr>
                        {head.map((h, i) => (
                          <th key={i} className="font-mono">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i}>
                          {r.map((c, j) => (
                            <td key={j} className={cx(/^-?[\d.,]+$/.test(c) && "num text-right")}>
                              {linkify(c, `${i}-${j}`)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </>
                );
              })()}
            </table>
          </div>
        ) : (
          <div className="whitespace-pre-wrap break-words font-mono text-[12.5px] leading-[1.75] text-fg/90">
            {doc.text.split("\n").map((line, i) => (
              <div key={i}>{line ? linkify(line, String(i)) : " "}</div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={remove}
        busy={busy === "delete"}
        error={err}
        title="Delete this document?"
        confirmLabel="Delete document"
      >
        <p>
          <span className="font-mono text-fg">{summary.filename}</span> and everything extracted only from it (events, links and entities named nowhere else) will
          be removed. The deletion is recorded in the activity log with the file&apos;s SHA-256.
        </p>
      </ConfirmDialog>
    </article>
  );
}
