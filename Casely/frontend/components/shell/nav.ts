import {
  ArrowLeftRight, Bot, Clock, FileText, LayoutGrid, Network, Phone, Printer, Settings, ShieldCheck, Users,
} from "lucide-react";

export const CASE_NAV = [
  {
    label: "Case",
    items: [
      { name: "Overview", path: "", icon: LayoutGrid, hint: "Brief, findings and key figures" },
      { name: "Evidence", path: "/evidence", icon: FileText, hint: "Upload and read source documents" },
    ],
  },
  {
    label: "Analysis",
    items: [
      { name: "Timeline", path: "/timeline", icon: Clock, hint: "Every dated event in order" },
      { name: "Network", path: "/network", icon: Network, hint: "Relationship graph" },
      { name: "Money trail", path: "/money", icon: ArrowLeftRight, hint: "Transfers and balances" },
      { name: "Calls", path: "/calls", icon: Phone, hint: "Calls and messages" },
      { name: "Entities", path: "/entities", icon: Users, hint: "People and identifiers" },
    ],
  },
  {
    label: "Work",
    items: [
      { name: "Ask the record", path: "/ask", icon: Bot, hint: "Questions answered from the evidence" },
      { name: "Report", path: "/report", icon: Printer, hint: "Printable case report" },
      { name: "Activity", path: "/activity", icon: ShieldCheck, hint: "Tamper-evident audit log" },
      { name: "Case settings", path: "/settings", icon: Settings, hint: "Details, status, delete" },
    ],
  },
];

export const CASE_PAGES = CASE_NAV.flatMap((g) => g.items);

export function caseIdFrom(pathname: string) {
  const m = pathname.match(/^\/cases\/([a-f0-9]{32})/);
  return m ? m[1] : null;
}

export function casePageFor(pathname: string, base: string) {
  const rest = pathname.slice(base.length);
  return CASE_PAGES.find((p) => (p.path === "" ? rest === "" || rest === "/" : rest.startsWith(p.path)));
}
