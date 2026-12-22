"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Overview } from "@/lib/types";
import { useCan, useLang, useStaff } from "./providers";

export function Shell({ children }: { children: React.ReactNode }) {
  const { t, lang, setLang } = useLang();
  const path = usePathname();
  const { data: me } = useStaff();
  const canKpi = useCan("kpi.view");
  const { data: ov } = useQuery({
    queryKey: ["overview"], queryFn: () => api<Overview>("admin/stats/overview"), enabled: canKpi, refetchInterval: 60_000,
  });

  const nav = [
    { href: "/", label: t.overview, cap: "kpi.view" },
    { href: "/moderation", label: t.moderation, cap: "ads.moderate", badge: ov?.pending },
    { href: "/reports", label: t.reports, cap: "reports.manage", badge: ov?.open_reports },
    { href: "/users", label: t.users, cap: "users.view" },
    { href: "/payments", label: t.payments, cap: "revenue.view" },
    { href: "/audit", label: t.audit, cap: "audit.view" },
    { href: "/settings", label: t.settings, cap: "safety.manage" },
    { href: "/staff", label: t.staffNav, cap: "staff.manage" },
    { href: "/roles", label: t.rolesNav, cap: "staff.manage" },
    { href: "/account", label: t.myAccount, cap: "" },
  ].filter((n) => !n.cap || me?.capabilities.includes(n.cap));

  async function logout() {
    await fetch("/api/session", { method: "DELETE" });
    window.location.href = "/login";
  }

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 shrink-0 flex-col border-r border-line bg-surface">
        <div className="px-4 py-4">
          <p className="text-base font-bold">Miracle Ads</p>
          <p className="text-xs text-faint">Admin</p>
        </div>
        <nav className="flex-1 space-y-0.5 px-2">
          {nav.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href}
                    className={`flex items-center rounded-md px-3 py-2 text-sm ${active ? "bg-brand text-white" : "hover:bg-muted"}`}>
                {n.label}
                {!!n.badge && <span className={`ml-auto rounded-full px-2 text-xs font-bold ${active ? "bg-white text-brand" : "bg-warn text-ink"}`}>{n.badge}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-2 border-t border-line p-3 text-xs">
          {me && <p><span className="font-semibold">{me.name}</span><br /><span className="text-faint">{me.role}</span></p>}
          <div className="flex gap-2">
            <button onClick={() => setLang(lang === "en" ? "si" : "en")} className="rounded border border-line px-2 py-1">
              {lang === "en" ? "සිංහල" : "English"}
            </button>
            <button onClick={logout} className="rounded border border-line px-2 py-1">{t.logout}</button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6">{children}</main>
    </div>
  );
}
