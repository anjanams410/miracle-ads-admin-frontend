"use client";
import { useLang } from "./providers";

export function Button({ variant = "default", className = "", ...props }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "danger" | "ok" | "ghost" }) {
  const styles = {
    default: "border border-line bg-surface text-ink hover:bg-muted",
    primary: "bg-brand text-white hover:brightness-110",
    danger: "bg-danger text-white hover:brightness-110",
    ok: "bg-ok text-white hover:brightness-110",
    ghost: "text-ink hover:bg-muted",
  }[variant];
  return <button {...props} className={`rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${styles} ${className}`} />;
}

export function Card({ title, children, className = "" }: { title?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-line bg-surface p-4 ${className}`}>
      {title && <h2 className="mb-3 text-sm font-semibold text-faint">{title}</h2>}
      {children}
    </section>
  );
}

const FLAG_STYLE: Record<string, string> = {
  banned_word: "bg-danger text-white", blocked_phone: "bg-danger text-white", duplicate_title: "bg-warn text-ink",
  new_seller: "bg-warn text-ink", verified_seller: "bg-ok text-white",
};

export function FlagBadge({ flag }: { flag: string }) {
  const kind = flag.split(":")[0];
  const label = flag.replace("_", " ").replace(":", ": ");
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${FLAG_STYLE[kind] || "bg-muted text-ink"}`}>{label}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useLang();
  const style: Record<string, string> = {
    pending: "bg-warn text-ink", live: "bg-ok text-white", rejected: "bg-danger text-white",
    sold: "bg-muted text-faint", deleted: "bg-muted text-faint", expired: "bg-muted text-faint",
    draft: "bg-warn text-ink", scheduled: "bg-muted text-ink", off: "bg-muted text-faint",
  };
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${style[status] || "bg-muted"}`}>
    {(t as Record<string, string>)[status] || status}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-line p-8 text-center text-faint">{children}</p>;
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  return <p className="text-sm text-danger">{(error as Error).message}</p>;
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
