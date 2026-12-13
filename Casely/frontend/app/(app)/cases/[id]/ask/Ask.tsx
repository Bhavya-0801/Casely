"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import type { Answer } from "@/lib/types";
import { useCase } from "@/components/case/CaseProvider";
import { Button, DocRef, PageHeader } from "@/components/ui";

const SUGGESTIONS = [
  "Summarise what the evidence establishes",
  "What happened in the hour before the first transfer?",
  "Where did the money end up?",
  "Which identifiers connect to more than one person?",
  "What are the main gaps in the evidence?",
  "Which statements rely only on testimony?",
];

interface Turn {
  question: string;
  answer?: Answer;
  error?: string;
}

export default function Ask() {
  const { m, base } = useCase();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (turns.length) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const submit = async (text?: string) => {
    const question = (text ?? input).trim();
    if (question.length < 2 || busy) return;
    setInput("");
    setBusy(true);
    const history = turns.filter((t) => t.answer).slice(-3).map((t) => ({ question: t.question, answer: t.answer!.answer }));
    setTurns((t) => [...t, { question }]);
    try {
      const answer = await api<Answer>(`/api/cases/${m.case.id}/ask`, { body: { question, history } });
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, answer } : turn)));
    } catch (e) {
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, error: (e as Error).message } : turn)));
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Ask the record"
        description="Answers come only from this case's documents. Each one separates what is recorded from what would still need testing, and quotes its sources."
        actions={
          turns.length > 0 && (
            <Button variant="ghost" onClick={() => setTurns([])}>
              <RotateCcw className="size-3.5" /> New conversation
            </Button>
          )
        }
      />

      <div className="space-y-8 py-6">
        {turns.length === 0 && (
          <div>
            {!m.ai_enabled && (
              <p className="mb-4 rounded-md border border-line bg-surface px-4 py-3 text-[13px] text-muted">
                AI answers are not switched on for this server yet, so questions return the best-matching passages from the evidence.
              </p>
            )}
            <div className="eyebrow mb-2">Try</div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => submit(s)}
                  disabled={!m.documents.length}
                  className="rounded-md border border-line bg-surface px-3 py-1.5 text-left text-[13px] text-muted transition-colors hover:border-line-strong hover:text-fg disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((turn, i) => (
          <div key={i} className="space-y-3">
            <p className="text-[15px] font-medium">{turn.question}</p>
            {turn.answer ? (
              <div className="space-y-4 border-l border-line pl-4">
                <p className="text-[14px] leading-relaxed">{turn.answer.answer}</p>
                {turn.answer.facts.length > 0 && (
                  <div>
                    <div className="eyebrow mb-1.5">From the record</div>
                    <ul className="space-y-1">
                      {turn.answer.facts.map((f, j) => (
                        <li key={j} className="flex gap-2.5 text-[13.5px] leading-relaxed text-muted">
                          <span className="mt-[9px] size-1 shrink-0 rounded-full bg-muted" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {turn.answer.inferences.length > 0 && (
                  <div>
                    <div className="eyebrow mb-1.5">Worth testing, not established</div>
                    <ul className="space-y-1">
                      {turn.answer.inferences.map((f, j) => (
                        <li key={j} className="flex gap-2.5 text-[13.5px] leading-relaxed text-muted">
                          <span className="mt-[9px] size-1 shrink-0 rounded-full bg-money" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {turn.answer.citations.length > 0 && (
                  <div>
                    <div className="eyebrow mb-1.5">Sources</div>
                    <ul className="space-y-1.5">
                      {turn.answer.citations.map((c, j) => (
                        <li key={j} className="flex flex-col gap-1 text-[12.5px] sm:flex-row sm:items-baseline sm:gap-2.5">
                          <span className="shrink-0">
                            <DocRef base={base} id={c.doc_id} code={c.doc} title={m.doc(c.doc_id)?.filename} />
                          </span>
                          <span className="font-mono text-dim">“{c.excerpt}”</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {turn.answer.limitations && <p className="text-[12.5px] text-dim">{turn.answer.limitations}</p>}
              </div>
            ) : turn.error ? (
              <p className="text-[13.5px] text-loss">{turn.error}</p>
            ) : (
              <p className="text-[13.5px] text-dim">Reading the evidence…</p>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="sticky bottom-4 rounded-lg border border-line-strong bg-surface p-2 shadow-xl shadow-black/40"
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            maxLength={1000}
            disabled={!m.documents.length}
            placeholder={m.documents.length ? "Ask about a person, account, call or time…" : "Add evidence before asking questions"}
            aria-label="Your question"
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-[14px] placeholder:text-dim focus:outline-none [field-sizing:content]"
          />
          <button
            type="submit"
            disabled={input.trim().length < 2 || busy}
            aria-label="Ask"
            className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-fg transition-opacity disabled:opacity-30"
          >
            <ArrowUp className="size-4" />
          </button>
        </div>
      </form>
      <p className="mt-2 px-1 text-center text-[11.5px] text-dim">Questions are recorded in the case activity log. Casely never assigns guilt.</p>
    </div>
  );
}
