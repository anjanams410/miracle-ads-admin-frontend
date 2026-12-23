"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, Card, ErrorText, NoAccess, StatusBadge } from "@/components/ui";
import { api, del, post, put, upload } from "@/lib/api";
import type { Banner, BannerInput, BannerKind, BannerMeta, Category } from "@/lib/types";

const EMPTY: BannerInput = {
  name: "", advertiser: "", slot: "search_top", category: null, subcategory: null, link_url: "/promote",
  alt_en: "", alt_si: "", starts_at: null, ends_at: null, active: true, priority: 0,
};
const KINDS: BannerKind[] = ["desktop", "mobile", "desktop_si", "mobile_si"];
const REQUIRED: BannerKind[] = ["desktop", "mobile"];

/** ISO (UTC) <-> the value a datetime-local input shows in the staff member's own time zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

function toInput(b: Banner): BannerInput {
  const { name, advertiser, slot, category, subcategory, link_url, alt_en, alt_si, starts_at, ends_at, active, priority } = b;
  return { name, advertiser, slot, category, subcategory, link_url, alt_en, alt_si, starts_at, ends_at, active, priority };
}

/** How the banner looks on the website: "Sponsored" label + image at the real shape. */
function Preview({ banner, meta }: { banner: Banner; meta: BannerMeta }) {
  const { t } = useLang();
  const [view, setView] = useState<"desktop" | "mobile">("desktop");
  const [si, setSi] = useState(false);
  const kind = (si && banner.images[`${view}_si`] ? `${view}_si` : view) as BannerKind;
  const [w, h] = meta.sizes[view];
  const src = banner.images[kind];
  return (
    <Card title={t.preview}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button variant={view === "desktop" ? "primary" : "default"} onClick={() => setView("desktop")}>{t.desktopView}</Button>
        <Button variant={view === "mobile" ? "primary" : "default"} onClick={() => setView("mobile")}>{t.mobileView}</Button>
        <label className="ml-2 flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={si} onChange={(e) => setSi(e.target.checked)} />සිංහල
        </label>
      </div>
      <div className={`rounded-lg bg-muted p-3 ${view === "mobile" ? "max-w-[360px]" : ""}`}>
        <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-faint">{si ? "අනුග්‍රහය" : t.sponsored}</p>
        {src
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={src} alt={si ? banner.alt_si : banner.alt_en} width={w} height={h} className="h-auto w-full rounded-md" />
          : <div style={{ aspectRatio: `${w} / ${h}` }} className="flex w-full items-center justify-center rounded-md border border-dashed border-line text-sm text-faint">
              {w}×{h}</div>}
      </div>
    </Card>
  );
}

function Images({ banner, meta }: { banner: Banner; meta: BannerMeta }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const done = (b: Banner) => { qc.setQueryData(["banner", String(b.id)], b); qc.invalidateQueries({ queryKey: ["banners"] }); };
  const send = useMutation({ mutationFn: ({ kind, file }: { kind: BannerKind; file: File }) =>
    upload<Banner>(`admin/banners/${banner.id}/images/${kind}`, file), onSuccess: done });
  const remove = useMutation({ mutationFn: (kind: BannerKind) => del<Banner>(`admin/banners/${banner.id}/images/${kind}`),
    onSuccess: done });
  return (
    <Card title={t.bannerImages}>
      <div className="grid gap-4 sm:grid-cols-2">
        {KINDS.map((kind) => {
          const [w, h] = meta.sizes[meta.kinds[kind]];
          const src = banner.images[kind];
          return (
            <div key={kind} className="space-y-1.5">
              <p className="text-sm font-medium">{kind.startsWith("desktop") ? t.desktopView : t.mobileView}
                {kind.endsWith("_si") ? " (සිංහල)" : ""}{" "}
                <span className={`text-xs ${REQUIRED.includes(kind) && !src ? "text-danger" : "text-faint"}`}>
                  · {REQUIRED.includes(kind) ? t.imageNeeded : t.imageOptional}</span></p>
              {src
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={src} alt="" className="w-full rounded border border-line" />
                : <div style={{ aspectRatio: `${w} / ${h}` }} className="w-full rounded border border-dashed border-line bg-muted" />}
              <p className="text-xs text-faint">{t.sizeHint.replace("{w}", String(w)).replace("{h}", String(h))}</p>
              <div className="flex gap-2">
                <label className="cursor-pointer rounded-md border border-line px-3 py-1.5 text-sm hover:bg-muted">
                  {src ? t.replaceImage : t.uploadImage}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={send.isPending}
                         onChange={(e) => { const f = e.target.files?.[0]; if (f) send.mutate({ kind, file: f }); e.target.value = ""; }} />
                </label>
                {src && <Button variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(kind)}>{t.removeImage}</Button>}
              </div>
            </div>
          );
        })}
      </div>
      <ErrorText error={send.error || remove.error} />
    </Card>
  );
}

export default function BannerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const { t } = useLang();
  const router = useRouter();
  const qc = useQueryClient();
  const canManage = useCan("banners.manage");
  const banner = useQuery({ queryKey: ["banner", id], queryFn: () => api<Banner>(`admin/banners/${id}`), enabled: canManage && !isNew });
  const meta = useQuery({ queryKey: ["banner-meta"], queryFn: () => api<BannerMeta>("admin/banners/meta"), enabled: canManage, staleTime: 3600_000 });
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api<Category[]>("meta/categories"), staleTime: 3600_000 });
  const [form, setForm] = useState<BannerInput>(EMPTY);
  const [savedMsg, setSavedMsg] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => { if (banner.data) setForm(toInput(banner.data)); }, [banner.data]);

  const save = useMutation({
    mutationFn: () => (isNew ? post<Banner>("admin/banners", form) : put<Banner>(`admin/banners/${id}`, form)),
    onSuccess: (b) => {
      qc.setQueryData(["banner", String(b.id)], b);
      qc.invalidateQueries({ queryKey: ["banners"] });
      setSavedMsg(true);
      if (isNew) router.replace(`/banners/${b.id}`);
    },
  });
  const remove = useMutation({
    mutationFn: () => del(`admin/banners/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["banners"] }); router.replace("/banners"); },
  });

  if (!canManage) return <NoAccess />;
  const set = <K extends keyof BannerInput>(k: K, v: BannerInput[K]) => { setForm((f) => ({ ...f, [k]: v })); setSavedMsg(false); };
  const cat = cats.data?.find((c) => c.slug === form.category);
  const field = "mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm";
  const lbl = "block text-sm font-medium";
  return (
    <div className="space-y-4">
      <Link href="/banners" className="text-sm text-link hover:underline">‹ {t.banners}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">{isNew ? t.newBanner : t.editBanner}</h1>
        {banner.data && <StatusBadge status={banner.data.status} />}
        {banner.data && <span className="text-sm text-faint">{t.impressions}: {banner.data.impressions} · {t.clicks}: {banner.data.clicks}</span>}
      </div>
      <ErrorText error={banner.error} />

      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={lbl}>{t.bannerName}
              <input className={field} required minLength={2} maxLength={80} value={form.name} onChange={(e) => set("name", e.target.value)} /></label>
            <label className={lbl}>{t.advertiser}
              <input className={field} maxLength={80} value={form.advertiser} onChange={(e) => set("advertiser", e.target.value)} /></label>
            <label className={lbl}>{t.slot}
              <select className={field} value={form.slot} onChange={(e) => set("slot", e.target.value)}>
                {Object.entries(meta.data?.slots ?? {}).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select></label>
            <div className="grid grid-cols-2 gap-2">
              <label className={lbl}>Category
                <select className={field} value={form.category ?? ""}
                        onChange={(e) => setForm((f) => ({ ...f, category: e.target.value || null, subcategory: null }))}>
                  <option value="">{t.everywhere}</option>
                  {cats.data?.map((c) => <option key={c.slug} value={c.slug}>{c.label.en}</option>)}
                </select></label>
              <label className={lbl}>Subcategory
                <select className={field} value={form.subcategory ?? ""} disabled={!cat}
                        onChange={(e) => set("subcategory", e.target.value || null)}>
                  <option value="">{t.allSubcategories}</option>
                  {cat?.subcategories.map((s) => <option key={s.slug} value={s.slug}>{s.label.en}</option>)}
                </select></label>
            </div>
            <label className={`${lbl} sm:col-span-2`}>{t.link}
              <input className={field} required maxLength={500} value={form.link_url} onChange={(e) => set("link_url", e.target.value)} />
              <span className="mt-1 block text-xs font-normal text-faint">{t.linkHelp}</span></label>
            <label className={lbl}>{t.altEn}
              <input className={field} required minLength={3} maxLength={160} value={form.alt_en} onChange={(e) => set("alt_en", e.target.value)} /></label>
            <label className={lbl}>{t.altSi}
              <input className={field} required minLength={3} maxLength={160} value={form.alt_si} onChange={(e) => set("alt_si", e.target.value)} /></label>
            <p className="text-xs text-faint sm:col-span-2">{t.altHelp}</p>
            <label className={lbl}>{t.startsAt}
              <input type="datetime-local" className={field} value={toLocalInput(form.starts_at)}
                     onChange={(e) => set("starts_at", fromLocalInput(e.target.value))} /></label>
            <label className={lbl}>{t.endsAt}
              <input type="datetime-local" className={field} value={toLocalInput(form.ends_at)}
                     onChange={(e) => set("ends_at", fromLocalInput(e.target.value))} /></label>
            <label className={lbl}>{t.priority}
              <input type="number" min={0} max={100} className={field} value={form.priority}
                     onChange={(e) => set("priority", Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
              <span className="mt-1 block text-xs font-normal text-faint">{t.priorityHelp}</span></label>
            <label className="flex items-center gap-2 self-start pt-6 text-sm font-medium">
              <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} />{t.active}</label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="primary" disabled={save.isPending}>{t.save}</Button>
            {savedMsg && <span role="status" className="text-sm text-ok">{t.saved}</span>}
            <ErrorText error={save.error} />
          </div>
        </Card>
      </form>

      {isNew && <p className="text-sm text-faint">{t.saveFirst}</p>}
      {banner.data && meta.data && <Images banner={banner.data} meta={meta.data} />}
      {banner.data && meta.data && <Preview banner={banner.data} meta={meta.data} />}

      {banner.data && (
        <Card title={t.deleteBanner}>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="danger" disabled={remove.isPending}
                    onClick={() => (confirmDelete ? remove.mutate() : setConfirmDelete(true))}>{t.deleteBanner}</Button>
            {confirmDelete && <span className="text-sm text-danger">{t.confirmDeleteBanner}</span>}
          </div>
          <ErrorText error={remove.error} />
        </Card>
      )}
    </div>
  );
}
