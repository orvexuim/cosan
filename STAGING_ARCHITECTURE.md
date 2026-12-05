# COSAN — Staging Architecture

## Components
- **Frontend:** static HTML/CSS/JS (no build), hosted on Vercel/Render Static, HTTPS.
- **Backend:** Node 20 + Express, `npm run start:prod` (`NODE_ENV=production node src/app.js`), HTTPS via platform.
- **Database:** isolated staging PostgreSQL (Prisma schema, migrations only).
- **Cache/limits:** isolated staging Redis (Redis-backed rate limiter in production).
- **Images:** Cloudinary (staging folder) or local placeholder fallback.
- **Email:** Resend/SMTP in **test mode** (no real recipients).
- **Source:** GitHub `main` auto-deploy.

## Diagram
```
Browser
  │ HTTPS
  ▼
[Static frontend: staging.example.com]  ──(window.__COSMAN_API_URL__)──►  [Backend: api-staging.example.com]
                                                                          │  /api/v1
                                                        ┌─────────────────┼──────────────────┐
                                                        ▼                 ▼                  ▼
                                              [Staging PostgreSQL]  [Staging Redis]   [Cloudinary]
```

## Isolation & safety
- Separate staging DB and Redis; **never** reuse production; no real customer data (fictional seed only).
- `NODE_ENV=production` on staging backend (enables Redis limiter, secure cookies, config guard).
- CORS allowlist = staging frontend origin only.
- COD enabled; YouCan Pay/Stripe/PayPal disabled via env flags.
- Access-restricted staging where supported (platform password / IP allowlist).

## Health & observability
- Liveness: `GET /api/health`; Readiness: `GET /api/health/ready` (DB + Redis).
- Platform health check path: `/api/health`.
- Structured logs (pino), no secrets.

## Deployment flow
GitHub push → platform build (`npm ci`, `prisma generate`) → `prisma migrate deploy` → start → health check → live.
