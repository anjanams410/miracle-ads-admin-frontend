# Architecture & Security: `miracle-admin`

## Context
```
   Public users ──HTTPS──▶ ads.miraclemanpower.com        (web, Next.js)
                            ads.miraclemanpower.com/api/*  ──▶ FastAPI ──▶ PostgreSQL
   Staff ────────HTTPS──▶ ads-admin.miraclemanpower.com  (this repo) ──BFF──▶ FastAPI /admin/*
```
Decided 2026-12-08 (D2). nginx on the VPS terminates TLS (Let's Encrypt). The apps listen on 127.0.0.1 only.

- The admin app has **no database of its own**. All reads and writes go through the API's `/admin/*` endpoints.
- **The API enforces every permission.** The admin UI hides buttons, but it is never the security boundary.

## Stack
| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 15 (App Router) + TypeScript | Same as the public site, so one skill set for the team |
| UI | Tailwind + a small in-repo component set | Fast, no heavy design system for a staff tool |
| Data | TanStack Query | Caching, refetch on focus, optimistic approve/reject |
| Tables | TanStack Table | Sorting/filtering in the moderation and user lists |
| Charts | Recharts | KPI trends |
| Auth | httpOnly, Secure, SameSite=Strict cookie, set via a Next.js route handler (BFF) | The token never reaches browser JavaScript |
| Tests | Vitest (units) + Playwright (moderation happy path) | |

### BFF (backend-for-frontend) auth flow
1. The staff member submits phone + password + TOTP to `POST /api/session` (a Next.js route in this repo).
2. That route calls the API `POST /admin/auth/login`, receives a short-lived admin token, and stores it in an
   httpOnly cookie scoped to the admin domain.
3. Browser calls go to `/api/proxy/*` on the admin app, which forwards them to the API with the token. CSRF is
   covered by SameSite=Strict plus an `Origin` check.

## Security requirements (non-negotiable before going live)
1. **HTTPS only.** The admin app is never served over plain HTTP or on a public IP:port.
2. **2FA (TOTP) for every staff account.**
3. **Separate admin tokens:** 8 h maximum, revocable (a token version on the user row).
4. **Audit log** for every write.
5. `X-Robots-Tag: noindex`, CSP, `frame-ancestors 'none'`, HSTS.
6. Optional: IP allowlist (agency office IP) at the nginx level.
7. No personal data in browser storage. Exports (CSV) are logged.

## Deployment
- Its own Docker image and its own service in a compose file under `deploy/`, on the same VPS, in its own
  folder `/home/deploy/miracle-admin`. It joins the `miracle-ads` network to reach the API internally.
- Released independently of the public site.

## Repo layout (planned)
```
miracle-admin/
  src/app/(auth)/login        # login + 2FA
  src/app/(app)/overview      # A2
  src/app/(app)/moderation    # A3
  src/app/(app)/reports       # A4
  src/app/(app)/users         # A5
  src/app/(app)/listings      # A6
  src/app/(app)/payments      # A7
  src/app/(app)/settings      # A8, A10
  src/app/(app)/audit         # A9
  src/app/api/session         # BFF login/logout
  src/app/api/proxy/[...path] # BFF proxy to the API
  src/lib/rbac.ts             # role → capability map (mirror of the API's)
  docs/
  deploy/
```
