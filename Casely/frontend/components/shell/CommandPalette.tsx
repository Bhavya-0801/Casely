"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { DOCUMENTS, ENTITIES, EVENTS, fmtShortDate, fmtTime } from "@/lib/case";
import { ENTITY_COLOR, ENTITY_TYPE_LABEL, CATEGORY_COLOR, Dot, cx } from "@/components/ui";
import { ALL_PAGES } from "./nav";

interface Item {
  key: string;
  group: string;
  title: string;
  sub: string;
  href: string;
  color?: string;
}

const ITEMS: Item[] = [
  ...ALL_PAGES.map((p) => ({ key: "p" + p.href, group: "Pages", title: p.name, sub: p.hint, href: p.href })),
  ...ENTITIES.map((e) => ({
    key: "e" + e.id,
    group: "People & identifiers",
    title: e.label,
    sub: `${ENTITY_TYPE_LABEL[e.type]} · ${e.role}`,
    href: `/entity-explorer?id=${e.id}`,
    color: ENTITY_COLOR[e.type],
  })),
  ...DOCUMENTS.map((d) => ({ key: "d" + d.id, group: "Evidence", title: d.file, sub: `${d.kind} · ${d.ref}`, href: `/documents?doc=${d.id}` })),
  ...EVENTS.map((e) => ({
    key: "v" + e.id,
    group: "Events",
    title: e.title,
    sub: `${fmtShortDate(e.at)} ${e.dateOnly ? "" : fmtTime(e.at)}`.trim(),
    href: `/timeline#${e.id}`,
    color: CATEGORY_COLOR[e.category],
  })),
];

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <Palette onClose={onClose} />;
}

function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ITEMS.filter((i) => i.group === "Pages" || i.group === "People & identifiers").slice(0, 14);
    return ITEMS.filter((i) => `${i.title} ${i.sub}`.toLowerCase().includes(q)).slice(0, 30);
  }, [query]);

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
            placeholder="Search people, SIMs, accounts, documents, events…"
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
