"use client";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useState } from "react";
import { api } from "@/lib/api";
import { dict, type Dict } from "@/lib/i18n";
import type { Staff } from "@/lib/types";

type Ctx = { t: Dict };
const LangCtx = createContext<Ctx>({ t: dict.en });
export const useLang = () => useContext(LangCtx);
const TEXT: Ctx = { t: dict.en };

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: true } },
  }));
  return (
    <QueryClientProvider client={client}>
      <LangCtx.Provider value={TEXT}>{children}</LangCtx.Provider>
    </QueryClientProvider>
  );
}

export function useStaff() {
  return useQuery({ queryKey: ["me"], queryFn: () => api<Staff>("admin/auth/me"), staleTime: 60_000 });
}

export function useCan(cap: string): boolean {
  const { data } = useStaff();
  return Boolean(data?.capabilities.includes(cap));
}
