import Link from "next/link";
import type { ReactNode } from "react";
import { docById, entityById, type DocId, type EntityType, type EventCategory } from "@/lib/case";

export const CATEGORY_COLOR: Record<EventCategory, string> = {
  comms: "var(--color-comms)",
  digital: "var(--color-digital)",
  money: "var(--color-money)",
  physical: "var(--color-physical)",
  legal: "var(--color-legal)",
};

export const ENTITY_COLOR: Record<EntityType, string> = {
  person: "var(--color-person)",
  sim: "var(--color-comms)",
  account: "var(--color-money)",
  device: "var(--color-digital)",
  vehicle: "var(--color-physical)",
  place: "var(--color-digital)",
};

export const ENTITY_TYPE_LABEL: Record<EntityType, string> = {
  person: "Person",
  sim: "SIM",
  account: "Account",
  device: "Device",
  vehicle: "Vehicle",
  place: "Workstation",
};

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.01em] text-fg">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[13.5px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({
  title,
  meta,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cx("rounded-lg border border-line bg-surface", className)}>
      {(title || meta) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          {title && <h2 className="text-[13px] font-medium text-fg">{title}</h2>}
          {meta && <div className="text-[12.5px] text-muted">{meta}</div>}
        </div>
      )}
      <div className={bodyClassName ?? "p-4"}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[12px] text-dim">{label}</div>
      <div className="num mt-1 font-mono text-[22px] font-medium tracking-tight" style={tone ? { color: tone } : undefined}>
        {value}
      </div>
      {note && <div className="mt-0.5 truncate text-[12px] text-muted">{note}</div>}
    </div>
  );
}

export function Dot({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden className={cx("inline-block size-2 shrink-0 rounded-full", className)} style={{ background: color }} />;
}

export function Tag({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-line px-1.5 py-px text-[11.5px] text-muted"
      style={color ? { color, borderColor: `color-mix(in srgb, ${color} 35%, transparent)` } : undefined}
    >
      {children}
    </span>
  );
}

export function Callout({ title, children, tone = "var(--color-money)" }: { title?: string; children: ReactNode; tone?: string }) {
  return (
    <div className="rounded-md border border-line bg-surface py-3 pl-4 pr-4 text-[13px] text-muted" style={{ boxShadow: `inset 2px 0 0 ${tone}` }}>
      {title && <span className="mr-1.5 font-medium text-fg">{title}</span>}
      {children}
    </div>
  );
}

export function DocRef({ id, showFile = false }: { id: DocId; showFile?: boolean }) {
  const d = docById(id);
  return (
    <Link
      href={`/documents?doc=${id}`}
      title={`${d.kind} · ${d.file}`}
      className="inline-flex h-fit items-center gap-1 self-start rounded border border-line px-1.5 py-px font-mono text-[11px] text-muted transition-colors hover:border-line-strong hover:text-fg"
    >
      {showFile ? d.file : d.ref}
    </Link>
  );
}

export function EntityLink({ id, className }: { id: string; className?: string }) {
  const e = entityById(id);
  if (!e) return <span>{id}</span>;
  return (
    <Link
      href={`/entity-explorer?id=${id}`}
      className={cx(
        "underline decoration-line-strong decoration-1 underline-offset-[3px] transition-colors hover:text-fg hover:decoration-fg",
        e.type !== "person" && "font-mono text-[0.92em]",
        className,
      )}
    >
      {e.label}
    </Link>
  );
}

export function Button({
  children,
  variant = "secondary",
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" }) {
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-colors disabled:opacity-50",
        variant === "primary" && "bg-accent text-accent-fg hover:bg-[#b2cfa9]",
        variant === "secondary" && "border border-line bg-raised text-fg hover:border-line-strong hover:bg-hover",
        variant === "ghost" && "text-muted hover:bg-hover hover:text-fg",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "secondary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link
      href={href}
      className={cx(
        "inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-colors",
        variant === "primary" ? "bg-accent text-accent-fg hover:bg-[#b2cfa9]" : "border border-line bg-raised text-fg hover:border-line-strong hover:bg-hover",
      )}
    >
      {children}
    </Link>
  );
}

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="-mx-4 overflow-x-auto px-4">{children}</div>;
}

export function Mark({ className }: { className?: string }) {
  // Three linked nodes: the case as a network.
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <rect x="0.5" y="0.5" width="23" height="23" rx="5" stroke="currentColor" strokeOpacity="0.35" />
      <path d="M7 16.5 12 7.5l5 9H7Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="12" cy="7.5" r="2" fill="currentColor" />
      <circle cx="7" cy="16.5" r="2" fill="currentColor" />
      <circle cx="17" cy="16.5" r="2" fill="var(--color-loss)" />
    </svg>
  );
}
