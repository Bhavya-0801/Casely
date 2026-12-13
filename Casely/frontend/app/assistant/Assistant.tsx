"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw } from "lucide-react";
import { ask, API_URL, type Answer } from "@/lib/assistant";
import { docById } from "@/lib/case";
import { Button, DocRef, PageHeader } from "@/components/ui";
import { logActivity } from "@/lib/activity";

const SUGGESTIONS = [
  "Summarise the case",
  "What connects Krishna Tayal to DEV-77?",
  "Show every transaction involving Rohan",
  "Calls between Krishna Tayal and Manthan",
  "What happened on 14 October?",
  "What does the CCTV actually show?",
  "What are the evidence gaps?",
  "Who is guilty?",
];

interface Turn {
  question: string;
  answer?: Answer;
  error?: boolean;
}

export default function Assistant() {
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
    if (!question || busy) return;
    setInput("");
    setBusy(true);
    setTurns((t) => [...t, { question }]);
    logActivity("Asked the record", question);
    try {
      const answer = await ask(question);
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, answer } : turn)));
    } catch {
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, error: true } : turn)));
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Ask the record"
        description="Questions are answered only from the six case documents. Each answer separates what is recorded from what would still need testing."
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
            <div className="eyebrow mb-2">Try</div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => submit(s)}
                  className="rounded-md border border-line bg-surface px-3 py-1.5 text-left text-[13px] text-muted transition-colors hover:border-line-strong hover:text-fg"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {turns.map((turn, i) => (
          <div key={i} className="space-y-3">
            <p className="text-[15px] font-medium text-fg">{turn.question}</p>
            {turn.answer ? (
              <AnswerView a={turn.answer} />
            ) : turn.error ? (
              <p className="text-[13.5px] text-loss">Something went wrong answering that. Try again.</p>
            ) : (
              <p className="text-[13.5px] text-dim">Searching the record…</p>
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
            placeholder="Ask about a person, account, call, or time…"
            aria-label="Your question"
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-[14px] text-fg placeholder:text-dim focus:outline-none [field-sizing:content]"
          />
          <button
            type="submit"
            disabled={!input.trim() || busy}
            aria-label="Ask"
            className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-fg transition-opacity disabled:opacity-30"
          >
            <ArrowUp className="size-4" />
          </button>
        </div>
      </form>
      <p className="mt-2 px-1 text-center text-[11.5px] text-dim">
        {API_URL ? "Answers come from the Casely backend when it is reachable, otherwise from the built-in case index." : "Answers come from the built-in case index."} Casely never assigns guilt.
      </p>
    </div>
  );
}

function AnswerView({ a }: { a: Answer }) {
  return (
    <div className="space-y-4 border-l border-line pl-4">
      <p className="text-[14px] leading-relaxed text-fg">{a.answer}</p>

      {a.facts.length > 0 && (
        <div>
          <div className="eyebrow mb-1.5">From the record</div>
          <ul className="space-y-1">
            {a.facts.map((f, i) => (
              <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-muted">
                <span className="mt-[9px] size-1 shrink-0 rounded-full bg-muted" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.inferences.length > 0 && (
        <div>
          <div className="eyebrow mb-1.5">Worth testing, not established</div>
          <ul className="space-y-1">
            {a.inferences.map((f, i) => (
              <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-muted">
                <span className="mt-[9px] size-1 shrink-0 rounded-full bg-money" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.citations.length > 0 && (
        <div>
          <div className="eyebrow mb-1.5">Sources</div>
          <ul className="space-y-1.5">
            {a.citations.map((c, i) => (
              <li key={i} className="flex flex-col gap-1 text-[12.5px] sm:flex-row sm:items-baseline sm:gap-2.5">
                <span className="shrink-0">
                  <DocRef id={c.doc} />
                </span>
                <span className="font-mono text-dim" title={docById(c.doc).file}>
                  “{c.excerpt}”
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.limitations && <p className="text-[12.5px] text-dim">{a.limitations}</p>}
    </div>
  );
}
