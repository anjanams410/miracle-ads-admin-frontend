"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, Card, ErrorText, NoAccess } from "@/components/ui";
import { api, del, post } from "@/lib/api";
import type { ReasonTpl, Term } from "@/lib/types";

function TermList({ kind, title, terms }: { kind: "word" | "phone"; title: string; terms: Term[] }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const [value, setValue] = useState("");
  const add = useMutation({
    mutationFn: () => post("admin/safety/terms", { kind, value }),
    onSuccess: () => { setValue(""); qc.invalidateQueries({ queryKey: ["terms"] }); },
  });
  const remove = useMutation({
    mutationFn: (id: number) => del(`admin/safety/terms/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["terms"] }),
  });
  return (
    <Card title={title}>
      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="mb-3 flex gap-2">
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={kind === "phone" ? "07XXXXXXXX" : "e.g. quick loan"}
               className="flex-1 rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
        <Button variant="primary" disabled={value.trim().length < 2 || add.isPending}>{t.add}</Button>
      </form>
      <ErrorText error={add.error || remove.error} />
      <ul className="flex flex-wrap gap-1.5">
        {terms.filter((x) => x.kind === kind).map((x) => (
          <li key={x.id} className="flex items-center gap-1 rounded-full bg-muted py-0.5 pl-3 pr-1 text-sm">
            {x.value}
            <button onClick={() => remove.mutate(x.id)} aria-label={t.remove} className="rounded-full px-1.5 text-faint hover:bg-danger hover:text-white">×</button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function SettingsPage() {
  const { t } = useLang();
  const qc = useQueryClient();
  const allowed = useCan("safety.manage");
  const terms = useQuery({ queryKey: ["terms"], queryFn: () => api<Term[]>("admin/safety/terms"), enabled: allowed });
  const reasons = useQuery({ queryKey: ["reasons"], queryFn: () => api<ReasonTpl[]>("admin/reject-reasons"), enabled: allowed });
  const [en, setEn] = useState("");
  const [si, setSi] = useState("");
  const addReason = useMutation({
    mutationFn: () => post("admin/reject-reasons", { text_en: en, text_si: si }),
    onSuccess: () => { setEn(""); setSi(""); qc.invalidateQueries({ queryKey: ["reasons"] }); },
  });
  const removeReason = useMutation({
    mutationFn: (id: number) => del(`admin/reject-reasons/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reasons"] }),
  });
  if (!allowed) return <NoAccess />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t.settings}</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <TermList kind="word" title={t.bannedWords} terms={terms.data || []} />
        <TermList kind="phone" title={t.blockedPhones} terms={terms.data || []} />
      </div>
      <Card title={t.rejectReasons}>
        <ul className="mb-3 divide-y divide-line text-sm">
          {reasons.data?.map((r) => (
            <li key={r.id} className="flex items-start gap-3 py-2">
              <div className="flex-1"><p>{r.text_en}</p><p className="text-faint">{r.text_si}</p></div>
              <Button variant="ghost" onClick={() => removeReason.mutate(r.id)}>{t.remove}</Button>
            </li>
          ))}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); addReason.mutate(); }} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input value={en} onChange={(e) => setEn(e.target.value)} placeholder="English"
                 className="rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
          <input value={si} onChange={(e) => setSi(e.target.value)} placeholder="සිංහල"
                 className="rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
          <Button variant="primary" disabled={en.trim().length < 3 || si.trim().length < 3}>{t.add}</Button>
        </form>
        <ErrorText error={addReason.error || removeReason.error} />
      </Card>
    </div>
  );
}
