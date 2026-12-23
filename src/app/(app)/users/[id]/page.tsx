"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { use, useState } from "react";
import { useCan, useLang, useStaff } from "@/components/providers";
import { Button, Card, ErrorText, NoAccess, StatusBadge, fmtDate, fmtPrice } from "@/components/ui";
import { api, post } from "@/lib/api";
import type { Role, UserDetail } from "@/lib/types";

export default function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useLang();
  const qc = useQueryClient();
  const { data: me } = useStaff();
  const canView = useCan("users.view");
  const canManage = useCan("users.manage");
  const canDelete = useCan("users.delete");
  const canStaff = useCan("staff.manage");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [role, setRole] = useState("");
  const [delReason, setDelReason] = useState("");
  const [confirmWord, setConfirmWord] = useState("");

  const user = useQuery({ queryKey: ["user", id], queryFn: () => api<UserDetail>(`admin/users/${id}`), enabled: canView });
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api<Role[]>("admin/roles"), enabled: canStaff });
  // only roles this staff member may give (the API enforces the same rule)
  const mine = new Set(me?.capabilities ?? []);
  const grantable = (roles.data ?? []).filter((r) => me?.role === "super_admin" || (!r.locked && r.capabilities.every((c) => mine.has(c))));
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: object }) => post(`admin/users/${id}/${path}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["user", id] }); qc.invalidateQueries({ queryKey: ["users"] }); setNote(""); setReason(""); },
  });
  if (!canView) return <NoAccess />;
  const u = user.data;
  if (!u) return <ErrorText error={user.error} />;
  const self = me?.id === u.id;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-bold">{u.name}</h1>
        {!u.deleted && <span className="text-faint tabular-nums">{u.phone}</span>}
        <span className="rounded bg-muted px-2 text-sm">{u.role}</span>
        {u.is_verified && <span className="font-semibold text-ok">✓ {t.verified}</span>}
        {u.deleted ? <span className="font-semibold text-danger">{t.accountDeleted}</span>
          : !u.is_active && <span className="font-semibold text-danger">{t.blocked}</span>}
        {u.role !== "user" && <span className="text-xs text-faint">{t.twofa}: {u.totp_enabled ? "on" : "not set up"}</span>}
      </header>
      <ErrorText error={act.error} />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card title={`${t.ads} (${u.listings.length})`}>
          <ul className="divide-y divide-line text-sm">
            {u.listings.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2">
                <span className="text-xs text-faint">#{l.id}</span>
                <span className="min-w-0 flex-1 truncate">{l.title}</span>
                <span className="tabular-nums">{fmtPrice(l.price)}</span>
                <StatusBadge status={l.status} />
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-4">
          <Card title={t.seller}>
            <ul className="space-y-1 text-sm">
              <li>{u.stats.total_ads} {t.sellerAds} · {u.stats.rejected_ads} {t.sellerRejected}</li>
              <li>{u.stats.reports_against} {t.sellerReports}</li>
              <li>{t.joined}: {fmtDate(u.created_at)}</li>
            </ul>
          </Card>

          {canManage && !self && !u.deleted && (
            <Card title={`${t.block} / ${t.verify}`}>
              <div className="space-y-2">
                <p className="text-xs text-faint">{t.blockHelp}</p>
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t.reason}
                       className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
                <div className="flex flex-wrap gap-2">
                  {u.is_active
                    ? <Button variant="danger" disabled={reason.trim().length < 3 || act.isPending}
                              onClick={() => act.mutate({ path: "block", body: { reason } })}>{t.block}</Button>
                    : <Button disabled={reason.trim().length < 3 || act.isPending}
                              onClick={() => act.mutate({ path: "unblock", body: { reason } })}>{t.unblock}</Button>}
                  <Button disabled={act.isPending} onClick={() => act.mutate({ path: "verify", body: { verified: !u.is_verified } })}>
                    {u.is_verified ? t.unverify : t.verify}</Button>
                </div>
              </div>
            </Card>
          )}

          {canDelete && !self && !u.deleted && (
            <Card title={t.deleteAccount}>
              {u.role !== "user" ? <p className="text-sm text-faint">{t.deleteAccountStaff}</p> : (
                <form className="space-y-2" onSubmit={(e) => {
                  e.preventDefault();
                  act.mutate({ path: "delete", body: { reason: delReason.trim() } }, { onSuccess: () => { setDelReason(""); setConfirmWord(""); } });
                }}>
                  <p className="text-xs text-faint">{t.deleteAccountHelp}</p>
                  <input value={delReason} onChange={(e) => setDelReason(e.target.value)} placeholder={t.reason} maxLength={300}
                         aria-label={t.reason} className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
                  <label className="block text-xs text-faint">{t.typeDelete}
                    <input value={confirmWord} onChange={(e) => setConfirmWord(e.target.value)} autoComplete="off"
                           className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
                  </label>
                  <Button type="submit" variant="danger"
                          disabled={delReason.trim().length < 3 || confirmWord.trim() !== "DELETE" || act.isPending}>
                    🗑 {t.deleteForever}
                  </Button>
                </form>
              )}
            </Card>
          )}

          {canStaff && !self && !u.deleted && (
            <Card title={t.changeRole}>
              <div className="flex gap-2">
                <select value={role || u.role} onChange={(e) => setRole(e.target.value)}
                        className="flex-1 rounded-md border border-line bg-surface px-2 text-sm">
                  <option value="user">user</option>
                  {grantable.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
                  {u.role !== "user" && !grantable.some((r) => r.key === u.role) && <option value={u.role}>{u.role}</option>}
                </select>
                <Button variant="primary" disabled={!role || role === u.role || act.isPending}
                        onClick={() => act.mutate({ path: "role", body: { role } })}>{t.save}</Button>
              </div>
              {u.role !== "user" && (
                <Button className="mt-2" disabled={act.isPending} onClick={() => act.mutate({ path: "reset-2fa" })}>{t.reset2fa}</Button>
              )}
            </Card>
          )}

          <Card title={t.notes}>
            <ul className="mb-2 space-y-2 text-sm">
              {u.notes.map((n) => (
                <li key={n.id} className="rounded bg-muted p-2">{n.text}
                  <p className="text-xs text-faint">{n.author} · {fmtDate(n.created_at)}</p></li>
              ))}
            </ul>
            {canManage && (
              <div className="flex gap-2">
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000}
                       className="flex-1 rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
                <Button disabled={note.trim().length < 2 || act.isPending} onClick={() => act.mutate({ path: "notes", body: { text: note } })}>{t.addNote}</Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
