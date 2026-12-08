"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useCan, useLang } from "@/components/providers";
import { Button, Empty, ErrorText, NoAccess, StatusBadge, fmtDate } from "@/components/ui";
import { api, post } from "@/lib/api";
import type { ReportGroup } from "@/lib/types";

export default function ReportsPage() {
  const { t } = useLang();
  const qc = useQueryClient();
  const allowed = useCan("reports.manage");
  const reports = useQuery({ queryKey: ["reports"], queryFn: () => api<ReportGroup[]>("admin/reports"), enabled: allowed });
  const resolve = useMutation({
    mutationFn: (listingId: number) => post(`admin/reports/${listingId}/resolve`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["reports"] }); qc.invalidateQueries({ queryKey: ["overview"] }); },
  });
  if (!allowed) return <NoAccess />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t.reports}</h1>
      <ErrorText error={reports.error || resolve.error} />
      {reports.data?.length === 0 && <Empty>{t.queueEmpty}</Empty>}
      <div className="space-y-2">
        {reports.data?.map((g) => (
          <div key={g.listing_id} className="flex flex-wrap items-start gap-3 rounded-lg border border-line bg-surface p-3">
            <span className="rounded-full bg-danger px-2.5 py-0.5 text-sm font-bold text-white">{g.count}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">#{g.listing_id} {g.listing_title} <StatusBadge status={g.listing_status} /></p>
              <p className="mt-0.5 flex flex-wrap gap-1.5 text-xs">
                {Object.entries(g.reasons).map(([r, n]) => (
                  <span key={r} className="rounded bg-muted px-1.5 py-0.5">{r} × {n}</span>
                ))}
                <span className="text-faint">{fmtDate(g.latest_at)}</span>
              </p>
              {g.details.slice(0, 3).map((d, i) => <p key={i} className="mt-1 text-sm italic text-faint">“{d}”</p>)}
            </div>
            <div className="flex gap-2">
              <Link href={`/moderation?status=${g.listing_status === "live" ? "live" : "pending"}&q=${g.listing_id}`}
                    className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-muted">{t.openAd}</Link>
              <Button variant="ok" disabled={resolve.isPending} onClick={() => resolve.mutate(g.listing_id)}>{t.resolve}</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
