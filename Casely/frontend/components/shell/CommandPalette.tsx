"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { CornerDownLeft, Search } from "lucide-react";
import { fetcher } from "@/lib/api";
import { eventTime, fmtShortDate } from "@/lib/format";
import type { CaseData, CaseSummary } from "@/lib/types";
import { CATEGORY_COLOR, Dot, ENTITY_COLOR, ENTITY_TYPE_LABEL, cx } from "@/components/ui";
import { CASE_PAGES } from "./nav";

interface Item {
  key: string;
  group: string;
  title: string;
  sub: string;
  href: string;
  color?: string;
}

export default function CommandPalette(props: { open: boolean; onClose: () => void; caseId: string | null; caseData?: CaseData }) {
  if (!props.open) return null;
  return <Palette {...props} />;
}

function Palette({ onClose, caseId, caseData }: { onClose: () => void; caseId: string | null; caseData?: CaseData }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const { data: list } = useSWR<{ cases: CaseSummary[] }>("/api/cases", fetcher);

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    if (caseId && caseData) {
      const base = `/cases/${caseId}`;
      out.push(...CASE_PAGES.map((p) => ({ key: "p" + p.name, group: "Pages", title: p.name, sub: p.hint, href: base + p.path })));
      out.push(
        ...caseData.entities.map((e) => ({
          key: "e" + e.id,
          group: "People & identifiers",
          title: e.label,
          sub: `${ENTITY_TYPE_LABEL[e.type]}${e.role ? " · " + e.role : ""}`,
          href: `${base}/entities?id=${e.id}`,
          color: ENTITY_COLOR[e.type],
        })),
      );
      out.push(
        ...caseData.documents.map((d) => ({
          key: "d" + d.id,
          group: "Evidence",
          title: d.filename,
          sub: `${d.code}${d.kind ? " · " + d.kind : ""}${d.ref ? " · " + d.ref : ""}`,
          href: `${base}/evidence?doc=${d.id}`,
        })),
      );
      out.push(
        ...caseData.events.map((e) => ({
          key: "v" + e.id,
          group: "Events",
          title: e.title,
          sub: `${fmtShortDate(e.at)} ${eventTime(e)}`,
          href: `${base}/timeline#${e.id}`,
          color: CATEGORY_COLOR[e.category],
        })),
      );
    }
    out.push(
      ...(list?.cases ?? []).map((c) => ({ key: "c" + c.id, group: "Cases", title: c.title, sub: `${c.ref}${c.location ? " · " + c.location : ""}`, href: `/cases/${c.id}` })),
    );
    out.push({ key: "acc", group: "Account", title: "Account settings", sub: "Profile, password, sessions", href: "/account" });
    return out;
  }, [caseId, caseData, list]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.filter((i) => i.group === "Pages" || i.group === "Cases").slice(0, 16);
    return items.filter((i) => `${i.title} ${i.sub}`.toLowerCase().includes(q)).slice(0, 40);
  }, [items, query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const go = (item?: Item) => {
    if (!item) return;
    onClose();
    router.push(item.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[index]);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
      <button aria-label="Close search" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-lg border border-line-strong bg-surface shadow-2xl shadow-black/50">
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search className="size-4 text-dim" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={caseId ? "Search people, identifiers, documents, events…" : "Search cases…"}
            className="h-12 flex-1 bg-transparent text-[14px] text-fg placeholder:text-dim focus:outline-none"
            aria-label="Search"
          />
          <kbd className="rounded border border-line px-1.5 font-mono text-[10.5px] text-dim">esc</kbd>
        </div>
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-1.5">
          {results.length === 0 && <div className="px-3 py-8 text-center text-[13px] text-dim">Nothing matches “{query}”.</div>}
          {results.map((item, i) => {
            const header = i === 0 || results[i - 1].group !== item.group ? item.group : null;
            return (
              <div key={item.key}>
                {header && <div className="eyebrow px-2.5 pb-1 pt-2.5">{header}</div>}
                <button
                  data-index={i}
                  onMouseMove={() => setIndex(i)}
                  onClick={() => go(item)}
                  className={cx("flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left", i === index && "bg-raised")}
                >
                  {item.color ? <Dot color={item.color} /> : <span className="size-2" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-fg">{item.title}</span>
                    <span className="block truncate text-[12px] text-dim">{item.sub}</span>
                  </span>
                  {i === index && <CornerDownLeft className="size-3.5 text-dim" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
