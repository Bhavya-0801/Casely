"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { mutate as globalMutate } from "swr";
import { api } from "@/lib/api";
import { useCase } from "@/components/case/CaseProvider";
import CaseForm from "@/components/case/CaseForm";
import { Button, ConfirmDialog, Field, PageHeader, Panel, inputClass } from "@/components/ui";

export default function CaseSettings() {
  const { m, refresh } = useCase();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/cases/${m.case.id}`, { method: "DELETE" });
      await globalMutate("/api/cases");
      router.replace("/cases");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Case settings" description="Details shown across the case and in the report." />
      <Panel title="Details">
        <CaseForm
          key={m.case.updated_at}
          initial={m.case}
          showStatus
          submitLabel={saved ? "Saved" : "Save changes"}
          onSubmit={async (v) => {
            await api(`/api/cases/${m.case.id}`, { method: "PATCH", body: v });
            await refresh();
            await globalMutate("/api/cases");
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
        />
      </Panel>

      <Panel title="Delete case">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-muted">Permanently deletes this case, its {m.documents.length} documents and everything extracted from them. This cannot be undone.</p>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            Delete case
          </Button>
        </div>
      </Panel>

      <ConfirmDialog
        open={deleting}
        onClose={() => {
          setDeleting(false);
          setConfirmText("");
        }}
        onConfirm={() => confirmText.trim() === m.case.ref && remove()}
        busy={busy}
        error={error}
        title="Delete this case permanently?"
        confirmLabel="Delete case"
      >
        <p>All documents, entities, links, events and the brief will be deleted. There is no undo.</p>
        <Field label={`Type ${m.case.ref} to confirm`} htmlFor="confirm-ref">
          <input id="confirm-ref" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={inputClass} autoComplete="off" />
        </Field>
      </ConfirmDialog>
    </div>
  );
}
