"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Overview } from "@/lib/types";
import { useCan, useLang, useStaff } from "./providers";

type NavItem = {
  href: string;
  label: string;
  cap: string;
  badge?: number;
  icon: React.ReactNode;
};

function NavIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
         strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { t } = useLang();
  const path = usePathname();
  const { data: me } = useStaff();
  const [mobileOpen, setMobileOpen] = useState(false);
  const canKpi = useCan("kpi.view");
  const { data: ov, isSuccess: apiConnected } = useQuery({
    queryKey: ["overview"], queryFn: () => api<Overview>("admin/stats/overview"), enabled: canKpi, refetchInterval: 60_000,
  });

  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: t.navGroupCore,
      items: [
        { href: "/", label: t.overview, cap: "kpi.view", icon: <NavIcon d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" /> },
      ],
    },
    {
      title: t.navGroupOps,
      items: [
        { href: "/moderation", label: t.moderation, cap: "ads.moderate", badge: ov?.pending, icon: <NavIcon d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /> },
        { href: "/reports", label: t.reports, cap: "reports.manage", badge: ov?.open_reports, icon: <NavIcon d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z" /> },
        { href: "/users", label: t.users, cap: "users.view", icon: <NavIcon d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2m8-10a4 4 0 100-8 4 4 0 000 8zm14 10v-2a4 4 0 00-3-3.87m-4-12a4 4 0 010 7.75" /> },
        { href: "/payments", label: t.payments, cap: "revenue.view", icon: <NavIcon d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /> },
        { href: "/banners", label: t.banners, cap: "banners.manage", icon: <NavIcon d="M4 5a1 1 0 011-1h14a1 1 0 011 1v10a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm0 14h16" /> },
      ],
    },
    {
      title: t.navGroupAdmin,
      items: [
        { href: "/audit", label: t.audit, cap: "audit.view", icon: <NavIcon d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /> },
        { href: "/settings", label: t.settings, cap: "safety.manage", icon: <NavIcon d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /> },
        { href: "/staff", label: t.staffNav, cap: "staff.manage", icon: <NavIcon d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197" /> },
        { href: "/roles", label: t.rolesNav, cap: "staff.manage", icon: <NavIcon d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /> },
        { href: "/account", label: t.myAccount, cap: "", icon: <NavIcon d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0z" /> },
      ],
    },
  ];

  const visibleGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((n) => !n.cap || me?.capabilities.includes(n.cap)) }))
    .filter((g) => g.items.length > 0);

  const allItems = visibleGroups.flatMap((g) => g.items);
  const currentTitle = allItems.find((n) => (n.href === "/" ? path === "/" : path.startsWith(n.href)))?.label || "Admin";
  const initials = (me?.name || "A").slice(0, 2).toUpperCase();

  async function logout() {
    await fetch("/api/session", { method: "DELETE" });
    window.location.href = "/login";
  }

  const sidebarContent = (
    <div className="flex h-full flex-col text-slate-100" style={{ backgroundColor: "#111c2e" }}>
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 p-1.5 ring-1 ring-white/15">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark-white.png" alt="" className="h-full w-full object-contain" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight text-white">Miracle Ads</p>
          <p className="text-[11px] font-medium text-slate-400">Staff Console</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((n) => {
                const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    onClick={() => setMobileOpen(false)}
                    style={active ? { backgroundColor: "#0b4f8a" } : undefined}
                    className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "text-white shadow-xs ring-1 ring-white/15"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className={active ? "text-white" : "text-slate-400 group-hover:text-white"}>{n.icon}</span>
                    <span className="truncate">{n.label}</span>
                    {!!n.badge && (
                      <span
                        className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-warn text-ink"
                        }`}
                      >
                        {n.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        {me && (
          <div className="mb-2.5 flex items-center gap-2.5 rounded-lg bg-white/5 px-2.5 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ring-1 ring-white/20" style={{ backgroundColor: "#0b4f8a" }}>
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{me.name}</p>
              <p className="truncate text-[11px] text-slate-400">{me.role.replace("_", " ")}</p>
            </div>
          </div>
        )}
        <button
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
               strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4m7 14l5-5-5-5m5 5H9" />
          </svg>
          {t.logout}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-bg">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-line lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64 border-r border-line shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur-sm lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink hover:bg-muted lg:hidden"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
                   strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="text-sm font-semibold text-ink lg:text-base">{currentTitle}</span>
          </div>

          <div className="flex items-center gap-3">
            {canKpi && (
              <span className="hidden items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 py-1 text-[11px] font-medium text-faint sm:inline-flex">
                <span className={`h-2 w-2 rounded-full ${apiConnected ? "bg-ok" : "bg-warn"}`} />
                {t.liveStatus}
              </span>
            )}
            <Link
              href="/account"
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-bg px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-muted"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white">
                {initials}
              </span>
              <span className="hidden sm:inline">{me?.name || t.myAccount}</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
