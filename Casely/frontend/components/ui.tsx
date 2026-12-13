"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import type { Category, DocStatus, EntityType, LinkType } from "@/lib/types";

export const CATEGORY_COLOR: Record<Category, string> = {
  communication: "var(--color-comms)",
  digital: "var(--color-digital)",
  financial: "var(--color-money)",
  physical: "var(--color-physical)",
  legal: "var(--color-legal)",
  other: "var(--color-muted)",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  communication: "Communication",
  digital: "Digital access",
  financial: "Financial",
  physical: "Physical & witness",
  legal: "Legal",
  other: "Other",
};

export const ENTITY_COLOR: Record<EntityType, string> = {
  person: "var(--color-person)",
  organization: "var(--color-legal)",
  phone: "var(--color-comms)",
  account: "var(--color-money)",
  device: "var(--color-digital)",
  vehicle: "var(--color-physical)",
  place: "var(--color-digital)",
  other: "var(--color-muted)",
};

export const ENTITY_TYPE_LABEL: Record<EntityType, string> = {
  person: "Person",
  organization: "Organisation",
  phone: "Phone",
  account: "Account",
  device: "Device",
  vehicle: "Vehicle",
  place: "Place",
  other: "Other",
};

export const ENTITY_TYPE_PLURAL: Record<EntityType, string> = {
  person: "People",
  organization: "Organisations",
  phone: "Phones",
  account: "Accounts",
  device: "Devices",
  vehicle: "Vehicles",
  place: "Places",
  other: "Other",
};

export const LINK_LABEL: Record<LinkType, string> = {
  transfer: "Transfer",
  call: "Call",
  message: "Message",
  ownership: "Registered to",
  access: "Access",
  association: "Association",
  other: "Other",
};

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.01em] text-fg">{title}</h1>
        {description && <div className="mt-1 max-w-2xl text-[13.5px] text-muted">{description}</div>}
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
      <div className="num mt-1 truncate font-mono text-[22px] font-medium tracking-tight" style={tone ? { color: tone } : undefined}>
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
    <div className="rounded-md border border-line bg-surface px-4 py-3 text-[13px] text-muted" style={{ boxShadow: `inset 2px 0 0 ${tone}` }}>
      {title && <span className="mr-1.5 font-medium text-fg">{title}</span>}
      {children}
    </div>
  );
}

export function DocRef({ base, id, code, title }: { base: string; id: string; code: string; title?: string }) {
  return (
    <Link
      href={`${base}/evidence?doc=${id}`}
      title={title}
      className="inline-flex h-fit items-center self-start rounded border border-line px-1.5 py-px font-mono text-[11px] text-muted transition-colors hover:border-line-strong hover:text-fg"
    >
      {code}
    </Link>
  );
}

export function EntityLink({ base, id, label, mono, className }: { base: string; id: string; label: string; mono?: boolean; className?: string }) {
  return (
    <Link
      href={`${base}/entities?id=${id}`}
      className={cx(
        "underline decoration-line-strong decoration-1 underline-offset-[3px] transition-colors hover:text-fg hover:decoration-fg",
        mono && "font-mono text-[0.92em]",
        className,
      )}
    >
      {label}
    </Link>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; busy?: boolean };

export function Button({ children, variant = "secondary", className, busy, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={cx(
        "inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition-colors disabled:opacity-50",
        variant === "primary" && "bg-accent text-accent-fg hover:bg-[#b2cfa9]",
        variant === "secondary" && "border border-line bg-raised text-fg hover:border-line-strong hover:bg-hover",
        variant === "ghost" && "text-muted hover:bg-hover hover:text-fg",
        variant === "danger" && "border border-loss/40 bg-loss/10 text-loss hover:bg-loss/20",
        className,
      )}
    >
      {busy && <Loader2 className="size-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function ButtonLink({ href, children, variant = "secondary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link
      href={href}
      className={cx(
        "inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition-colors",
        variant === "primary" ? "bg-accent text-accent-fg hover:bg-[#b2cfa9]" : "border border-line bg-raised text-fg hover:border-line-strong hover:bg-hover",
      )}
    >
      {children}
    </Link>
  );
}

export const inputClass =
  "h-9 w-full rounded-md border border-line bg-canvas px-3 text-[13.5px] text-fg placeholder:text-dim transition-colors focus:border-line-strong focus:outline-none disabled:opacity-60";

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[12.5px] font-medium text-muted">
        {label}
      </label>
      {children}
      {hint && <p className="text-[12px] text-dim">{hint}</p>}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md border border-loss/30 bg-loss/10 px-3 py-2 text-[13px] text-loss">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      {message}
    </p>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx("size-4 animate-spin text-dim", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-64 animate-pulse rounded bg-raised" />
      <div className="h-4 w-96 max-w-full animate-pulse rounded bg-raised/70" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-lg bg-surface" />
    </div>
  );
}

export function ErrorState({ error }: { error: Error }) {
  const notFound = "status" in error && (error as { status: number }).status === 404;
  return (
    <div className="flex min-h-[50vh] flex-col items-start justify-center gap-3">
      <h1 className="text-[20px] font-semibold">{notFound ? "Case not found" : "Couldn't load this page"}</h1>
      <p className="max-w-md text-[13.5px] text-muted">
        {notFound ? "It may have been deleted, or it belongs to another account." : error.message}
      </p>
      <ButtonLink href="/cases">Back to cases</ButtonLink>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
      <p className="text-[14px] font-medium text-fg">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-[13px] text-muted">{children}</div>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input,textarea,select,button[data-autofocus]")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto px-4 py-[10vh]" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" className="fixed inset-0 bg-black/60" onClick={onClose} />
      <div ref={ref} className={cx("relative w-full rounded-lg border border-line-strong bg-surface shadow-2xl shadow-black/50", wide ? "max-w-2xl" : "max-w-md")}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-[14px] font-medium">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="rounded-md p-1 text-dim hover:bg-raised hover:text-fg">
            <X className="size-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  confirmLabel = "Delete",
  busy,
  error,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  error?: string | null;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="space-y-4 text-[13.5px] text-muted">
        {children}
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} data-autofocus>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} busy={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function StatusBadge({ status }: { status: DocStatus }) {
  const map: Record<DocStatus, [string, string]> = {
    queued: ["Queued", "var(--color-muted)"],
    processing: ["Analysing", "var(--color-comms)"],
    ready: ["Analysed", "var(--color-accent)"],
    stored: ["Stored", "var(--color-muted)"],
    failed: ["Failed", "var(--color-loss)"],
  };
  const [label, color] = map[status];
  return (
    <Tag color={color}>
      {(status === "queued" || status === "processing") && <Loader2 className="size-3 animate-spin" />}
      {label}
    </Tag>
  );
}

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (text: string, key = "default") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // clipboard unavailable
    }
  };
  return { copied, copy };
}

export function Mark({ className }: { className?: string }) {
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
