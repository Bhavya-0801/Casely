import type { Metadata } from "next";
import { API_URL } from "@/lib/assistant";
import { DOCUMENTS, STATS } from "@/lib/case";
import { PageHeader, Panel } from "@/components/ui";

export const metadata: Metadata = { title: "Settings" };

const SHORTCUTS = [
  ["⌘ K  or  Ctrl K", "Search people, records and pages"],
  ["/", "Open search"],
  ["↑ ↓  then  Enter", "Move through search results"],
  ["Esc", "Close search or the menu"],
  ["Enter", "Ask, on the Ask the record page"],
  ["Shift Enter", "New line in a question"],
];

export default function SettingsPage() {
  const rows = [
    ["Case data", `Built in: ${STATS.documents} documents, ${STATS.events} events, ${STATS.links} links`],
    ["Assistant", API_URL ? `Casely backend at ${API_URL}, with the built-in index as fallback` : "Built-in case index (no backend configured)"],
    ["Activity log", "Stored in this browser only"],
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" description="How this deployment is configured." />

      <Panel title="Data source" bodyClassName="p-0">
        <dl className="divide-y divide-line">
          {rows.map(([k, v]) => (
            <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[160px_1fr]">
              <dt className="text-[13px] text-dim">{k}</dt>
              <dd className="break-words text-[13.5px]">{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel title="Connecting the backend">
        <div className="space-y-3 text-[13.5px] leading-relaxed text-muted">
          <p>
            The FastAPI service in <code className="font-mono text-[12.5px] text-fg">backend/</code> can answer questions with a language model over the same{" "}
            {DOCUMENTS.length} documents. To use it, deploy it and set this environment variable on the frontend, then redeploy:
          </p>
          <pre className="overflow-x-auto rounded-md border border-line bg-canvas px-3.5 py-2.5 font-mono text-[12.5px] text-fg">NEXT_PUBLIC_API_URL=https://your-casely-api.example.com</pre>
          <p>
            API keys belong on the backend (<code className="font-mono text-[12.5px] text-fg">GEMINI_API_KEY</code>), never in the browser. If the backend is unreachable
            the assistant falls back to the built-in index, so the site keeps working.
          </p>
        </div>
      </Panel>

      <Panel title="Keyboard shortcuts" bodyClassName="p-0">
        <dl className="divide-y divide-line">
          {SHORTCUTS.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-[13.5px] text-muted">{v}</dt>
              <dd className="whitespace-pre font-mono text-[12px] text-fg">{k}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
