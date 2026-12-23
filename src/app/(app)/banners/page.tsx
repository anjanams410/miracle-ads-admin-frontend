"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useCan, useLang } from "@/components/providers";
import { Card, Empty, ErrorText, NoAccess, StatusBadge, fmtDate } from "@/components/ui";
import { api } from "@/lib/api";
import type { Banner, BannerMeta } from "@/lib/types";

/** Click rate as a percentage, or "—" before anyone has seen the banner. */
const ctr = (b: Pick<Banner, "clicks" | "impressions">) =>
  b.impressions ? `${((b.clicks / b.impressions) * 100).toFixed(1)}%` : "—";

export default function BannersPage() {
  const { t } = useLang();
  const canManage = useCan("banners.manage");
  const list = useQuery({ queryKey: ["banners"], queryFn: () => api<Banner[]>("admin/banners"), enabled: canManage });
  const meta = useQuery({ queryKey: ["banner-meta"], queryFn: () => api<BannerMeta>("admin/banners/meta"),
                          enabled: canManage, staleTime: 3600_000 });
  if (!canManage) return <NoAccess />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{t.banners}</h1>
        <Link href="/banners/new" className="rounded-md bg-brand px-3 py-1.5 text-sm font-medium text-white hover:brightness-110">
          + {t.newBanner}</Link>
      </div>
      <ErrorText error={list.error} />
      {list.data?.length === 0 && <Empty>{t.noBanners}</Empty>}
      {!!list.data?.length && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-faint">
                <tr><th className="py-1.5">{t.preview}</th><th>{t.bannerName}</th><th>{t.slot}</th><th>Status</th>
                  <th>{t.startsAt}</th><th>{t.endsAt}</th><th className="text-right">{t.impressions}</th>
                  <th className="text-right">{t.clicks}</th><th className="text-right">{t.ctr}</th></tr>
              </thead>
              <tbody>
                {list.data.map((b) => (
                  <tr key={b.id} className="border-t border-line align-middle">
                    <td className="py-2 pr-3">
                      {b.images.desktop
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={b.images.desktop} alt="" className="h-8 w-48 rounded object-cover" />
                        : <span className="block h-8 w-48 rounded bg-muted" />}
                    </td>
                    <td><Link href={`/banners/${b.id}`} className="font-medium text-link hover:underline">{b.name}</Link>
                      {b.advertiser && <p className="text-xs text-faint">{b.advertiser}</p>}</td>
                    <td className="text-xs">{meta.data?.slots[b.slot] ?? b.slot}
                      {b.category && <p className="text-faint">{b.category}{b.subcategory ? ` › ${b.subcategory}` : ""}</p>}</td>
                    <td><StatusBadge status={b.status} /></td>
                    <td className="text-xs">{fmtDate(b.starts_at)}</td>
                    <td className="text-xs">{fmtDate(b.ends_at)}</td>
                    <td className="text-right tabular-nums">{b.impressions.toLocaleString("en-LK")}</td>
                    <td className="text-right tabular-nums">{b.clicks.toLocaleString("en-LK")}</td>
                    <td className="text-right tabular-nums">{ctr(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
