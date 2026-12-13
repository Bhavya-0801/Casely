import type { Metadata } from "next";
import { LINKS, ENTITIES } from "@/lib/case";
import { PageHeader } from "@/components/ui";
import NetworkGraph from "./NetworkGraph";

export const metadata: Metadata = { title: "Network" };

export default function NetworkPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Network"
        description={`${ENTITIES.length} entities and ${LINKS.length} documented links. Select anything to see the record behind it and what it does not prove.`}
      />
      <NetworkGraph />
    </div>
  );
}
