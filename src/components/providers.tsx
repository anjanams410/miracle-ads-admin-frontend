"use client";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { dict, type Dict, type Lang } from "@/lib/i18n";
import type { Staff } from "@/lib/types";

type Ctx = { lang: Lang; t: Dict; setLang: (l: Lang) => void };
const LangCtx = createContext<Ctx>({ lang: "en", t: dict.en, setLang: () => {} });
export const useLang = () => useContext(LangCtx);

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: true } },
  }));
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ma_lang");
      if (saved === "si" || saved === "en") setLangState(saved);
    } catch {}
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("ma_lang", l); } catch {}
  };
  return (
    <QueryClientProvider client={client}>
      <LangCtx.Provider value={{ lang, t: dict[lang], setLang }}>{children}</LangCtx.Provider>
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
