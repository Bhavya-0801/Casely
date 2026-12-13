"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Download } from "lucide-react";
import { DOCUMENTS, ENTITIES, fmtDate, type DocId } from "@/lib/case";
import { Button, ENTITY_COLOR, cx } from "@/components/ui";
import { logActivity } from "@/lib/activity";

const TERMS = [...ENTITIES.map((e) => ({ text: e.label, id: e.id })), { text: "Jishu", id: "jishu" }].sort((a, b) => b.text.length - a.text.length);
const PATTERN = new RegExp(`(${TERMS.map((t) => t.text.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")).join("|")})`, "g");
const lookup = (s: string) => ENTITIES.find((e) => e.id === TERMS.find((t) => t.text === s)?.id);

function linkify(text: string, key: string): ReactNode[] {
  return text.split(PATTERN).map((part, i) => {
    const e = i % 2 ? lookup(part) : undefined;
    if (!e) return part;
    return (
      <Link
        key={`${key}-${i}`}
        href={`/entity-explorer?id=${e.id}`}
        className="rounded-sm px-0.5 underline decoration-1 underline-offset-2"
        style={{ textDecorationColor: `color-mix(in srgb, ${ENTITY_COLOR[e.type]} 70%, transparent)` }}
      >
        {part}
      </Link>
    );
  });
}

function CsvTable({ text }: { text: string }) {
  const [head, ...rows] = text.split("\n").map((l) => l.split(","));
  return (
    <div className="overflow-x-auto">
      <table className="table min-w-[640px] font-mono text-[12px]">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className="font-mono">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={cx(/^\d+$/.test(c) && "num text-right")}>
                  {linkify(c, `${i}-${j}`)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DocumentReader() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = (DOCUMENTS.some((d) => d.id === params.get("doc")) ? params.get("doc") : "D1") as DocId;
  const doc = DOCUMENTS.find((d) => d.id === id)!;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    logActivity("Opened evidence", doc.file);
  }, [doc.file]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(doc.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard blocked; nothing to do
    }
  };

  const download = () => {
    const blob = new Blob([doc.text + "\n"], { type: doc.file.endsWith(".csv") ? "text/csv" : "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: doc.file });
    a.click();
    URL.revokeObjectURL(url);
    logActivity("Downloaded evidence", doc.file);
  };

  const isCsv = doc.file.endsWith(".csv");

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <nav aria-label="Documents" className="lg:col-span-4">
        <ul className="overflow-hidden rounded-lg border border-line bg-surface lg:sticky lg:top-20">
          {DOCUMENTS.map((d) => (
            <li key={d.id} className="border-b border-line last:border-b-0">
              <button
                onClick={() => router.replace(`${pathname}?doc=${d.id}`, { scroll: false })}
                aria-current={d.id === id}
                className={cx("block w-full px-4 py-3 text-left transition-colors", d.id === id ? "bg-raised" : "hover:bg-raised/50")}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[13.5px] font-medium">{d.kind}</span>
                  <span className="font-mono text-[11px] text-dim">{d.id}</span>
                </div>
                <div className="mt-0.5 line-clamp-2 text-[12.5px] text-muted">{d.summary}</div>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <article className="min-w-0 rounded-lg border border-line bg-surface lg:col-span-8">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="break-all font-mono text-[14px]">{doc.file}</h2>
            <p className="mt-0.5 text-[12.5px] text-dim">
              {doc.kind} · {doc.ref} · received {fmtDate(doc.received)}
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={copy} aria-label="Copy text">
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button onClick={download} aria-label="Download file">
              <Download className="size-3.5" />
              Download
            </Button>
          </div>
        </header>
        <div className="px-5 py-5">
          {isCsv ? (
            <CsvTable text={doc.text} />
          ) : (
            <pre className="whitespace-pre-wrap break-words font-mono text-[12.5px] leading-[1.75] text-fg/90">
              {doc.text.split("\n").map((line, i) => (
                <span key={i} className={cx("block", /^(DISCLAIMER|\d+\.\s|[A-Z][A-Z &/]{8,}$)/.test(line) && "text-fg")}>
                  {line ? linkify(line, String(i)) : " "}
                </span>
              ))}
            </pre>
          )}
        </div>
      </article>
    </div>
  );
}
