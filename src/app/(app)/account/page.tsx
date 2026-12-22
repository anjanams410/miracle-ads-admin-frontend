"use client";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useLang, useStaff } from "@/components/providers";
import { Button, Card, ErrorText } from "@/components/ui";
import { post } from "@/lib/api";

const STRONG = /^(?=.*[A-Za-z])(?=.*\d).{10,}$/;

export default function AccountPage() {
  const { t } = useLang();
  const { data: me } = useStaff();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [done, setDone] = useState(false);

  const change = useMutation({
    mutationFn: () => post("admin/auth/change-password", { current_password: current, new_password: next }),
    onSuccess: async () => {
      // the API ended every session: clear this browser's cookie, then log in again
      setDone(true);
      await fetch("/api/session", { method: "DELETE" }).catch(() => {});
      setTimeout(() => { window.location.href = "/login"; }, 2500);
    },
  });
  const mismatch = again.length > 0 && next !== again;
  const ok = current.length > 0 && STRONG.test(next) && next === again;

  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-xl font-bold">{t.myAccount}</h1>
      {me && (
        <Card>
          <p className="text-sm"><span className="font-semibold">{me.name}</span> · <span className="tabular-nums">{me.phone}</span></p>
          <p className="text-sm text-faint">{t.role}: {me.role}</p>
        </Card>
      )}
      <Card title={t.changePassword}>
        {done ? <p className="text-sm text-ok">✓ {t.passwordChanged}</p> : (
          <form onSubmit={(e) => { e.preventDefault(); change.mutate(); }} className="space-y-2">
            <label className="block text-sm">{t.currentPassword}
              <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password"
                     className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5" /></label>
            <label className="block text-sm">{t.newPassword}
              <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password"
                     className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5" /></label>
            <label className="block text-sm">{t.confirmPassword}
              <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password"
                     className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5" /></label>
            <p className={`text-xs ${next && !STRONG.test(next) ? "text-danger" : "text-faint"}`}>{t.passwordRule}</p>
            {mismatch && <p className="text-xs text-danger">{t.passwordsDontMatch}</p>}
            <ErrorText error={change.error} />
            <Button variant="primary" disabled={!ok || change.isPending}>{t.changePassword}</Button>
          </form>
        )}
      </Card>
    </div>
  );
}
