"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import useSWR from "swr";
import { Briefcase, ChevronLeft, LogOut, Menu, Search, UserRound, X } from "lucide-react";
import { api, fetcher, onWaking } from "@/lib/api";
import type { CaseData, User } from "@/lib/types";
import { Mark, cx } from "@/components/ui";
import { CASE_NAV, caseIdFrom, casePageFor } from "./nav";
import CommandPalette from "./CommandPalette";

function NavItem({ href, active, icon: Icon, children, onNavigate }: { href: string; active: boolean; icon: React.ElementType; children: ReactNode; onNavigate?: () => void }) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors",
        active ? "bg-raised text-fg" : "text-muted hover:bg-raised/60 hover:text-fg",
      )}
    >
      <Icon className={cx("size-4 shrink-0", active ? "text-accent" : "text-dim")} strokeWidth={1.75} />
      <span className="truncate">{children}</span>
    </Link>
  );
}

function SidebarBody({ user, onNavigate }: { user?: User; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const caseId = caseIdFrom(pathname);
  const { data } = useSWR<CaseData>(caseId ? `/api/cases/${caseId}` : null, fetcher);
  const base = caseId ? `/cases/${caseId}` : "";
  const current = caseId ? casePageFor(pathname, base) : undefined;

  const signOut = async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  return (
    <>
      <Link href="/cases" onClick={onNavigate} className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-5">
        <Mark className="size-6 text-fg" />
        <span className="text-[15px] font-semibold tracking-[-0.01em]">Casely</span>
      </Link>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main">
        {caseId ? (
          <>
            <div>
              <Link href="/cases" onClick={onNavigate} className="mb-2 flex items-center gap-1 px-2 text-[12px] text-dim hover:text-fg">
                <ChevronLeft className="size-3.5" /> All cases
              </Link>
              <div className="rounded-md border border-line px-3 py-2.5">
                <div className="font-mono text-[11px] text-dim">{data?.case.ref ?? " "}</div>
                <div className="mt-0.5 line-clamp-2 text-[13px] font-medium text-fg">{data?.case.title ?? "Loading…"}</div>
              </div>
            </div>
            {CASE_NAV.map((group) => (
              <div key={group.label}>
                <div className="eyebrow px-2 pb-1.5">{group.label}</div>
                <ul className="space-y-px">
                  {group.items.map((item) => (
                    <li key={item.name}>
                      <NavItem href={base + item.path} active={current?.name === item.name} icon={item.icon} onNavigate={onNavigate}>
                        {item.name}
                      </NavItem>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </>
        ) : (
          <ul className="space-y-px">
            <li>
              <NavItem href="/cases" active={pathname === "/cases"} icon={Briefcase} onNavigate={onNavigate}>
                Cases
              </NavItem>
            </li>
            <li>
              <NavItem href="/account" active={pathname.startsWith("/account")} icon={UserRound} onNavigate={onNavigate}>
                Account
              </NavItem>
            </li>
          </ul>
        )}
      </nav>

      <div className="flex items-center gap-2 border-t border-line px-3 py-3">
        <Link href="/account" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-raised/60">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-raised text-[11px] font-medium text-muted">
            {(user?.name ?? "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] text-fg">{user?.name ?? " "}</span>
            <span className="block truncate text-[11.5px] text-dim">{user?.email ?? " "}</span>
          </span>
        </Link>
        <button onClick={signOut} aria-label="Sign out" title="Sign out" className="rounded-md p-2 text-dim hover:bg-raised hover:text-fg">
          <LogOut className="size-4" />
        </button>
      </div>
    </>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [waking, setWaking] = useState(false);
  const { data: me } = useSWR<{ user: User }>("/api/auth/me", fetcher);

  const caseId = caseIdFrom(pathname);
  const { data: caseData } = useSWR<CaseData>(caseId ? `/api/cases/${caseId}` : null, fetcher);
  const crumb = caseId ? casePageFor(pathname, `/cases/${caseId}`)?.name : pathname.startsWith("/account") ? "Account" : "Cases";

  useEffect(() => onWaking(setWaking), []);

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
      } else if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded focus:bg-raised focus:px-3 focus:py-2">
        Skip to content
      </a>

      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-canvas lg:flex">
        <SidebarBody user={me?.user} />
      </aside>

      {drawer && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button aria-label="Close navigation" className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-line bg-canvas">
            <button aria-label="Close navigation" onClick={() => setDrawer(false)} className="absolute right-3 top-3.5 z-10 rounded-md p-1.5 text-muted hover:bg-raised hover:text-fg">
              <X className="size-4" />
            </button>
            <SidebarBody user={me?.user} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        {waking && (
          <div className="no-print border-b border-line bg-raised px-4 py-2 text-center text-[12.5px] text-muted" role="status">
            Starting the server. The first request after a quiet period can take up to a minute.
          </div>
        )}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur sm:px-6">
          <button aria-label="Open navigation" onClick={() => setDrawer(true)} className="-ml-1.5 rounded-md p-1.5 text-muted hover:bg-raised hover:text-fg lg:hidden">
            <Menu className="size-5" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-[13px]">
            {caseId && caseData && (
              <>
                <span className="hidden truncate font-mono text-dim sm:inline">{caseData.case.ref}</span>
                <span className="hidden text-line-strong sm:inline">/</span>
              </>
            )}
            <span className="truncate text-fg">{crumb}</span>
          </div>
          <button
            onClick={() => setPalette(true)}
            className="ml-auto flex h-8 items-center gap-2 rounded-md border border-line bg-surface pl-2.5 pr-1.5 text-[13px] text-dim transition-colors hover:border-line-strong hover:text-muted sm:w-64"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">{caseId ? "Search this case" : "Search cases"}</span>
            <kbd className="ml-auto hidden rounded border border-line px-1.5 font-mono text-[10.5px] sm:inline">⌘K</kbd>
          </button>
        </header>

        <main id="main" className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} caseId={caseId} caseData={caseData} />
    </div>
  );
}
