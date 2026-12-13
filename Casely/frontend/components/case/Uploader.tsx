"use client";

import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { api } from "@/lib/api";
import type { Doc } from "@/lib/types";
import { Button, cx } from "@/components/ui";

const ACCEPT = ".pdf,.docx,.txt,.csv,.tsv,.md,.json,.log";

export default function Uploader({ caseId, onUploaded, compact }: { caseId: string; onUploaded: (docs: Doc[]) => void; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<{ tone: "ok" | "warn"; text: string }[]>([]);

  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setBusy(true);
    setMessages([]);
    const form = new FormData();
    list.slice(0, 10).forEach((f) => form.append("files", f));
    try {
      const res = await api<{ documents: Doc[]; skipped: { filename: string; reason: string }[] }>(`/api/cases/${caseId}/documents`, { form });
      const msgs: { tone: "ok" | "warn"; text: string }[] = [];
      if (res.documents.length)
        msgs.push({ tone: "ok", text: `${res.documents.length} file${res.documents.length > 1 ? "s" : ""} added. Analysis runs in the background.` });
      res.skipped.forEach((s) => msgs.push({ tone: "warn", text: `${s.filename}: ${s.reason}` }));
      if (list.length > 10) msgs.push({ tone: "warn", text: "Only the first 10 files were uploaded. Add the rest in another batch." });
      setMessages(msgs);
      onUploaded(res.documents);
    } catch (e) {
      setMessages([{ tone: "warn", text: (e as Error).message }]);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          upload(e.dataTransfer.files);
        }}
        className={cx(
          "flex flex-col items-center justify-center rounded-lg border border-dashed text-center transition-colors",
          compact ? "gap-2 px-4 py-5" : "gap-3 px-6 py-10",
          over ? "border-accent bg-accent/5" : "border-line-strong",
        )}
      >
        <UploadCloud className={cx("text-dim", compact ? "size-5" : "size-7")} strokeWidth={1.5} />
        <div>
          <p className="text-[13.5px] text-fg">Drop files here, or</p>
          <p className="mt-0.5 text-[12px] text-dim">PDF, Word, TXT, CSV, Markdown or JSON · up to 15 MB each · 10 per batch</p>
        </div>
        <Button onClick={() => input.current?.click()} busy={busy}>
          {busy ? "Uploading…" : "Choose files"}
        </Button>
        <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => e.target.files && upload(e.target.files)} />
      </div>
      {messages.length > 0 && (
        <ul className="mt-3 space-y-1 text-[12.5px]" role="status">
          {messages.map((m, i) => (
            <li key={i} className={m.tone === "ok" ? "text-accent" : "text-money"}>
              {m.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
