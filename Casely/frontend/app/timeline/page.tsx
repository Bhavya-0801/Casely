import type { Metadata } from "next";
import { EVENTS } from "@/lib/case";
import { PageHeader, Panel } from "@/components/ui";
import WindowChart from "@/components/WindowChart";
import TimelineList from "./TimelineList";

export const metadata: Metadata = { title: "Timeline" };

export default function TimelinePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Timeline"
        description={`${EVENTS.length} dated events from the six documents, 10 to 16 October 2026. Times are IST.`}
      />
      <Panel title="14 October, 18:30–21:30">
        <WindowChart />
      </Panel>
      <TimelineList />
    </div>
  );
}
