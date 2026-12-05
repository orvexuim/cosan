# COSAN — Production Audit

Verified against repo `main` (commit at audit time) and a live local stack (PostgreSQL 15 + Redis).

## Completed components
- **Frontend:** vanilla HTML/CSS/JS, no build step; pages: index, shop, product, cart, checkout, auth, account, admin, design-system, 404. Shared `design-system.css`, `pages.css`, `api.js`, `ui.js`.
- **Backend:** Node/Express, `/api/v1` versioning, controllers/services/repositories, Zod validation, Swagger at `/api/docs`.
- **DB:** PostgreSQL via Prisma; 4 migrations (baseline, audit_log, currency, youcanpay); Decimal(10,2) money; MAD default.
- **Auth:** Argon2id + rehash-on-login, JWT access + rotating refresh (hashed, DB-backed revocation), RBAC.
- **Security:** Helmet, CORS allowlist, CSRF double-submit + strict Origin, sanitize (XSS/NoSQL), rate limiting (Redis-backed in prod), audit logs, upload magic-byte validation.
- **Health:** `/api/health` (liveness), `/api/health/ready` and `/api/v1/health` (DB + Redis).
- **Payments:** COD enabled; YouCan Pay implemented but DISABLED; Stripe/PayPal disabled. Server rejects disabled providers (403/400).
- **Tests:** 154 passed, 1 skipped (credential-gated).

## Missing / gaps
- No real photographs (honest placeholders in use).
- No production domain/hosting/accounts provisioned (by instruction).
- YouCan Pay merchant account + sandbox keys absent → sandbox E2E not run.
- No external error/uptime monitoring configured.
- SMTP provider not provisioned (emails log-only in dev).

## Security risks (residual)
- Rate limiting falls back to per-instance memory if Redis is unavailable.
- Admin product listing is active-only; no image-upload endpoint (admin pastes Cloudinary URLs).
- In-memory dev DB contains test orders/users (never expose; production is fresh).

## Deployment blockers
- Domain + DNS, hosting accounts, managed Postgres/Redis, SMTP, object storage credentials.
- CORS_ORIGIN + APP_URL + frontend API URL for the real host.
- Production secrets (JWT, DB, Redis, Cloudinary, SMTP) generated and stored in the host's secret manager.

## Required external services
Static frontend host; Node host; managed PostgreSQL; Redis; Cloudinary (or S3/R2); SMTP; TLS; monitoring.

## Recommended hosting architecture
Cloudflare Pages (frontend) + Railway/Render (backend) + Neon/Supabase (Postgres) + Upstash (Redis) + Cloudinary (images) + Resend/Postmark (email) + Sentry/UptimeRobot (monitoring). See DEPLOYMENT_ARCHITECTURE.md.
