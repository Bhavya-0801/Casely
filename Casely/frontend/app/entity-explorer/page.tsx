import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { ENTITIES, PEOPLE } from "@/lib/case";
import EntityBrowser from "./EntityBrowser";

export const metadata: Metadata = { title: "Entities" };

export default function EntitiesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Entities"
        description={`${PEOPLE.length} people and ${ENTITIES.length - PEOPLE.length} identifiers named in the evidence, with every documented link and event for each.`}
      />
      <Suspense>
        <EntityBrowser />
      </Suspense>
    </div>
  );
}
