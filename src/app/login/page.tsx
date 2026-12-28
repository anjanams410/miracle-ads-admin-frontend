"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { dict } from "@/lib/i18n";

type Step =
  | { kind: "password" }
  | { kind: "setup"; challenge: string; otpauth: string; secret: string }
  | { kind: "verify"; challenge: string };

async function session(body: object) {
  const res = await fetch("/api/session", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(typeof data?.detail === "string" ? data.detail : "Login failed");
  return data;
}

// The admin app is English only (owner's decision, 2026-12-23).
const t = dict.en;

export default function Login() {
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [code, setCode] = useState("");
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (step.kind === "setup") QRCode.toDataURL(step.otpauth, { width: 220, margin: 1 }).then(setQr);
  }, [step]);

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const who = login.includes("@") ? { email: login.trim() } : { phone: login.trim() };
      const data = await session({ step: "password", ...who, password });
      setPassword("");
      if (data.stage === "done") { window.location.href = "/"; return; }
      setStep(data.stage === "setup"
        ? { kind: "setup", challenge: data.challenge, otpauth: data.otpauth_url, secret: data.secret }
        : { kind: "verify", challenge: data.challenge });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    if (step.kind === "password") return;
    setBusy(true); setError("");
    try {
      await session({ step: "2fa", challenge: step.challenge, code });
      window.location.href = "/";
    } catch (err) {
      setError((err as Error).message);
      setCode("");
      if (/expired/i.test((err as Error).message)) setStep({ kind: "password" });
    } finally {
      setBusy(false);
    }
  }

  const input = "mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-faint/70 transition-colors focus:border-brand";

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-line bg-surface p-7 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chrome p-2 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark-white.png" alt="" className="h-full w-full object-contain" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-ink">Miracle Ads · {t.login}</h1>
            <p className="text-xs text-faint">{t.signInSubtitle}</p>
          </div>
        </div>

        {step.kind === "password" ? (
          <form onSubmit={submitPassword} className="space-y-4">
            <label className="block text-xs font-semibold text-ink">
              {t.email}
              <input
                className={input}
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                required
                autoComplete="username"
                inputMode="email"
                type="text"
                placeholder="name@miraclemanpower.com or 07XXXXXXXX"
                autoFocus
              />
            </label>
            <label className="block text-xs font-semibold text-ink">
              {t.password}
              <div className="relative mt-1.5">
                <input
                  className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 pr-10 text-sm text-ink placeholder:text-faint/70 transition-colors focus:border-brand"
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-faint transition-colors hover:bg-muted hover:text-ink"
                >
                  {showPw ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
                         strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
                         strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </label>
            <Button variant="primary" disabled={busy} className="w-full py-2.5">{t.next}</Button>
          </form>
        ) : (
          <form onSubmit={submitCode} className="space-y-4">
            {step.kind === "setup" && (
              <div className="space-y-2.5 text-sm">
                <p className="font-semibold text-ink">{t.setup2fa}</p>
                <p className="text-xs text-faint">{t.setup2faHelp}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {qr && <img src={qr} alt="2FA QR code" className="mx-auto rounded-lg border border-line bg-white p-2" />}
                <p className="text-xs text-faint">{t.manualKey}</p>
                <code className="block break-all rounded-lg bg-muted p-2.5 text-xs">{step.secret}</code>
              </div>
            )}
            {step.kind === "verify" && <p className="text-sm text-faint">{t.enterCode}</p>}
            <input
              className={`${input} text-center text-2xl font-bold tracking-[0.45em]`}
              value={code}
              required
              autoFocus
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              aria-label={t.code}
            />
            <Button variant="primary" disabled={busy || code.length !== 6} className="w-full py-2.5">{t.next}</Button>
          </form>
        )}
        {error && (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
