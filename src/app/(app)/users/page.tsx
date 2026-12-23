"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, ErrorText, NoAccess, fmtDate } from "@/components/ui";
import { api } from "@/lib/api";
import type { UserRow } from "@/lib/types";

export default function UsersPage() {
  const { t } = useLang();
  const allowed = useCan("users.view");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const users = useQuery({
    queryKey: ["users", search, role],
    queryFn: () => api<UserRow[]>(`admin/users?${new URLSearchParams({ ...(search && { q: search }), ...(role && { role }) })}`),
    enabled: allowed,
  });
  if (!allowed) return <NoAccess />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t.users}</h1>
      <form onSubmit={(e) => { e.preventDefault(); setSearch(q); }} className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${t.name} / ${t.phone}`}
               className="w-72 rounded-md border border-line bg-surface px-3 py-1.5 text-sm" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-md border border-line bg-surface px-2 text-sm">
          <option value="">{t.all}</option>
          <option value="user">user</option>
          <option value="any_staff">{t.staffNav}</option>
        </select>
        <Button variant="primary">{t.search}</Button>
      </form>
      <ErrorText error={users.error} />
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs text-faint">
            <tr><th className="p-2">{t.name}</th><th className="p-2">{t.phone}</th><th className="p-2">{t.role}</th>
              <th className="p-2">{t.ads}</th><th className="p-2">{t.status}</th><th className="p-2">{t.joined}</th></tr>
          </thead>
          <tbody>
            {users.data?.map((u) => (
              <tr key={u.id} className="border-t border-line hover:bg-muted">
                <td className="p-2"><Link href={`/users/${u.id}`} className="font-medium text-brand hover:underline">{u.name}</Link>
                  {u.is_verified && <span className="ml-1 text-ok">✓</span>}</td>
                <td className="p-2 tabular-nums">{u.deleted ? "—" : u.phone}</td>
                <td className="p-2">{u.role}</td>
                <td className="p-2">{u.ads}</td>
                <td className="p-2">{u.deleted ? <span className="text-faint">{t.accountDeleted}</span>
                  : u.is_active ? "" : <span className="font-semibold text-danger">{t.blocked}</span>}</td>
                <td className="p-2 text-faint">{fmtDate(u.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
