import { NextResponse, type NextRequest } from "next/server";

// Pages need a session cookie; the API still validates the token on every call.
export function middleware(req: NextRequest) {
  const hasSession = Boolean(req.cookies.get("ma_session")?.value);
  if (!hasSession && req.nextUrl.pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
