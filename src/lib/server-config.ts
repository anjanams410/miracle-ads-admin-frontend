import "server-only";

/** Where the admin app's server talks to the API (internal Docker address in production). */
export const API_URL = process.env.API_URL || "http://localhost:8000";

/** Cookie holding the admin token. httpOnly: browser JS can never read it. */
export const SESSION_COOKIE = "ma_session";
/** AD-103: inactivity timeout. The cookie expiry slides forward on every request. */
export const IDLE_SECONDS = 30 * 60;
/** Secure cookies need HTTPS. Only false for local development over http://localhost. */
export const COOKIE_SECURE = process.env.COOKIE_SECURE !== "false";

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: COOKIE_SECURE, sameSite: "strict" as const, path: "/", maxAge };
}

/** CSRF defence for state-changing requests: Origin must be this app. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
