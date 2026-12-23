"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useLang } from "@/components/providers";
import { Button } from "@/components/ui";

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

export default function Login() {
  const { t, lang, setLang } = useLang();
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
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

  const input = "w-full rounded-md border border-line bg-surface px-3 py-2.5";

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-line bg-surface p-6 shadow-sm">
        <div className="flex items-baseline justify-between">
          <h1 className="text-lg font-bold">Miracle Ads · {t.login}</h1>
          <button onClick={() => setLang(lang === "en" ? "si" : "en")} className="text-xs text-brand">
            {lang === "en" ? "සිංහල" : "English"}
          </button>
        </div>

        {step.kind === "password" ? (
          <form onSubmit={submitPassword} className="space-y-3">
            <label className="block text-sm">{t.email}
              <input className={input} value={login} onChange={(e) => setLogin(e.target.value)} required
                     autoComplete="username" inputMode="email" type="text" placeholder="name@miraclemanpower.com" autoFocus />
            </label>
            <label className="block text-sm">{t.password}
              <input className={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                     required autoComplete="current-password" />
            </label>
            <Button variant="primary" disabled={busy} className="w-full py-2.5">{t.next}</Button>
          </form>
        ) : (
          <form onSubmit={submitCode} className="space-y-3">
            {step.kind === "setup" && (
              <div className="space-y-2 text-sm">
                <p className="font-semibold">{t.setup2fa}</p>
                <p className="text-faint">{t.setup2faHelp}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {qr && <img src={qr} alt="2FA QR code" className="mx-auto rounded bg-white p-2" />}
                <p className="text-xs text-faint">{t.manualKey}</p>
                <code className="block break-all rounded bg-muted p-2 text-xs">{step.secret}</code>
              </div>
            )}
            {step.kind === "verify" && <p className="text-sm text-faint">{t.enterCode}</p>}
            <input className={`${input} text-center text-2xl tracking-[0.5em]`} value={code} required autoFocus
                   onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                   inputMode="numeric" autoComplete="one-time-code" placeholder="000000" aria-label={t.code} />
            <Button variant="primary" disabled={busy || code.length !== 6} className="w-full py-2.5">{t.next}</Button>
          </form>
        )}
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}
