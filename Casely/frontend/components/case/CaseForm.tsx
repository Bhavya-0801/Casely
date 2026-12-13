"use client";

import { useState } from "react";
import type { CaseSummary } from "@/lib/types";
import { Button, Field, FormError, inputClass } from "@/components/ui";

export interface CaseFormValues {
  title: string;
  ref: string;
  category: string;
  location: string;
  summary: string;
  reported_loss: number | null;
  currency: string;
  status?: "open" | "closed";
}

export default function CaseForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  showStatus,
}: {
  initial?: Partial<CaseSummary>;
  submitLabel: string;
  onSubmit: (v: CaseFormValues) => Promise<void>;
  onCancel?: () => void;
  showStatus?: boolean;
}) {
  const [v, setV] = useState({
    title: initial?.title ?? "",
    ref: initial?.ref ?? "",
    category: initial?.category ?? "",
    location: initial?.location ?? "",
    summary: initial?.summary ?? "",
    loss: initial?.reported_loss != null ? String(initial.reported_loss) : "",
    currency: initial?.currency ?? "INR",
    status: initial?.status ?? "open",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const loss = v.loss.trim() ? Number(v.loss.replace(/[, ]/g, "")) : null;
    if (loss != null && (Number.isNaN(loss) || loss < 0)) {
      setError("Reported loss must be a positive number.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        title: v.title.trim(),
        ref: v.ref.trim(),
        category: v.category.trim(),
        location: v.location.trim(),
        summary: v.summary.trim(),
        reported_loss: loss,
        currency: v.currency,
        ...(showStatus ? { status: v.status as "open" | "closed" } : {}),
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Case title" htmlFor="title">
        <input id="title" required maxLength={200} value={v.title} onChange={set("title")} className={inputClass} placeholder="e.g. Operation Blue Harbour" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Reference" htmlFor="ref" hint={initial ? undefined : "Leave blank to number it automatically."}>
          <input id="ref" maxLength={60} value={v.ref} onChange={set("ref")} className={inputClass} placeholder="FIR or case number" />
        </Field>
        <Field label="Location" htmlFor="location">
          <input id="location" maxLength={200} value={v.location} onChange={set("location")} className={inputClass} />
        </Field>
      </div>
      <Field label="Category" htmlFor="category">
        <input id="category" maxLength={200} value={v.category} onChange={set("category")} className={inputClass} placeholder="e.g. Online banking fraud" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <Field label="Reported loss (optional)" htmlFor="loss">
          <input id="loss" inputMode="decimal" value={v.loss} onChange={set("loss")} className={inputClass} placeholder="0" />
        </Field>
        <Field label="Currency" htmlFor="currency">
          <select id="currency" value={v.currency} onChange={set("currency")} className={inputClass}>
            {["INR", "USD", "EUR", "GBP", "AED", "SGD"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      {showStatus && (
        <Field label="Status" htmlFor="status">
          <select id="status" value={v.status} onChange={set("status")} className={inputClass}>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </Field>
      )}
      {initial && (
        <Field label="Summary" htmlFor="summary" hint="Casely rewrites this when it refreshes the brief.">
          <textarea id="summary" rows={4} maxLength={4000} value={v.summary} onChange={set("summary")} className={inputClass + " h-auto py-2"} />
        </Field>
      )}
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" busy={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
