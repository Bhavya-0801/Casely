import type { Metadata } from "next";
import CaseList from "./CaseList";

export const metadata: Metadata = { title: "Cases" };

export default function CasesPage() {
  return <CaseList />;
}
