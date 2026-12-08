"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, Empty, ErrorText, FlagBadge, NoAccess, StatusBadge, fmtDate, fmtPrice } from "@/components/ui";
import { ApiError, api, post } from "@/lib/api";
import type { AdminListing, Category, ReasonTpl } from "@/lib/types";

type Pending = { id: number; kind: "approve" | "reject"; body?: object; timer: ReturnType<typeof setTimeout>; title: string };
const UNDO_MS = 10_000;

function waited(iso: string | null) {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
}

function ModerationInner() {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const allowed = useCan("ads.moderate");
  const params = useSearchParams();
  const [status, setStatus] = useState<"pending" | "live">(params.get("status") === "live" ? "live" : "pending");
  const [q, setQ] = useState(params.get("q") || "");
  const [search, setSearch] = useState(params.get("q") || "");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AdminListing | null>(null);
  const [lockMsg, setLockMsg] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reasonId, setReasonId] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState("");
  const pendingRef = useRef<Pending | null>(null);
  pendingRef.current = pending;

  const queue = useQuery({
    queryKey: ["queue", status, search],
    queryFn: () => api<AdminListing[]>(`admin/listings?status=${status}${search ? `&q=${encodeURIComponent(search)}` : ""}`),
    enabled: allowed, refetchInterval: 30_000,
  });
  const reasons = useQuery({ queryKey: ["reasons"], queryFn: () => api<ReasonTpl[]>("admin/reject-reasons"), enabled: allowed });
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api<Category[]>("meta/categories"), staleTime: 3600_000 });

  const items = useMemo(() => (queue.data || []).filter((x) => !hidden.has(x.id)), [queue.data, hidden]);

  // --- send an action now (after the undo window, or when flushed)
  const send = useCallback(async (p: Pending) => {
    try {
      if (p.kind === "approve") await post(`admin/listings/${p.id}/approve`);
      else await post(`admin/listings/${p.id}/reject`, p.body);
    } catch (e) {
      setError(`#${p.id}: ${(e as Error).message}`);
      setHidden((h) => { const n = new Set(h); n.delete(p.id); return n; });
    } finally {
      qc.invalidateQueries({ queryKey: ["queue"] });
      qc.invalidateQueries({ queryKey: ["overview"] });
    }
  }, [qc]);

  const flush = useCallback(() => {
    const p = pendingRef.current;
    if (p) { clearTimeout(p.timer); send(p); setPending(null); }
  }, [send]);

  useEffect(() => () => flush(), [flush]); // leaving the page sends the queued action
  useEffect(() => {
    const onUnload = () => flush();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [flush]);

  // --- select = claim (5-minute lock)
  const select = useCallback(async (id: number | null) => {
    setSelectedId(id); setRejecting(false); setNote(""); setReasonId(null); setLockMsg(""); setError("");
    if (id === null) { setDetail(null); return; }
    const fromList = (queue.data || []).find((x) => x.id === id) || null;
    setDetail(fromList);
    try {
      setDetail(await post<AdminListing>(`admin/listings/${id}/claim`));
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setLockMsg(e.message);
      else setError((e as Error).message);
    }
  }, [queue.data]);

  // auto-select first item
  useEffect(() => {
    if (!items.length) { if (selectedId !== null) select(null); return; }
    if (selectedId === null || !items.some((x) => x.id === selectedId)) select(items[0].id);
  }, [items, selectedId, select]);

  function act(kind: "approve" | "reject", body?: object) {
    if (!detail) return;
    flush();
    const id = detail.id;
    const idx = items.findIndex((x) => x.id === id);
    const nextItem = items[idx + 1] || items[idx - 1] || null;
    const p: Pending = { id, kind, body, title: detail.title, timer: setTimeout(() => { send(p); setPending(null); }, UNDO_MS) };
    setPending(p);
    setHidden((h) => new Set(h).add(id));
    select(nextItem ? nextItem.id : null);
  }

  function undo() {
    const p = pendingRef.current;
    if (!p) return;
    clearTimeout(p.timer);
    setPending(null);
    setHidden((h) => { const n = new Set(h); n.delete(p.id); return n; });
    select(p.id);
  }

  function confirmReject() {
    if (!reasonId) return;
    act("reject", { reason_id: reasonId, note: note.trim() || null });
  }

  // --- keyboard: A approve, R reject, J/K next/prev, 1-9 pick reason, Enter confirm, Esc cancel
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.ctrlKey || e.metaKey || e.altKey) return;
      const idx = items.findIndex((x) => x.id === selectedId);
      const k = e.key.toLowerCase();
      if (k === "j" && idx < items.length - 1) select(items[idx + 1].id);
      else if (k === "k" && idx > 0) select(items[idx - 1].id);
      else if (k === "a" && detail && status === "pending" && !lockMsg && !rejecting) act("approve");
      else if (k === "r" && detail && !lockMsg) setRejecting(true);
      else if (k === "z" && pending) undo();
      else if (k === "escape") setRejecting(false);
      else if (rejecting && /^[1-9]$/.test(k)) setReasonId(reasons.data?.[Number(k) - 1]?.id ?? null);
      else if (rejecting && k === "enter") confirmReject();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!allowed) return <NoAccess />;

  const cat = cats.data?.find((c) => c.slug === detail?.category);
  const label = (l?: { en: string; si: string }) => (l ? l[lang] || l.en : "");

  return (
    <div className="flex h-[calc(100vh-3rem)] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-3 text-xl font-bold">{t.moderation}</h1>
        {(["pending", "live"] as const).map((s) => (
          <Button key={s} variant={status === s ? "primary" : "default"} onClick={() => { flush(); setStatus(s); setSelectedId(null); }}>
            {t[s]}
          </Button>
        ))}
        <form onSubmit={(e) => { e.preventDefault(); setSearch(q); }} className="ml-2 flex gap-1">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${t.search}: ID / phone / text`}
                 className="w-64 rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
        </form>
        <span className="ml-auto text-xs text-faint">{t.keys} · Z {t.undo}</span>
      </div>
      <ErrorText error={queue.error} />
      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="flex min-h-0 flex-1 gap-4">
        {/* queue */}
        <ul className="w-80 shrink-0 space-y-1.5 overflow-y-auto pr-1">
          {items.length === 0 && !queue.isLoading && <Empty>{t.queueEmpty}</Empty>}
          {items.map((x) => (
            <li key={x.id}>
              <button onClick={() => select(x.id)}
                      className={`w-full rounded-md border p-2.5 text-left text-sm ${x.id === selectedId ? "border-brand bg-surface ring-1 ring-brand" : "border-line bg-surface hover:border-faint"}`}>
                <div className="flex items-start gap-2">
                  <span className="line-clamp-2 flex-1 font-medium">{x.title}</span>
                  <span className="shrink-0 text-xs text-faint">{waited(x.submitted_at)}</span>
                </div>
                <p className="mt-0.5 text-xs text-faint">#{x.id} · {x.category} › {x.subcategory}</p>
                {(x.flags.length > 0 || x.claimed_by) && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {x.flags.map((f) => <FlagBadge key={f} flag={f} />)}
                    {x.claimed_by && <span className="text-[11px] text-faint">👁 {x.claimed_by}</span>}
                  </div>
                )}
              </button>
            </li>
          ))}
        </ul>

        {/* detail */}
        <div className="min-w-0 flex-1 overflow-y-auto">
          {detail && (
            <article className="space-y-4">
              {lockMsg && <p className="rounded-md bg-warn p-2 text-sm text-ink">🔒 {lockMsg}</p>}
              <header className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold">{detail.title}</h2>
                  <p className="text-sm text-faint">
                    #{detail.id} · {label(cat?.label)} › {label(cat?.subcategories.find((s) => s.slug === detail.subcategory)?.label)} ·{" "}
                    {detail.district}{detail.city ? `, ${detail.city}` : ""} · {fmtDate(detail.submitted_at)}
                  </p>
                </div>
                <StatusBadge status={detail.status} />
                <p className="text-lg font-bold text-brand">{fmtPrice(detail.price)}</p>
              </header>

              {detail.flags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-faint">{t.flags}:</span>
                  {detail.flags.map((f) => <FlagBadge key={f} flag={f} />)}
                </div>
              )}

              {detail.images.length > 0 && (
                <div className="flex gap-2 overflow-x-auto">
                  {detail.images.map((img) => (
                    <a key={img.id} href={img.url} target="_blank" rel="noreferrer" className="shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.thumb_url} alt="" className="h-36 rounded-md object-cover" />
                    </a>
                  ))}
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
                <div className="space-y-4">
                  <section className="rounded-lg border border-line bg-surface p-3">
                    <h3 className="mb-2 text-xs font-semibold text-faint">{t.details}</h3>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3">
                      {Object.entries(detail.attributes).map(([k, v]) => {
                        const f = cat?.fields.find((x) => x.key === k);
                        const shown = f?.options ? label(f.options.find((o) => o.value === v)?.label) || String(v) : String(v);
                        return <div key={k}><dt className="text-xs text-faint">{label(f?.label) || k}</dt><dd className="font-medium">{shown}</dd></div>;
                      })}
                    </dl>
                  </section>
                  <section className="rounded-lg border border-line bg-surface p-3">
                    <h3 className="mb-2 text-xs font-semibold text-faint">{t.description}</h3>
                    <p className="whitespace-pre-line text-sm">{detail.description}</p>
                  </section>
                </div>
                <aside className="space-y-2 rounded-lg border border-line bg-surface p-3 text-sm">
                  <h3 className="text-xs font-semibold text-faint">{t.seller}</h3>
                  <a href={`/users/${detail.seller.id}`} className="font-semibold text-brand hover:underline">{detail.seller.name}</a>
                  <p className="text-faint">{detail.seller_phone}{detail.contact_phone !== detail.seller_phone && ` · ad: ${detail.contact_phone}`}</p>
                  <ul className="space-y-0.5 text-xs">
                    <li>{detail.seller_stats.total_ads} {t.sellerAds} · {detail.seller_stats.rejected_ads} {t.sellerRejected}</li>
                    <li className={detail.seller_stats.reports_against ? "font-semibold text-danger" : ""}>
                      {detail.seller_stats.reports_against} {t.sellerReports}</li>
                    <li>{detail.seller_stats.account_age_days} {t.accountAge}</li>
                    {detail.seller_stats.is_verified && <li className="font-semibold text-ok">✓ {t.verified}</li>}
                  </ul>
                </aside>
              </div>

              {/* actions */}
              {!lockMsg && (
                <div className="sticky bottom-0 space-y-3 rounded-lg border border-line bg-surface p-3 shadow">
                  {!rejecting ? (
                    <div className="flex gap-2">
                      {status === "pending" && <Button variant="ok" onClick={() => act("approve")}>✓ {t.approve} <kbd className="ml-1 border-white/40">A</kbd></Button>}
                      <Button variant="danger" onClick={() => setRejecting(true)}>✕ {status === "live" ? t.takeDown : t.reject} <kbd className="ml-1 border-white/40">R</kbd></Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold">{t.chooseReason}</p>
                      <div className="grid gap-1 sm:grid-cols-2">
                        {reasons.data?.map((r, i) => (
                          <label key={r.id} className={`flex cursor-pointer gap-2 rounded border p-2 text-sm ${reasonId === r.id ? "border-danger bg-muted" : "border-line"}`}>
                            <input type="radio" name="reason" checked={reasonId === r.id} onChange={() => setReasonId(r.id)} />
                            <span><kbd>{i + 1}</kbd> {lang === "si" ? r.text_si : r.text_en}</span>
                          </label>
                        ))}
                      </div>
                      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t.note}
                             className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
                      <div className="flex gap-2">
                        <Button variant="danger" disabled={!reasonId} onClick={confirmReject}>{status === "live" ? t.takeDown : t.reject} <kbd className="ml-1 border-white/40">Enter</kbd></Button>
                        <Button onClick={() => setRejecting(false)}>Esc</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          )}
        </div>
      </div>

      {pending && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-ink px-4 py-2.5 text-sm text-bg shadow-lg">
          <span>{pending.kind === "approve" ? t.approved : t.rejectedMsg}: <b>{pending.title.slice(0, 40)}</b></span>
          <button onClick={undo} className="font-bold text-warn underline">{t.undo} (Z)</button>
        </div>
      )}
    </div>
  );
}

export default function ModerationPage() {
  return <Suspense><ModerationInner /></Suspense>;
}
