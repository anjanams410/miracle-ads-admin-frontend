# Miracle Ads: admin dashboard

Staff dashboard for **Miracle Ads**: moderation, reports, users, safety settings, audit log.
It is a separate repo and a separate deploy from the public website (`miracle-ads-client-frontend`) and the API (`miracle-ads-backend`).

- Product backlog (epics, user stories, progress): [docs/backlog.md](docs/backlog.md)
- Architecture & security rules: [docs/architecture.md](docs/architecture.md)

## Security model (short)
- Login is phone + password, then a TOTP code (Google/Microsoft Authenticator). 2FA is set up on first login.
- **BFF:** the admin token lives in an httpOnly, SameSite=Strict cookie. The browser only calls `/api/*` on this app,
  which proxies to the API's `/admin/*` routes. Origin is checked on every state-changing request.
- 30-minute inactivity timeout (sliding cookie), 8-hour maximum session, and logout revokes all sessions.
- Every action is checked by role on the API and written to the audit log.
- CSP, `X-Frame-Options: DENY`, `noindex`, HSTS in production.

## Run locally
Needs the API from `miracle-ads-backend` running on http://localhost:8000.
```bash
cp .env.example .env.local
npm install
npm run dev            # http://localhost:3001
```
Log in with the super admin from the API's `.env` (`ADMIN_PHONE` / `ADMIN_PASSWORD`). On first login, scan the
QR code with an authenticator app.

## Production
Never serve it over plain HTTP or a public IP:port. It goes live at https://ads-admin.miraclemanpower.com
(nginx + Let's Encrypt), with `API_URL=http://api:8000` on the internal Docker network.
Deploy: `docker compose up -d --build` on the server, next to the API stack (it joins the `miracle-ads_default`
network and listens on 127.0.0.1:3201 only). Steps are in the backend repo README.
