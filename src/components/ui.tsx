"use client";
import { useLang } from "./providers";

export function Button({
  variant = "default",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "danger" | "ok" | "ghost";
}) {
  const styles = {
    default: "border border-line bg-surface text-ink hover:bg-muted shadow-2xs",
    primary: "bg-brand text-white hover:bg-brand-2 shadow-2xs",
    danger: "bg-danger text-white hover:brightness-110 shadow-2xs",
    ok: "bg-ok text-white hover:brightness-110 shadow-2xs",
    ghost: "text-ink hover:bg-muted",
  }[variant];
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-all active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 ${styles} ${className}`}
    />
  );
}

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-line bg-surface p-5 shadow-xs ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold tracking-tight text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const FLAG_STYLE: Record<string, string> = {
  banned_word: "bg-danger-soft text-danger",
  blocked_phone: "bg-danger-soft text-danger",
  duplicate_title: "bg-warn-soft text-warn",
  new_seller: "bg-warn-soft text-warn",
  verified_seller: "bg-ok-soft text-ok",
};

export function FlagBadge({ flag }: { flag: string }) {
  const kind = flag.split(":")[0];
  const label = flag.replace("_", " ").replace(":", ": ");
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${FLAG_STYLE[kind] || "bg-muted text-ink"}`}>
      {label}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useLang();
  const style: Record<string, string> = {
    pending: "bg-warn-soft text-warn",
    live: "bg-ok-soft text-ok",
    rejected: "bg-danger-soft text-danger",
    sold: "bg-muted text-faint",
    deleted: "bg-muted text-faint",
    expired: "bg-muted text-faint",
    draft: "bg-warn-soft text-warn",
    scheduled: "bg-brand-soft text-brand",
    off: "bg-muted text-faint",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${style[status] || "bg-muted text-ink"}`}>
      {(t as Record<string, string>)[status] || status}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface/60 p-10 text-center text-sm text-faint">
      {children}
    </div>
  );
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
      {(error as Error).message}
    </div>
  );
}

export function NoAccess() {
  const { t } = useLang();
  return <Empty>{t.noAccess}</Empty>;
}

export const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

export const fmtPrice = (n: number | null) => (n === null ? "—" : "Rs " + n.toLocaleString("en-LK"));

export function minutes(m: number | null, unit: string) {
  if (m === null) return "—";
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} ${unit}`;
}
