import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import ActivityLog from "./ActivityLog";

export const metadata: Metadata = { title: "Activity" };

export default function ActivityPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity"
        description="Evidence you opened, questions you asked and reports you printed in this browser, newest first."
      />
      <ActivityLog />
    </div>
  );
}
