"use client";

import { clearActivity, useActivity } from "@/lib/activity";
import { Button } from "@/components/ui";

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

export default function ActivityLog() {
  const entries = useActivity();

  if (!entries.length) {
    return (
      <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
        <p className="text-[13.5px] text-muted">No activity yet.</p>
        <p className="mt-1 text-[12.5px] text-dim">Open a document, inspect the network or ask the record, and it will be listed here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="overflow-x-auto">
          <table className="table min-w-[560px]">
            <thead>
              <tr>
                <th className="w-44">Time</th>
                <th className="w-48">Action</th>
                <th>Item</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr key={`${e.at}-${i}`}>
                  <td className="num whitespace-nowrap font-mono text-[12.5px] text-muted">{fmt.format(new Date(e.at))}</td>
                  <td>{e.action}</td>
                  <td className="text-muted">{e.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex items-center justify-between text-[12.5px] text-dim">
        <span>
          {entries.length} entr{entries.length === 1 ? "y" : "ies"} · stored only in this browser
        </span>
        <Button variant="ghost" onClick={clearActivity}>
          Clear log
        </Button>
      </div>
    </div>
  );
}
