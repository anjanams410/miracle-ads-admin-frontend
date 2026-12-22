"use client";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useCan, useLang, useStaff } from "@/components/providers";
import { Button, Card, Empty, ErrorText, NoAccess, fmtDate } from "@/components/ui";
import { api, post } from "@/lib/api";
import type { Role, StaffRow } from "@/lib/types";

const STRONG = /^(?=.*[A-Za-z])(?=.*\d).{10,}$/;

function ResetPassword({ s }: { s: StaffRow }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const reset = useMutation({
    mutationFn: () => post(`admin/users/${s.id}/reset-password`, { new_password: pw }),
    onSuccess: () => { setPw(""); setOpen(false); },
  });
  if (!open) return (
    <span className="flex items-center gap-2">
      <Button onClick={() => setOpen(true)}>{t.resetPassword}</Button>
      {reset.isSuccess && <span className="text-xs text-ok">✓ {t.saved}</span>}
    </span>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); reset.mutate(); }} className="flex flex-wrap items-center gap-2">
      <input type="text" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t.newPassword} autoComplete="off"
             className="w-44 rounded-md border border-line bg-surface px-2 py-1 text-sm" />
      <Button variant="primary" disabled={!STRONG.test(pw) || reset.isPending}>{t.save}</Button>
      <Button type="button" onClick={() => { setOpen(false); setPw(""); }}>{t.cancel}</Button>
      <ErrorText error={reset.error} />
    </form>
  );
}

function AddStaff({ roles }: { roles: Role[] }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", phone: "", role: "", password: "" });
  const create = useMutation({
    mutationFn: () => post<StaffRow>("admin/staff", { ...form, phone: form.phone.trim() || null }),
    onSuccess: () => { setForm({ name: "", email: "", phone: "", role: "", password: "" }); qc.invalidateQueries({ queryKey: ["staff"] }); },
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const ok = form.name.trim().length >= 2 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim()) && form.role && STRONG.test(form.password);
  return (
    <Card title={t.addStaff}>
      <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="space-y-2">
        <input value={form.name} onChange={set("name")} placeholder={t.name} maxLength={80}
               className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
        <input value={form.email} onChange={set("email")} placeholder={t.email} type="email" inputMode="email" autoComplete="off"
               className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
        <input value={form.phone} onChange={set("phone")} placeholder={t.phoneOptional} inputMode="tel"
               className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm" />
        <select value={form.role} onChange={set("role")} className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm">
          <option value="">{t.role}</option>
          {roles.filter((r) => !r.locked).map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
        </select>
        <label className="block text-xs text-faint">{t.firstPassword}
          <input type="text" value={form.password} onChange={set("password")} autoComplete="off"
                 className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm text-ink" /></label>
        <p className="text-xs text-faint">{t.passwordRule}</p>
        <ErrorText error={create.error} />
        <Button variant="primary" disabled={!ok || create.isPending}>{t.add}</Button>
      </form>
    </Card>
  );
}

export default function StaffPage() {
  const { t } = useLang();
  const allowed = useCan("staff.manage");
  const { data: me } = useStaff();
  const staff = useQuery({ queryKey: ["staff"], queryFn: () => api<StaffRow[]>("admin/staff"), enabled: allowed });
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api<Role[]>("admin/roles"), enabled: allowed });
  if (!allowed) return <NoAccess />;
  const roleName = (k: string) => roles.data?.find((r) => r.key === k)?.name ?? k;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t.staffNav}</h1>
      <ErrorText error={staff.error || roles.error} />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card>
          {staff.data?.length === 0 && <Empty>{t.staffEmpty}</Empty>}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-faint">
                <tr><th className="p-2">{t.name}</th><th className="p-2">{t.email}</th><th className="p-2">{t.role}</th>
                  <th className="p-2">2FA</th><th className="p-2">{t.joined}</th><th className="p-2" /></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {staff.data?.map((s) => (
                  <tr key={s.id} className={s.is_active ? "" : "opacity-60"}>
                    <td className="p-2"><Link href={`/users/${s.id}`} className="font-medium hover:underline">{s.name}</Link></td>
                    <td className="p-2">{s.email ?? <span className="tabular-nums text-faint">{s.phone}</span>}</td>
                    <td className="p-2">{roleName(s.role)}</td>
                    <td className="p-2">{s.totp_enabled ? <span className="text-ok">{t.twofaOn}</span> : <span className="text-warn">{t.twofaOff}</span>}</td>
                    <td className="p-2">{fmtDate(s.created_at)}</td>
                    <td className="p-2">{me?.id !== s.id && s.role !== "super_admin" && <ResetPassword s={s} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        {roles.data && <AddStaff roles={roles.data} />}
      </div>
    </div>
  );
}
