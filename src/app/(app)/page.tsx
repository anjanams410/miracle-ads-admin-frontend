"use client";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCan, useLang } from "@/components/providers";
import { Card, ErrorText, NoAccess, minutes } from "@/components/ui";
import { api } from "@/lib/api";
import type { DayStat, Overview } from "@/lib/types";

function Kpi({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "warn" | "danger" }) {
  const ring = tone === "danger" ? "border-danger" : tone === "warn" ? "border-warn" : "border-line";
  return (
    <div className={`rounded-lg border bg-surface p-4 ${ring}`}>
      <p className="text-xs text-faint">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-faint">{hint}</p>}
    </div>
  );
}

export default function OverviewPage() {
  const { t } = useLang();
  const allowed = useCan("kpi.view");
  const ov = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("admin/stats/overview"), enabled: allowed });
  const ts = useQuery({ queryKey: ["timeseries", 30], queryFn: () => api<DayStat[]>("admin/stats/timeseries?days=30"), enabled: allowed });
  if (!allowed) return <NoAccess />;
  const o = ov.data;

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">{t.overview}</h1>
      <ErrorText error={ov.error} />
      {o && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label={t.pending} value={o.pending} tone={o.pending > 20 ? "warn" : undefined} />
          <Kpi label={t.oldestPending} value={minutes(o.oldest_pending_office_minutes, t.officeMin)}
               tone={(o.oldest_pending_office_minutes ?? 0) > 240 ? "danger" : undefined} />
          <Kpi label={t.medianReview} value={minutes(o.median_review_office_minutes_7d, t.officeMin)} />
          <Kpi label={t.openReports} value={o.open_reports} tone={o.open_reports > 0 ? "warn" : undefined} />
          <Kpi label={t.liveAds} value={o.live.toLocaleString()} />
          <Kpi label={t.newAds24h} value={o.new_ads_24h} />
          <Kpi label={t.newUsers24h} value={o.new_users_24h} hint={`${o.users.toLocaleString()} total`} />
          <Kpi label={`${t.revenue} (${new Date().toLocaleString("en", { month: "short" })})`}
               value={`Rs ${o.revenue_month_lkr.toLocaleString("en-LK")}`}
               hint={o.paid_promotions_enabled ? t.paidOn : t.paidOff} />
        </div>
      )}
      <Card title={t.last30}>
        <div className="h-72">
          {ts.data && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ts.data.map((d) => ({ ...d, day: d.date.slice(5) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--faint)" }} interval={4} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--faint)" }} width={30} />
                <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="new_ads" name="New ads" fill="var(--brand)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="approved" name="Approved" fill="var(--ok)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="new_users" name="New users" fill="var(--warn)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>
    </div>
  );
}
