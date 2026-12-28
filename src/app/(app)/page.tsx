"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCan, useLang } from "@/components/providers";
import { Card, ErrorText, NoAccess, minutes } from "@/components/ui";
import { api } from "@/lib/api";
import type { DayStat, Overview } from "@/lib/types";

function KpiIcon({ d, tone = "brand" }: { d: string; tone?: "brand" | "ok" | "warn" | "danger" }) {
  const colors = {
    brand: "bg-brand-soft text-brand",
    ok: "bg-ok-soft text-ok",
    warn: "bg-warn-soft text-warn",
    danger: "bg-danger-soft text-danger",
  }[tone];
  return (
    <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${colors}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}
           strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5" aria-hidden="true">
        <path d={d} />
      </svg>
    </span>
  );
}

function Kpi({
  label,
  value,
  hint,
  tone,
  icon,
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "warn" | "danger" | "ok";
  icon: string;
  href?: string;
}) {
  const ring =
    tone === "danger"
      ? "border-danger/40"
      : tone === "warn"
        ? "border-warn/40"
        : "border-line";

  const body = (
    <div
      className={`group flex h-full flex-col justify-between rounded-xl border bg-surface p-4 shadow-xs transition-all ${ring} ${
        href ? "hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-sm" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-faint">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-ink">{value}</p>
        </div>
        <KpiIcon d={icon} tone={tone || "brand"} />
      </div>
      {hint && <p className="mt-2.5 truncate text-xs text-faint">{hint}</p>}
    </div>
  );

  return href ? <Link href={href} className="block">{body}</Link> : body;
}

function KpiSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-xl border border-line bg-surface p-4">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="mt-3 h-7 w-16 rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

function formatShortDay(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-xs">
      <p className="mb-1.5 font-semibold text-ink">{label ? formatShortDay(label) : ""}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-faint">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-bold tabular-nums text-ink">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { t } = useLang();
  const allowed = useCan("kpi.view");
  const canModerate = useCan("ads.moderate");
  const canReports = useCan("reports.manage");
  const canUsers = useCan("users.view");
  const canBanners = useCan("banners.manage");

  const [days, setDays] = useState<7 | 14 | 30>(30);
  const [chartType, setChartType] = useState<"area" | "bar">("area");

  const ov = useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("admin/stats/overview"), enabled: allowed });
  const ts = useQuery({
    queryKey: ["timeseries", days],
    queryFn: () => api<DayStat[]>(`admin/stats/timeseries?days=${days}`),
    enabled: allowed,
  });
  if (!allowed) return <NoAccess />;
  const o = ov.data;

  const totals = (ts.data ?? []).reduce(
    (acc, d) => ({
      new_ads: acc.new_ads + d.new_ads,
      approved: acc.approved + d.approved,
      new_users: acc.new_users + d.new_users,
    }),
    { new_ads: 0, approved: 0, new_users: 0 },
  );

  const quickLinks = [
    canModerate && { href: "/moderation", label: t.reviewModeration, badge: o?.pending },
    canReports && { href: "/reports", label: t.reviewReports, badge: o?.open_reports },
    canUsers && { href: "/users", label: t.manageUsers },
    canBanners && { href: "/banners", label: t.manageBanners },
  ].filter(Boolean) as { href: string; label: string; badge?: number }[];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{t.overview}</h1>
          <p className="mt-0.5 text-sm text-faint">{t.overviewSubtitle}</p>
        </div>
        {quickLinks.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {quickLinks.map((q) => (
              <Link
                key={q.href}
                href={q.href}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink shadow-2xs transition-colors hover:border-brand/40 hover:bg-muted"
              >
                <span>{q.label}</span>
                {!!q.badge && (
                  <span className="rounded-full bg-warn-soft px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-warn">
                    {q.badge}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>

      <ErrorText error={ov.error} />

      {ov.isLoading ? (
        <KpiSkeleton />
      ) : (
        o && (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              label={t.pending}
              value={o.pending}
              tone={o.pending > 20 ? "warn" : undefined}
              icon="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              href={canModerate ? "/moderation" : undefined}
              hint={o.pending === 0 ? "Queue is clear" : "Waiting for review"}
            />
            <Kpi
              label={t.oldestPending}
              value={minutes(o.oldest_pending_office_minutes, t.officeMin)}
              tone={(o.oldest_pending_office_minutes ?? 0) > 240 ? "danger" : undefined}
              icon="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z"
              hint="Target under 4h"
            />
            <Kpi
              label={t.medianReview}
              value={minutes(o.median_review_office_minutes_7d, t.officeMin)}
              icon="M13 10V3L4 14h7v7l9-11h-7z"
              hint="Last 7 days"
            />
            <Kpi
              label={t.openReports}
              value={o.open_reports}
              tone={o.open_reports > 0 ? "warn" : undefined}
              icon="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z"
              href={canReports ? "/reports" : undefined}
              hint={o.open_reports === 0 ? "No active reports" : "Needs attention"}
            />
            <Kpi
              label={t.liveAds}
              value={o.live.toLocaleString()}
              tone="ok"
              icon="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              hint="Published listings"
            />
            <Kpi
              label={t.newAds24h}
              value={o.new_ads_24h}
              icon="M12 4v16m8-8H4"
              hint="Submitted in last 24h"
            />
            <Kpi
              label={t.newUsers24h}
              value={o.new_users_24h}
              hint={`${o.users.toLocaleString()} total users`}
              icon="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2m8-10a4 4 0 100-8 4 4 0 000 8z"
              href={canUsers ? "/users" : undefined}
            />
            <Kpi
              label={`${t.revenue} (${new Date().toLocaleString("en", { month: "short" })})`}
              value={`Rs ${o.revenue_month_lkr.toLocaleString("en-LK")}`}
              hint={o.paid_promotions_enabled ? t.paidOn : t.paidOff}
              icon="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1"
            />
          </div>
        )
      )}

      <Card
        title={
          <div>
            <span>Activity · Last {days} days</span>
            <p className="mt-0.5 text-xs font-normal text-faint">Daily ads submitted, approved, and new user sign-ups</p>
          </div>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-line bg-bg p-0.5 text-xs font-medium">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    days === d ? "bg-surface text-ink shadow-2xs" : "text-faint hover:text-ink"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-lg border border-line bg-bg p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setChartType("area")}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  chartType === "area" ? "bg-surface text-ink shadow-2xs" : "text-faint hover:text-ink"
                }`}
              >
                Area
              </button>
              <button
                type="button"
                onClick={() => setChartType("bar")}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  chartType === "bar" ? "bg-surface text-ink shadow-2xs" : "text-faint hover:text-ink"
                }`}
              >
                Bar
              </button>
            </div>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-line bg-bg/60 px-3 py-1.5 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-brand" />
            <span className="text-faint">New ads:</span>
            <span className="font-bold tabular-nums text-ink">{totals.new_ads}</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-bg/60 px-3 py-1.5 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-ok" />
            <span className="text-faint">Approved:</span>
            <span className="font-bold tabular-nums text-ink">{totals.approved}</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-bg/60 px-3 py-1.5 text-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-warn" />
            <span className="text-faint">New users:</span>
            <span className="font-bold tabular-nums text-ink">{totals.new_users}</span>
          </div>
        </div>

        <div className="h-80 w-full">
          {ts.isLoading ? (
            <div className="h-full w-full animate-pulse rounded-lg bg-muted/50" />
          ) : (
            ts.data && (
              <ResponsiveContainer width="100%" height="100%">
                {chartType === "area" ? (
                  <AreaChart data={ts.data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradAds" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--brand)" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="var(--brand)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradApproved" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--ok)" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="var(--ok)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradUsers" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--warn)" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="var(--warn)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortDay}
                      tick={{ fontSize: 11, fill: "var(--faint)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--line)" }}
                      minTickGap={24}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "var(--faint)" }}
                      tickLine={false}
                      axisLine={false}
                      width={36}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="new_ads"
                      name="New ads"
                      stroke="var(--brand)"
                      strokeWidth={2}
                      fill="url(#gradAds)"
                      activeDot={{ r: 5 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="approved"
                      name="Approved"
                      stroke="var(--ok)"
                      strokeWidth={2}
                      fill="url(#gradApproved)"
                      activeDot={{ r: 5 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="new_users"
                      name="New users"
                      stroke="var(--warn)"
                      strokeWidth={2.2}
                      fill="url(#gradUsers)"
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                ) : (
                  <BarChart data={ts.data} barGap={3} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortDay}
                      tick={{ fontSize: 11, fill: "var(--faint)" }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--line)" }}
                      minTickGap={24}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "var(--faint)" }}
                      tickLine={false}
                      axisLine={false}
                      width={36}
                    />
                    <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.45 }} content={<ChartTooltip />} />
                    <Bar dataKey="new_ads" name="New ads" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                    <Bar dataKey="approved" name="Approved" fill="var(--ok)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                    <Bar dataKey="new_users" name="New users" fill="var(--warn)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            )
          )}
        </div>
      </Card>
    </div>
  );
}
