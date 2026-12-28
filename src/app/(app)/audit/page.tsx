"use client";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, Empty, ErrorText, NoAccess, fmtDate } from "@/components/ui";
import { api } from "@/lib/api";
import type { AuditRow } from "@/lib/types";

const ACTION_LABELS: Record<string, { label: string; tone: "ok" | "danger" | "warn" | "brand" | "neutral" }> = {
  "auth.login": { label: "Signed in", tone: "ok" },
  "auth.logout": { label: "Signed out", tone: "neutral" },
  "auth.login_failed": { label: "Failed login", tone: "danger" },
  "auth.locked": { label: "Account locked", tone: "danger" },
  "auth.password_change": { label: "Password changed", tone: "warn" },
  "auth.2fa_reset": { label: "2FA reset", tone: "warn" },
  "listing.approve": { label: "Approved ad", tone: "ok" },
  "listing.reject": { label: "Rejected ad", tone: "danger" },
  "listing.delete": { label: "Deleted ad", tone: "danger" },
  "listing.take_down": { label: "Took down ad", tone: "warn" },
  "user.block": { label: "Blocked user", tone: "danger" },
  "user.unblock": { label: "Unblocked user", tone: "ok" },
  "user.verify": { label: "Verified user", tone: "ok" },
  "user.unverify": { label: "Unverified user", tone: "warn" },
  "user.role": { label: "Changed role", tone: "brand" },
  "user.delete": { label: "Deleted account", tone: "danger" },
  "banner.create": { label: "Created banner", tone: "ok" },
  "banner.edit": { label: "Updated banner", tone: "brand" },
  "banner.delete": { label: "Deleted banner", tone: "danger" },
  "payment.confirm": { label: "Confirmed payment", tone: "ok" },
  "payment.reject": { label: "Rejected payment", tone: "danger" },
  "report.resolve": { label: "Resolved report", tone: "ok" },
  "staff.create": { label: "Added staff", tone: "ok" },
  "role.create": { label: "Created role", tone: "ok" },
  "role.update": { label: "Updated role", tone: "brand" },
  "role.delete": { label: "Deleted role", tone: "danger" },
};

const TONE_CLASS = {
  ok: "bg-ok-soft text-ok",
  danger: "bg-danger-soft text-danger",
  warn: "bg-warn-soft text-warn",
  brand: "bg-brand-soft text-brand",
  neutral: "bg-muted text-faint",
};

function ActionBadge({ action }: { action: string }) {
  const mapped = ACTION_LABELS[action];
  const isDanger = action.includes("fail") || action.includes("locked") || action.includes("delete") || action.includes("reject") || action.includes("block");
  const tone = mapped?.tone ?? (isDanger ? "danger" : "neutral");
  const label = mapped?.label ?? action.replace(".", " · ").replace(/_/g, " ");
  return (
    <div className="space-y-0.5">
      <span title={action} className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TONE_CLASS[tone]}`}>
        {label}
      </span>
      {mapped && <p className="px-0.5 font-mono text-[10px] text-faint">{action}</p>}
    </div>
  );
}

function humanKey(key: string) {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  return s.length > 48 ? `${s.slice(0, 45)}…` : s;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function summarizeDetails(details: Record<string, unknown>): { chips: { label: string; value: string; tone?: "warn" | "neutral" }[]; hasRaw: boolean } {
  const keys = Object.keys(details);
  if (keys.length === 0) return { chips: [], hasRaw: false };

  // Handle before/after diffs (e.g. banner.edit, settings updates)
  if (isRecord(details.before) && isRecord(details.after)) {
    const before = details.before;
    const after = details.after;
    const allKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    const diffs = allKeys.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
    if (diffs.length === 0) {
      return { chips: [{ label: "Status", value: "No fields changed", tone: "neutral" }], hasRaw: true };
    }
    return {
      chips: diffs.slice(0, 4).map((k) => ({
        label: humanKey(k),
        value: `${formatVal(before[k])} → ${formatVal(after[k])}`,
      })),
      hasRaw: true,
    };
  }

  const chips: { label: string; value: string; tone?: "warn" | "neutral" }[] = [];
  for (const [k, v] of Object.entries(details)) {
    if (k === "without_2fa") {
      if (v === true) chips.push({ label: "2FA", value: "Signed in without 2FA", tone: "warn" });
      continue;
    }
    chips.push({ label: humanKey(k), value: formatVal(v) });
  }
  return { chips: chips.slice(0, 4), hasRaw: keys.length > 2 || chips.some((c) => c.value.endsWith("…")) };
}

export default function AuditPage() {
  const { t } = useLang();
  const allowed = useCan("audit.view");
  const [action, setAction] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const rows = useQuery({
    queryKey: ["audit", filter, page],
    queryFn: () => api<AuditRow[]>(`admin/audit?page=${page}${filter ? `&action=${encodeURIComponent(filter)}` : ""}`),
    enabled: allowed,
  });
  if (!allowed) return <NoAccess />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{t.audit}</h1>
          <p className="mt-0.5 text-sm text-faint">Track staff sign-ins, moderation decisions, and system changes.</p>
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); setPage(1); setFilter(action.trim()); }}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="relative">
            <input
              value={action}
              onChange={(e) => setAction(e.target.value)}
              placeholder={t.filterAction}
              className="w-64 rounded-lg border border-line bg-surface px-3 py-2 pr-8 text-sm text-ink placeholder:text-faint/70"
            />
            {action && (
              <button
                type="button"
                aria-label="Clear filter"
                onClick={() => { setAction(""); setFilter(""); setPage(1); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-faint hover:text-ink"
              >
                ×
              </button>
            )}
          </div>
          <Button variant="primary">{t.search}</Button>
        </form>
      </div>

      <ErrorText error={rows.error} />

      <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-xs">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-muted/70 text-left text-xs font-semibold text-faint">
            <tr>
              <th className="px-4 py-3">{t.when}</th>
              <th className="px-4 py-3">{t.who}</th>
              <th className="px-4 py-3">{t.action}</th>
              <th className="px-4 py-3">{t.target}</th>
              <th className="px-4 py-3">{t.details}</th>
              <th className="px-4 py-3">{t.ip}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.data?.map((r) => {
              const { chips, hasRaw } = summarizeDetails(r.details);
              const isOpen = expandedId === r.id;
              return (
                <Fragment key={r.id}>
                  <tr className="align-middle transition-colors hover:bg-muted/35">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-faint tabular-nums">{fmtDate(r.created_at)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-ink">{r.actor || "System"}</td>
                    <td className="whitespace-nowrap px-4 py-3"><ActionBadge action={r.action} /></td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {r.target_type ? (
                        <span className="inline-flex items-center rounded-md border border-line bg-bg px-2 py-0.5 text-xs font-medium text-ink">
                          {humanKey(r.target_type)} #{r.target_id ?? ""}
                        </span>
                      ) : (
                        <span className="text-xs text-faint">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {chips.length === 0 && <span className="text-xs text-faint">—</span>}
                        {chips.map((c, idx) => (
                          <span
                            key={idx}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs ${
                              c.tone === "warn"
                                ? "bg-warn-soft text-warn font-medium"
                                : "bg-muted text-ink"
                            }`}
                          >
                            <span className="text-faint">{c.label}:</span>
                            <span className="font-medium">{c.value}</span>
                          </span>
                        ))}
                        {hasRaw && (
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : r.id)}
                            className="ml-1 text-xs font-medium text-brand hover:underline"
                          >
                            {isOpen ? "Hide raw" : "View details"}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-faint">{r.ip || "—"}</td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-bg/70">
                      <td colSpan={6} className="px-4 py-3">
                        <pre className="max-h-64 overflow-auto rounded-lg border border-line bg-surface p-3 font-mono text-xs text-ink">
                          {JSON.stringify(r.details, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {!rows.isLoading && rows.data?.length === 0 && (
          <div className="p-6">
            <Empty>No audit log entries match this filter.</Empty>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button disabled={page === 1} onClick={() => setPage(page - 1)}>← Previous</Button>
        <span className="px-2 text-xs font-medium text-faint">Page {page}</span>
        <Button disabled={(rows.data?.length ?? 0) < 100} onClick={() => setPage(page + 1)}>Next →</Button>
      </div>
    </div>
  );
}
