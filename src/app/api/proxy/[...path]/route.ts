// BFF proxy: browser -> /api/proxy/admin/... -> API /admin/... with the token from the httpOnly cookie.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { API_URL, IDLE_SECONDS, SESSION_COOKIE, cookieOptions, sameOrigin } from "@/lib/server-config";

// Only these API areas are reachable through the admin app.
const ALLOWED = /^(admin\/|meta\/)[A-Za-z0-9/_\-.]*$/;

async function handle(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const joined = path.join("/");
  if (!ALLOWED.test(joined) || joined.includes("..") || joined.startsWith("admin/auth/login") || joined.startsWith("admin/auth/2fa")) {
    return NextResponse.json({ detail: "Not found" }, { status: 404 });
  }
  if (req.method !== "GET" && !sameOrigin(req)) {
    return NextResponse.json({ detail: "Bad origin" }, { status: 403 });
  }
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ detail: "Staff login required" }, { status: 401 });

  const url = new URL(req.url);
  const init: RequestInit = {
    method: req.method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(req.headers.get("content-type") ? { "Content-Type": req.headers.get("content-type")! } : {}),
      // so the API's audit log records the staff member's real IP
      "X-Forwarded-For": req.headers.get("x-forwarded-for") || "",
    },
    // bytes, not text: image uploads are multipart binary
    body: ["GET", "HEAD"].includes(req.method) ? undefined : await req.arrayBuffer(),
    cache: "no-store",
  };
  const upstream = await fetch(`${API_URL}/${joined}${url.search}`, init);
  // binary-safe: payment slips (images/PDF) and CSV exports pass through unchanged
  const body = upstream.status === 204 ? null : await upstream.arrayBuffer();
  const headers: Record<string, string> = {
    "Content-Type": upstream.headers.get("content-type") || "application/json",
    "Cache-Control": "no-store",
  };
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) headers["Content-Disposition"] = disposition;
  const res = new NextResponse(body, { status: upstream.status, headers });
  if (upstream.status === 401) res.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
  else res.cookies.set(SESSION_COOKIE, token, cookieOptions(IDLE_SECONDS)); // sliding inactivity timeout
  return res;
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE, handle as PATCH };
