# COSAN — Staging Deployment Guide

> Placeholders: `staging.example.com` (frontend), `api-staging.example.com` (backend). Nothing executed; account creation requires your approval.

## 1. Prerequisites
- GitHub repo `orvexuim/cosan` (main).
- Accounts (approval needed): Render (or Railway), Vercel, Cloudinary, email provider.
- No domain required for first pass: use platform `*.onrender.com` / `*.vercel.app` URLs.

## 2. Backend (Render example)
1. New **Web Service** → connect repo → root `backend/`.
2. Build: `npm ci && npm run prisma:generate`. Start: `npm run migrate && npm run start:prod`.
3. Create **managed Postgres** + **Redis**; copy their URLs into backend env.
4. Set env vars per `STAGING_ENVIRONMENT.md` (COD true; online providers false).
5. Health check path `/api/health`; region EU.
6. Deploy → wait for health → note `https://api-staging...`.

## 3. Database
1. `npx prisma migrate deploy` runs automatically via `npm run migrate` (uses `migrate deploy`, never `db push`).
2. Seed **fictional** data: `npm run seed` (fictional customers/products/orders only).
3. Verify: readiness endpoint reports DB ok.

## 4. Frontend (Vercel/Render Static)
1. Import repo → root `frontend/` (static, no build).
2. Add `window.__COSMAN_API_URL__ = "https://api-staging..."` (config script or build-time injection).
3. Set backend `CORS_ORIGIN` to the exact frontend URL; redeploy backend.
4. Enable HTTPS (automatic); restrict access (password/IP allowlist) where supported.

## 5. Verification
- `GET https://api-staging/api/health` → UP; `/api/health/ready` → DB+Redis ok.
- Frontend loads over HTTPS, no CORS errors, no localhost refs.
- Run the journey in `STAGING_TEST_REPORT.md`.

## 6. Rollback
- Redeploy previous build; for DB, restore from pre-deploy backup (see `DATABASE_BACKUP_RESTORE.md`). Never `migrate reset` on staging with data.

## 7. Approval gates
Stop and request approval for: creating accounts/services, adding payment/domain, connecting GitHub, running migrations on any non-disposable DB, and any public exposure.
