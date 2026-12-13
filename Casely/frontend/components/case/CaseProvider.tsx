"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import useSWR, { type KeyedMutator } from "swr";
import { fetcher } from "@/lib/api";
import { buildModel, type CaseModel } from "@/lib/model";
import type { CaseData } from "@/lib/types";
import { PageSkeleton, ErrorState } from "@/components/ui";

interface Ctx {
  m: CaseModel;
  refresh: KeyedMutator<CaseData>;
  base: string;
}

const CaseContext = createContext<Ctx | null>(null);

export const caseKey = (id: string) => `/api/cases/${id}`;

export function CaseProvider({ id, children }: { id: string; children: ReactNode }) {
  const { data, error, mutate } = useSWR<CaseData>(caseKey(id), fetcher, {
    // Poll while documents are being processed so results appear on their own.
    refreshInterval: (d) => (d?.documents.some((x) => x.status === "queued" || x.status === "processing") ? 3000 : 0),
    revalidateOnFocus: true,
  });
  const m = useMemo(() => (data ? buildModel(data) : null), [data]);

  if (error) return <ErrorState error={error} />;
  if (!m) return <PageSkeleton />;
  return <CaseContext.Provider value={{ m, refresh: mutate, base: `/cases/${id}` }}>{children}</CaseContext.Provider>;
}

export function useCase() {
  const ctx = useContext(CaseContext);
  if (!ctx) throw new Error("useCase must be used inside CaseProvider");
  return ctx;
}
