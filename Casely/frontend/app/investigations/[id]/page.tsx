import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CASE, CASE_ID } from "@/lib/case";
import CaseFile from "./CaseFile";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ id: CASE_ID }];
}

export const metadata: Metadata = { title: `Case file · ${CASE.ref}` };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== CASE_ID) notFound();
  return <CaseFile />;
}
