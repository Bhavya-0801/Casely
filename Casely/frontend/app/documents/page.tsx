import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import DocumentReader from "./DocumentReader";

export const metadata: Metadata = { title: "Evidence" };

export default function EvidencePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Evidence"
        description="The six source documents, as received. Names and identifiers are linked to their entity records."
      />
      <Suspense>
        <DocumentReader />
      </Suspense>
    </div>
  );
}
