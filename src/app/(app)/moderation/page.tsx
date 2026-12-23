"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, Empty, ErrorText, FlagBadge, NoAccess, StatusBadge, fmtDate, fmtPrice } from "@/components/ui";
import { ApiError, api, post } from "@/lib/api";
import type { AdminListing, Category, ReasonTpl } from "@/lib/types";

type Kind = "approve" | "reject" | "delete";
type Pending = { id: number; kind: Kind; body?: object; timer: ReturnType<typeof setTimeout>; title: string };
type Tab = "pending" | "live" | "rejected" | "sold" | "all";
const TABS: Tab[] = ["pending", "live", "rejected", "sold", "all"];
const UNDO_MS = 10_000;
const MIN_DELETE_REASON = 3; // mirrors DeleteIn in the API
const ACTION_PATH: Record<Kind, string> = { approve: "approve", reject: "reject", delete: "delete" };

function waited(iso: string | null) {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
}

function ModerationInner() {
  const { t } = useLang();
  const qc = useQueryClient();
  const allowed = useCan("ads.moderate");
  const params = useSearchParams();
  const [status, setStatus] = useState<Tab>(() => {
    const s = params.get("status") as Tab | null;
    return s && TABS.includes(s) ? s : "pending";
  });
  const [q, setQ] = useState(params.get("q") || "");
  const [search, setSearch] = useState(params.get("q") || "");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AdminListing | null>(null);
  const [lockMsg, setLockMsg] = useState("");
  const [panel, setPanel] = useState<"reject" | "delete" | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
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
      await post(`admin/listings/${p.id}/${ACTION_PATH[p.kind]}`, p.body);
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
    setSelectedId(id); setPanel(null); setNote(""); setReasonId(null); setDeleteReason(""); setLockMsg(""); setError("");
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

  function act(kind: Kind, body?: object) {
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

  function confirmDelete() {
    const reason = deleteReason.trim();
    if (reason.length < MIN_DELETE_REASON) return;
    act("delete", { reason });
  }

  // what the selected ad allows, from its own status (the "all" tab mixes statuses)
  const canApprove = !!detail && ["pending", "rejected"].includes(detail.status);
  const canReject = !!detail && ["pending", "live"].includes(detail.status);
  const canDelete = !!detail && detail.status !== "deleted";

  // --- keyboard: A approve, R reject, D delete, J/K next/prev, 1-9 pick reason, Enter confirm, Esc cancel
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.ctrlKey || e.metaKey || e.altKey) return;
      const idx = items.findIndex((x) => x.id === selectedId);
      const k = e.key.toLowerCase();
      if (k === "j" && idx < items.length - 1) select(items[idx + 1].id);
      else if (k === "k" && idx > 0) select(items[idx - 1].id);
      else if (k === "a" && canApprove && !lockMsg && !panel) act("approve");
      else if (k === "r" && canReject && !lockMsg) setPanel("reject");
      else if (k === "d" && canDelete && !lockMsg) setPanel("delete");
      else if (k === "z" && pending) undo();
      else if (k === "escape") setPanel(null);
      else if (panel === "reject" && /^[1-9]$/.test(k)) setReasonId(reasons.data?.[Number(k) - 1]?.id ?? null);
      else if (panel === "reject" && k === "enter") confirmReject();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!allowed) return <NoAccess />;

  const cat = cats.data?.find((c) => c.slug === detail?.category);
  const label = (l?: { en: string; si: string }) => l?.en ?? "";

  return (
    <div className="flex h-[calc(100vh-3rem)] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-3 text-xl font-bold">{t.moderation}</h1>
        {TABS.map((s) => (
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
          {items.length === 0 && !queue.isLoading && <Empty>{status === "pending" ? t.queueEmpty : t.noAds}</Empty>}
          {items.map((x) => (
            <li key={x.id}>
              <button onClick={() => select(x.id)}
                      className={`w-full rounded-md border p-2.5 text-left text-sm ${x.id === selectedId ? "border-brand bg-surface ring-1 ring-brand" : "border-line bg-surface hover:border-faint"}`}>
                <div className="flex items-start gap-2">
                  <span className="line-clamp-2 flex-1 font-medium">{x.title}</span>
                  <span className="shrink-0 text-xs text-faint">{waited(x.submitted_at)}</span>
                </div>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-faint">
                  {status === "all" && <StatusBadge status={x.status} />}#{x.id} · {x.category} › {x.subcategory}
                </p>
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

              {detail.video?.status === "ready" && detail.video.mp4_url && (
                <video key={detail.id} controls playsInline preload="none" src={detail.video.mp4_url} poster={detail.video.poster_url ?? undefined}
                       aria-label={t.adVideo} className="max-h-80 w-full max-w-xl rounded-md bg-black" />
              )}
              {(detail.video?.status === "queued" || detail.video?.status === "processing") && (
                <p className="rounded-md bg-warn p-2 text-sm text-ink">{t.videoPreparing}</p>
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
              {!lockMsg && canDelete && (
                <div className="sticky bottom-0 space-y-3 rounded-lg border border-line bg-surface p-3 shadow">
                  {panel === null && (
                    <div className="flex flex-wrap gap-2">
                      {canApprove && <Button variant="ok" onClick={() => act("approve")}>✓ {t.approve} <kbd className="ml-1 border-white/40">A</kbd></Button>}
                      {canReject && <Button variant="danger" onClick={() => setPanel("reject")}>✕ {detail.status === "live" ? t.takeDown : t.reject} <kbd className="ml-1 border-white/40">R</kbd></Button>}
                      <Button className="ml-auto text-danger" onClick={() => setPanel("delete")}>🗑 {t.deleteAd} <kbd className="ml-1">D</kbd></Button>
                    </div>
                  )}
                  {panel === "reject" && (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold">{t.chooseReason}</p>
                      <div className="grid gap-1 sm:grid-cols-2">
                        {reasons.data?.map((r, i) => (
                          <label key={r.id} className={`flex cursor-pointer gap-2 rounded border p-2 text-sm ${reasonId === r.id ? "border-danger bg-muted" : "border-line"}`}>
                            <input type="radio" name="reason" checked={reasonId === r.id} onChange={() => setReasonId(r.id)} />
                            <span><kbd>{i + 1}</kbd> {r.text_en}</span>
                          </label>
                        ))}
                      </div>
                      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t.note}
                             className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
                      <div className="flex gap-2">
                        <Button variant="danger" disabled={!reasonId} onClick={confirmReject}>{detail.status === "live" ? t.takeDown : t.reject} <kbd className="ml-1 border-white/40">Enter</kbd></Button>
                        <Button onClick={() => setPanel(null)}>Esc</Button>
                      </div>
                    </div>
                  )}
                  {panel === "delete" && (
                    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); confirmDelete(); }}>
                      <p className="text-sm font-semibold text-danger">🗑 {t.deleteAd}: #{detail.id}</p>
                      <p className="text-xs text-faint">{t.deleteHelp}</p>
                      <label className="block text-xs font-semibold text-faint" htmlFor="delete-reason">{t.deleteReason}</label>
                      <input id="delete-reason" autoFocus required minLength={MIN_DELETE_REASON} maxLength={300}
                             value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)}
                             className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
                      {reasons.data && reasons.data.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {reasons.data.map((r) => {
                            const text = r.text_en;
                            return <button key={r.id} type="button" onClick={() => setDeleteReason(text)}
                                           className="rounded-full border border-line px-2 py-0.5 text-xs hover:bg-muted">{text}</button>;
                          })}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Button type="submit" variant="danger" disabled={deleteReason.trim().length < MIN_DELETE_REASON}>{t.confirmDelete}</Button>
                        <Button type="button" onClick={() => setPanel(null)}>{t.cancel}</Button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </article>
          )}
        </div>
      </div>

      {pending && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-ink px-4 py-2.5 text-sm text-bg shadow-lg">
          <span>{{ approve: t.approved, reject: t.rejectedMsg, delete: t.deletedMsg }[pending.kind]}: <b>{pending.title.slice(0, 40)}</b></span>
          <button onClick={undo} className="font-bold text-warn underline">{t.undo} (Z)</button>
        </div>
      )}
    </div>
  );
}

export default function ModerationPage() {
  return <Suspense><ModerationInner /></Suspense>;
}
