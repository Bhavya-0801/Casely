import {
  Activity, ArrowLeftRight, BookText, Bot, Clock, FileText, Folder, LayoutGrid,
  Network, Phone, Printer, Settings, Users,
} from "lucide-react";
import { CASE_ID } from "@/lib/case";

export const NAV = [
  {
    label: "Case",
    items: [
      { name: "Overview", href: "/", icon: LayoutGrid, hint: "Headline figures and findings" },
      { name: "Case file", href: `/investigations/${CASE_ID}`, icon: Folder, hint: "Narrative, people, open questions" },
      { name: "Evidence", href: "/documents", icon: FileText, hint: "Read the six source documents" },
    ],
  },
  {
    label: "Analysis",
    items: [
      { name: "Timeline", href: "/timeline", icon: Clock, hint: "Every event in order" },
      { name: "Network", href: "/network-analysis", icon: Network, hint: "Relationship graph" },
      { name: "Money trail", href: "/financial-intelligence", icon: ArrowLeftRight, hint: "Where the ₹18.5L went" },
      { name: "Calls", href: "/communications", icon: Phone, hint: "Call detail records" },
      { name: "Entities", href: "/entity-explorer", icon: Users, hint: "People and identifiers" },
    ],
  },
  {
    label: "Tools",
    items: [
      { name: "Ask the record", href: "/assistant", icon: Bot, hint: "Evidence-grounded Q&A" },
      { name: "Prompt library", href: "/prompt-lab", icon: BookText, hint: "Extraction prompts" },
      { name: "Report", href: "/reports", icon: Printer, hint: "Printable case report" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { name: "Activity", href: "/audit-logs", icon: Activity, hint: "What you've opened and asked" },
      { name: "Settings", href: "/settings", icon: Settings, hint: "Data source and shortcuts" },
    ],
  },
];

export const ALL_PAGES = NAV.flatMap((g) => g.items);

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function pageFor(pathname: string) {
  return ALL_PAGES.find((p) => isActive(pathname, p.href)) ?? (pathname.startsWith("/investigations") ? { name: "Cases", href: "/investigations" } : undefined);
}
