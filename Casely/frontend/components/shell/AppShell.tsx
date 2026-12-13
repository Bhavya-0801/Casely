"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, Search, X } from "lucide-react";
import { CASE, CASE_ID } from "@/lib/case";
import { Mark, cx } from "@/components/ui";
import { NAV, isActive, pageFor } from "./nav";
import CommandPalette from "./CommandPalette";

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV.map((group) => (
        <div key={group.label}>
          <div className="eyebrow px-2 pb-1.5">{group.label}</div>
          <ul className="space-y-px">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors",
                      active ? "bg-raised text-fg" : "text-muted hover:bg-raised/60 hover:text-fg",
                    )}
                  >
                    <Icon className={cx("size-4 shrink-0", active ? "text-accent" : "text-dim")} strokeWidth={1.75} />
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      <div className="flex h-14 items-center gap-2.5 border-b border-line px-5">
        <Mark className="size-6 text-fg" />
        <span className="text-[15px] font-semibold tracking-[-0.01em]">Casely</span>
      </div>

      <Link
        href={`/investigations/${CASE_ID}`}
        onClick={onNavigate}
        className="mx-3 mt-4 block rounded-md border border-line px-3 py-2.5 transition-colors hover:border-line-strong"
      >
        <div className="flex items-center justify-between">
          <span className="eyebrow">Open case</span>
          <span className="font-mono text-[11px] text-dim">{CASE.ref}</span>
        </div>
        <div className="mt-1 text-[13px] font-medium text-fg">{CASE.title}</div>
        <div className="text-[12px] text-muted">{CASE.location}</div>
      </Link>

      <NavList onNavigate={onNavigate} />

      <div className="border-t border-line px-5 py-3 text-[11.5px] leading-relaxed text-dim">
        Demonstration dataset.
        <br />
        All people and records are fictional.
      </div>
    </>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const current = pageFor(pathname);

  // Close the drawer on navigation and with Escape.
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
      } else if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded focus:bg-raised focus:px-3 focus:py-2">
        Skip to content
      </a>

      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-canvas lg:flex">
        <SidebarBody />
      </aside>

      {drawer && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button aria-label="Close navigation" className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-line bg-canvas">
            <button
              aria-label="Close navigation"
              onClick={() => setDrawer(false)}
              className="absolute right-3 top-3.5 rounded-md p-1.5 text-muted hover:bg-raised hover:text-fg"
            >
              <X className="size-4" />
            </button>
            <SidebarBody onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur sm:px-6">
          <button
            aria-label="Open navigation"
            onClick={() => setDrawer(true)}
            className="-ml-1.5 rounded-md p-1.5 text-muted hover:bg-raised hover:text-fg lg:hidden"
          >
            <Menu className="size-5" />
          </button>

          <div className="flex min-w-0 items-center gap-2 text-[13px]">
            <span className="hidden font-mono text-dim sm:inline">{CASE.ref}</span>
            <span className="hidden text-line-strong sm:inline">/</span>
            <span className="truncate text-fg">{current?.name ?? "Casely"}</span>
          </div>

          <button
            onClick={() => setPalette(true)}
            className="ml-auto flex h-8 items-center gap-2 rounded-md border border-line bg-surface pl-2.5 pr-1.5 text-[13px] text-dim transition-colors hover:border-line-strong hover:text-muted sm:w-64"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">Search people, records, pages</span>
            <kbd className="ml-auto hidden rounded border border-line px-1.5 font-mono text-[10.5px] sm:inline">⌘K</kbd>
          </button>
        </header>

        <main id="main" className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}
