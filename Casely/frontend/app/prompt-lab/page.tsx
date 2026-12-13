import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import PromptLibrary from "./PromptLibrary";

export const metadata: Metadata = { title: "Prompt library" };

export default function PromptLabPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Prompt library"
        description="The prompts Casely uses to turn raw evidence into entities, links and summaries, each with a worked example from this case."
      />
      <PromptLibrary />
    </div>
  );
}
