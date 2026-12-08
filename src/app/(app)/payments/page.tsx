"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, Card, Empty, ErrorText, NoAccess, fmtDate, fmtPrice } from "@/components/ui";
import { api, post } from "@/lib/api";

type Payment = {
  id: number; listing_id: number; listing_title: string; package_name: string; amount_lkr: number; reference: string | null;
  status: string; reject_reason: string | null; receipt_no: string | null; created_at: string; decided_at: string | null;
  buyer_name: string; buyer_phone: string;
};
type Pkg = { id: number; kind: "top" | "bump"; name_en: string; name_si: string; days: number; price_lkr: number; active: boolean };
type Revenue = { month: string; total_lkr: number; entries: number; by_package: Record<string, number>;
  by_category: Record<string, number>; pending_payments: number };

const thisMonth = () => new Date().toISOString().slice(0, 7);

function SwitchCard() {
  const { t } = useLang();
  const qc = useQueryClient();
  const canEdit = useCan("staff.manage");
  const s = useQuery({ queryKey: ["promo-settings"], queryFn: () => api<{ enabled: boolean; bank_details: string }>("admin/settings/promotions") });
  const [bank, setBank] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: { enabled: boolean; bank_details: string }) => api("admin/settings/promotions", { method: "PUT", body }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["promo-settings"] }); setBank(null); },
  });
  if (!s.data) return null;
  const details = bank ?? s.data.bank_details;
  return (
    <Card title={t.paidSwitch}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`rounded px-2 py-1 text-sm font-semibold ${s.data.enabled ? "bg-ok text-white" : "bg-muted"}`}>
          {s.data.enabled ? t.paidOn : t.paidOff}</span>
        {canEdit && (
          <Button variant={s.data.enabled ? "danger" : "ok"} disabled={save.isPending}
                  onClick={() => save.mutate({ enabled: !s.data.enabled, bank_details: details })}>
            {s.data.enabled ? "Turn OFF" : "Turn ON"}</Button>
        )}
      </div>
      <label className="mt-3 block text-sm">{t.bankDetails}
        <textarea value={details} readOnly={!canEdit} onChange={(e) => setBank(e.target.value)} rows={3} maxLength={1000}
                  className="mt-1 w-full rounded-md border border-line bg-surface p-2 font-mono text-sm" />
      </label>
      {canEdit && bank !== null && (
        <Button variant="primary" className="mt-2" onClick={() => save.mutate({ enabled: s.data.enabled, bank_details: bank })}>{t.save}</Button>
      )}
      <ErrorText error={save.error} />
    </Card>
  );
}

function RevenueCard() {
  const { t } = useLang();
  const [month, setMonth] = useState(thisMonth());
  const rev = useQuery({ queryKey: ["revenue", month], queryFn: () => api<Revenue>(`admin/revenue?month=${month}`) });
  const r = rev.data;
  return (
    <Card title={t.revenue}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)}
               className="rounded-md border border-line bg-surface px-2 py-1 text-sm" />
        <a href={`/api/proxy/admin/ledger.csv?month=${month}`} className="rounded-md border border-line px-3 py-1.5 text-sm hover:bg-muted">
          ⬇ {t.downloadCsv}</a>
      </div>
      {r && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div><p className="text-xs text-faint">{t.total}</p><p className="text-2xl font-bold">{fmtPrice(r.total_lkr)}</p>
            <p className="text-xs text-faint">{r.entries} {t.entries}</p></div>
          {([[t.byPackage, r.by_package], [t.byCategory, r.by_category]] as const).map(([title, data]) => (
            <div key={title}><p className="mb-1 text-xs text-faint">{title}</p>
              <ul className="text-sm">{Object.entries(data).map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><b>{fmtPrice(v)}</b></li>)}</ul>
            </div>
          ))}
        </div>
      )}
      <ErrorText error={rev.error} />
    </Card>
  );
}

function PackagesCard() {
  const { t } = useLang();
  const qc = useQueryClient();
  const canEdit = useCan("payments.manage");
  const pkgs = useQuery({ queryKey: ["packages"], queryFn: () => api<Pkg[]>("admin/packages") });
  const empty: Omit<Pkg, "id"> = { kind: "top", name_en: "", name_si: "", days: 7, price_lkr: 0, active: true };
  const [form, setForm] = useState(empty);
  const add = useMutation({ mutationFn: () => post("admin/packages", form),
    onSuccess: () => { setForm(empty); qc.invalidateQueries({ queryKey: ["packages"] }); } });
  const edit = useMutation({ mutationFn: (p: Pkg) => api(`admin/packages/${p.id}`, { method: "PUT", body: p }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["packages"] }) });
  const cell = "rounded border border-line bg-surface px-2 py-1 text-sm";
  return (
    <Card title={t.packages}>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-faint"><tr><th>{t.kind}</th><th>English</th><th>සිංහල</th><th>{t.days}</th><th>{t.price}</th><th>{t.active}</th></tr></thead>
        <tbody>
          {pkgs.data?.map((p) => (
            <tr key={p.id} className="border-t border-line">
              <td className="py-1.5">{p.kind}</td><td>{p.name_en}</td><td>{p.name_si}</td><td>{p.kind === "top" ? p.days : "—"}</td>
              <td>{canEdit
                ? <input type="number" defaultValue={p.price_lkr} min={0} className={`${cell} w-24`}
                         onBlur={(e) => Number(e.target.value) !== p.price_lkr && edit.mutate({ ...p, price_lkr: Number(e.target.value) })} />
                : fmtPrice(p.price_lkr)}</td>
              <td><input type="checkbox" checked={p.active} disabled={!canEdit} onChange={() => edit.mutate({ ...p, active: !p.active })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {canEdit && (
        <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="mt-3 flex flex-wrap gap-2">
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "top" | "bump", days: e.target.value === "bump" ? 0 : 7 })} className={cell}>
            <option value="top">top</option><option value="bump">bump</option></select>
          <input placeholder="Name (English)" value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} className={cell} required />
          <input placeholder="නම (සිංහල)" value={form.name_si} onChange={(e) => setForm({ ...form, name_si: e.target.value })} className={cell} required />
          {form.kind === "top" && <input type="number" min={1} max={90} value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} className={`${cell} w-20`} />}
          <input type="number" min={0} placeholder={t.price} value={form.price_lkr || ""} onChange={(e) => setForm({ ...form, price_lkr: Number(e.target.value) })} className={`${cell} w-28`} required />
          <Button variant="primary" disabled={add.isPending}>{t.add}</Button>
        </form>
      )}
      <ErrorText error={add.error || edit.error} />
    </Card>
  );
}

function PaymentsQueue() {
  const { t } = useLang();
  const qc = useQueryClient();
  const [status, setStatus] = useState<"pending" | "confirmed" | "rejected">("pending");
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const list = useQuery({ queryKey: ["payments", status], queryFn: () => api<Payment[]>(`admin/payments?status=${status}`) });
  const act = useMutation({
    mutationFn: ({ id, kind, body }: { id: number; kind: "confirm" | "reject"; body?: object }) => post(`admin/payments/${id}/${kind}`, body),
    onSuccess: () => { setRejecting(null); setReason(""); qc.invalidateQueries({ queryKey: ["payments"] }); qc.invalidateQueries({ queryKey: ["revenue"] }); },
  });
  const tabs = [["pending", t.pendingPayments], ["confirmed", t.confirmed], ["rejected", t.rejectedPayments]] as const;
  return (
    <Card title={t.payments}>
      <div className="mb-3 flex gap-2">
        {tabs.map(([k, label]) => <Button key={k} variant={status === k ? "primary" : "default"} onClick={() => setStatus(k)}>{label}</Button>)}
      </div>
      <ErrorText error={list.error || act.error} />
      {list.data?.length === 0 && <Empty>{t.queueEmpty}</Empty>}
      <div className="space-y-2">
        {list.data?.map((p) => (
          <div key={p.id} className="rounded-md border border-line p-3 text-sm">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <b>{fmtPrice(p.amount_lkr)}</b><span>{p.package_name}</span>
              <span className="text-faint">#{p.listing_id} {p.listing_title}</span>
              <span className="ml-auto text-xs text-faint">{fmtDate(p.created_at)}</span>
            </div>
            <p className="text-xs text-faint">{t.buyer}: {p.buyer_name} ({p.buyer_phone}) · {t.reference}: {p.reference || "—"}
              {p.receipt_no && <> · {t.receipt}: <b>{p.receipt_no}</b></>}</p>
            {p.reject_reason && <p className="text-xs text-danger">{p.reject_reason}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <a href={`/api/proxy/admin/payments/${p.id}/slip`} target="_blank" rel="noreferrer"
                 className="rounded-md border border-line px-3 py-1.5 hover:bg-muted">🧾 {t.slip}</a>
              {status === "pending" && rejecting !== p.id && <>
                <Button variant="ok" disabled={act.isPending} onClick={() => act.mutate({ id: p.id, kind: "confirm" })}>✓ {t.confirm}</Button>
                <Button variant="danger" onClick={() => setRejecting(p.id)}>✕ {t.reject}</Button>
              </>}
              {rejecting === p.id && <>
                <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t.reason}
                       className="flex-1 rounded-md border border-line bg-surface px-2 py-1" />
                <Button variant="danger" disabled={reason.trim().length < 3} onClick={() => act.mutate({ id: p.id, kind: "reject", body: { reason } })}>{t.reject}</Button>
                <Button onClick={() => setRejecting(null)}>Esc</Button>
              </>}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function PaymentsPage() {
  const { t } = useLang();
  const canView = useCan("revenue.view");
  const canManage = useCan("payments.manage");
  if (!canView) return <NoAccess />;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t.payments}</h1>
      <SwitchCard />
      <RevenueCard />
      {canManage && <PaymentsQueue />}
      <PackagesCard />
    </div>
  );
}
