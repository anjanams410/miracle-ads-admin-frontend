"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, ErrorText, NoAccess, fmtDate } from "@/components/ui";
import { api } from "@/lib/api";
import type { AuditRow } from "@/lib/types";

export default function AuditPage() {
  const { t } = useLang();
  const allowed = useCan("audit.view");
  const [action, setAction] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const rows = useQuery({
    queryKey: ["audit", filter, page],
    queryFn: () => api<AuditRow[]>(`admin/audit?page=${page}${filter ? `&action=${encodeURIComponent(filter)}` : ""}`),
    enabled: allowed,
  });
  if (!allowed) return <NoAccess />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t.audit}</h1>
      <form onSubmit={(e) => { e.preventDefault(); setPage(1); setFilter(action); }} className="flex gap-2">
        <input value={action} onChange={(e) => setAction(e.target.value)} placeholder={t.filterAction}
               className="w-72 rounded-md border border-line bg-surface px-3 py-1.5 text-sm" />
        <Button variant="primary">{t.search}</Button>
      </form>
      <ErrorText error={rows.error} />
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs text-faint">
            <tr><th className="p-2">{t.when}</th><th className="p-2">{t.who}</th><th className="p-2">{t.action}</th>
              <th className="p-2">{t.target}</th><th className="p-2">{t.details}</th><th className="p-2">{t.ip}</th></tr>
          </thead>
          <tbody>
            {rows.data?.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="whitespace-nowrap p-2 text-faint">{fmtDate(r.created_at)}</td>
                <td className="p-2">{r.actor || "—"}</td>
                <td className={`p-2 font-mono text-xs ${r.action.includes("fail") || r.action.includes("locked") ? "text-danger" : ""}`}>{r.action}</td>
                <td className="p-2 text-xs">{r.target_type ? `${r.target_type} #${r.target_id ?? ""}` : ""}</td>
                <td className="max-w-md p-2 font-mono text-[11px] text-faint">{Object.keys(r.details).length ? JSON.stringify(r.details) : ""}</td>
                <td className="p-2 text-xs text-faint">{r.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <Button disabled={page === 1} onClick={() => setPage(page - 1)}>←</Button>
        <span className="py-1.5 text-sm text-faint">{page}</span>
        <Button disabled={(rows.data?.length ?? 0) < 100} onClick={() => setPage(page + 1)}>→</Button>
      </div>
    </div>
  );
}
