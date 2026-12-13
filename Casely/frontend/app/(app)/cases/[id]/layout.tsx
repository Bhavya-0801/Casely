import { CaseProvider } from "@/components/case/CaseProvider";

export default async function CaseLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseProvider id={id}>{children}</CaseProvider>;
}
