// BFF login/logout. The admin token goes into an httpOnly cookie and never reaches browser JS.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { API_URL, IDLE_SECONDS, SESSION_COOKIE, cookieOptions, sameOrigin } from "@/lib/server-config";

async function forward(path: string, body: unknown, token?: string) {
  const res = await fetch(API_URL + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, data };
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ detail: "Bad origin" }, { status: 403 });
  const body = await req.json().catch(() => ({}));

  if (body.step === "password") {
    const { status, data } = await forward("/admin/auth/login", { email: body.email, phone: body.phone, password: body.password });
    if (status === 200 && data?.stage === "done" && data.access_token) {
      // 2FA switched off on the server (testing only): the password step already gives the session
      const res = NextResponse.json({ stage: "done", staff: data.staff });
      res.cookies.set(SESSION_COOKIE, data.access_token, cookieOptions(IDLE_SECONDS));
      return res;
    }
    return NextResponse.json(data, { status });
  }

  if (body.step === "2fa") {
    const { status, data } = await forward("/admin/auth/2fa", { challenge: body.challenge, code: body.code });
    if (status !== 200) return NextResponse.json(data, { status });
    const res = NextResponse.json({ staff: data.staff });
    res.cookies.set(SESSION_COOKIE, data.access_token, cookieOptions(IDLE_SECONDS));
    return res;
  }

  return NextResponse.json({ detail: "Unknown step" }, { status: 400 });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ detail: "Bad origin" }, { status: 403 });
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await forward("/admin/auth/logout", undefined, token).catch(() => null);
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
  return res;
}
