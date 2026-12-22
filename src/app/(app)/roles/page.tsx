"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useCan, useLang } from "@/components/providers";
import { Button, Card, ErrorText, NoAccess } from "@/components/ui";
import { api, del, post, put } from "@/lib/api";
import type { Dict } from "@/lib/i18n";
import type { Capability, Role } from "@/lib/types";

const GROUPS = ["dashboard", "ads", "users", "money", "admin"] as const;

function groupLabel(t: Dict, g: string) {
  return (t as Record<string, string>)[`capGroup_${g}`] ?? g;
}

function Permissions({ caps, selected, onToggle, disabled }: {
  caps: Capability[]; selected: Set<string>; onToggle: (k: string) => void; disabled: boolean;
}) {
  const { t, lang } = useLang();
  return (
    <div className="space-y-3">
      {GROUPS.map((g) => {
        const list = caps.filter((c) => c.group === g);
        if (!list.length) return null;
        return (
          <fieldset key={g}>
            <legend className="mb-1 text-xs font-semibold uppercase text-faint">{groupLabel(t, g)}</legend>
            <div className="grid gap-1 sm:grid-cols-2">
              {list.map((c) => (
                <label key={c.key} className={`flex items-start gap-2 rounded-md border border-line p-2 text-sm ${disabled ? "opacity-70" : "cursor-pointer hover:bg-muted"}`}>
                  <input type="checkbox" className="mt-0.5" checked={selected.has(c.key)} disabled={disabled}
                         onChange={() => onToggle(c.key)} />
                  <span>{lang === "si" ? c.label_si : c.label_en}<br /><span className="text-xs text-faint">{c.key}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

function RoleEditor({ role, caps, canEdit }: { role: Role; caps: Capability[]; canEdit: boolean }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description);
  const [selected, setSelected] = useState(new Set(role.capabilities));
  useEffect(() => { setName(role.name); setDescription(role.description); setSelected(new Set(role.capabilities)); }, [role]);
  const editable = canEdit && !role.locked;
  const dirty = name !== role.name || description !== role.description
    || selected.size !== role.capabilities.length || role.capabilities.some((c) => !selected.has(c));

  const save = useMutation({
    mutationFn: () => put(`admin/roles/${role.key}`, { name, description, capabilities: [...selected] }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["roles"] }); qc.invalidateQueries({ queryKey: ["me"] }); },
  });
  const remove = useMutation({
    mutationFn: () => del(`admin/roles/${role.key}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["roles"] }),
  });
  const toggle = (k: string) => setSelected((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <Card title={<span>{role.name} <span className="text-xs font-normal text-faint">({role.key} · {role.members} {t.members})</span></span>}>
      {role.locked && <p className="mb-3 rounded-md bg-muted p-2 text-sm">{t.lockedRole}</p>}
      {!canEdit && !role.locked && <p className="mb-3 rounded-md bg-muted p-2 text-sm">{t.rolesReadOnly}</p>}
      {editable && (
        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          <label className="text-sm">{t.roleName}
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
                   className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5" /></label>
          <label className="text-sm">{t.description}
            <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200}
                   className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5" /></label>
        </div>
      )}
      {!editable && role.description && <p className="mb-3 text-sm text-faint">{role.description}</p>}
      <Permissions caps={caps} selected={selected} onToggle={toggle} disabled={!editable} />
      <ErrorText error={save.error || remove.error} />
      {editable && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled={!dirty || name.trim().length < 2 || save.isPending}
                  onClick={() => save.mutate()}>{t.savePermissions}</Button>
          {save.isSuccess && !dirty && <span className="text-sm text-ok">✓ {t.saved}</span>}
          {!role.built_in && <Button variant="danger" className="ml-auto" disabled={role.members > 0 || remove.isPending}
                  title={role.members > 0 ? t.deleteRoleHelp : undefined}
                  onClick={() => remove.mutate()}>{t.deleteRole}</Button>}
        </div>
      )}
    </Card>
  );
}

function NewRole({ caps, onCreated }: { caps: Capability[]; onCreated: (key: string) => void }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState(new Set<string>(["kpi.view"]));
  const create = useMutation({
    mutationFn: () => post<Role>("admin/roles", { key, name, capabilities: [...selected] }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["roles"] }); setKey(""); setName(""); onCreated(r.key); },
  });
  const toggle = (k: string) => setSelected((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return (
    <Card title={t.newRole}>
      <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">{t.roleName}
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required
                   className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5" /></label>
          <label className="text-sm">{t.roleKey}
            <input value={key} onChange={(e) => setKey(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                   maxLength={16} required pattern="[a-z][a-z0-9_]{1,15}"
                   className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5 font-mono" /></label>
        </div>
        <Permissions caps={caps} selected={selected} onToggle={toggle} disabled={false} />
        <ErrorText error={create.error} />
        <Button variant="primary" disabled={key.length < 2 || name.trim().length < 2 || create.isPending}>{t.add}</Button>
      </form>
    </Card>
  );
}

export default function RolesPage() {
  const { t } = useLang();
  const allowed = useCan("staff.manage");
  const canEdit = useCan("roles.manage");
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api<Role[]>("admin/roles"), enabled: allowed });
  const caps = useQuery({ queryKey: ["capabilities"], queryFn: () => api<Capability[]>("admin/capabilities"), enabled: allowed, staleTime: Infinity });
  const [active, setActive] = useState<string>("");
  const current = useMemo(() => roles.data?.find((r) => r.key === active) ?? roles.data?.[0], [roles.data, active]);
  if (!allowed) return <NoAccess />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t.rolesNav}</h1>
      <ErrorText error={roles.error || caps.error} />
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <nav className="space-y-1">
          {roles.data?.map((r) => (
            <button key={r.key} onClick={() => setActive(r.key)}
                    className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm ${current?.key === r.key ? "bg-brand text-white" : "hover:bg-muted"}`}>
              <span className="min-w-0 flex-1 truncate">{r.locked ? "🔒 " : ""}{r.name}</span>
              <span className="text-xs opacity-75">{r.members}</span>
            </button>
          ))}
          {canEdit && (
            <button onClick={() => setActive("__new")}
                    className={`w-full rounded-md border border-dashed border-line px-3 py-2 text-left text-sm ${active === "__new" ? "bg-muted" : "hover:bg-muted"}`}>
              + {t.newRole}</button>
          )}
        </nav>
        <div>
          {active === "__new" && caps.data
            ? <NewRole caps={caps.data} onCreated={setActive} />
            : current && caps.data && <RoleEditor role={current} caps={caps.data} canEdit={canEdit} />}
        </div>
      </div>
    </div>
  );
}
