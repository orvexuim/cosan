# COSAN — Deployment Guide

> Domain not purchased: replace `example.com` / `api.example.com` / `www.example.com` with real values later. Nothing here has been executed.

## 1. Prerequisites
Node 20+, PostgreSQL 15+, Redis, a static host, a Node host, a domain, SMTP, Cloudinary account.

## 2. Database
1. Create a managed PostgreSQL DB (Neon/Supabase/Railway). Note `DATABASE_URL` (add `?sslmode=require`).
2. From `backend/`: `DATABASE_URL=... npx prisma migrate deploy` (never `db push`).
3. Verify: `npx prisma migrate status` → "up to date"; `npx prisma migrate diff --from-url $DATABASE_URL --to-schema-datamodel prisma/schema.prisma` → empty.
4. Create the first admin via `npm run seed` (dev only) or a controlled script; change the seed password immediately.

## 3. Redis
Provision Redis (Upstash `rediss://...`). Set `REDIS_URL`. Rate limiting uses Redis automatically when `NODE_ENV=production`.

## 4. Backend env
Copy `.env.production.example` → host secret manager. Set `NODE_ENV=production`, `APP_URL=https://api.example.com`, `CORS_ORIGIN=https://www.example.com,https://example.com`, strong `JWT_SECRET`/`JWT_REFRESH_SECRET` (64 hex, different), DB/Redis/Cloudinary/SMTP. Payments: `PAYMENT_COD_ENABLED=true`, `PAYMENT_YOUCANPAY_ENABLED=false`, `PAYMENT_STRIPE_ENABLED=false`, `PAYMENT_PAYPAL_ENABLED=false`.

## 5. Backend deploy
Build/pull, `npm ci --omit=dev`, `npx prisma generate`, start `npm run start:prod`. Expose HTTPS only. Health: `/api/health`, `/api/health/ready`.

## 6. Frontend
Static upload of `frontend/` to the CDN host. Set `window.__COSMAN_API_URL__ = "https://api.example.com"` before `api.js` (or via host env injection). Remove any localhost references.

## 7. DNS & HTTPS
- `www.example.com` → frontend host (CNAME).
- `api.example.com` → backend host (CNAME/A).
- Enable automatic TLS (host-managed). Force HTTPS; HSTS via host.

## 8. Verification
- `curl https://api.example.com/api/health/ready` → status ok, DB ok, Redis ok.
- `curl https://api.example.com/api/v1/store/config` → currency MAD, payments.CASH_ON_DELIVERY=true, online=false.
- Load storefront over HTTPS; place a COD order in staging; confirm PENDING + MAD; admin sees it.
- Confirm online payment options are disabled in checkout.

## 9. Rollback
Redeploy previous release; DB migrations are additive/forward-only (see DATABASE_BACKUP_RESTORE.md). Never reset production.
