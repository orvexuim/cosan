# COSAN — Production Security Checklist

| Control | Status |
|---|---|
| Argon2id password hashing (+ rehash-on-login) | ✅ implemented |
| Refresh-token rotation (hashed, DB-backed, revocation) | ✅ |
| RBAC + server-side authorization on protected routes | ✅ |
| CSRF double-submit + strict Origin validation | ✅ |
| CORS explicit allowlist (no wildcard in prod) | ✅ (enforced at boot) |
| Rate limiting (Redis-backed in production) | ✅ |
| Zod input validation | ✅ |
| SQL injection protection (Prisma parameterized) | ✅ |
| XSS sanitization (stored input) | ✅ |
| Secure cookies (httpOnly, Secure, SameSite=None in prod) | ✅ |
| HTTP security headers (Helmet) | ✅ |
| File upload validation (mime + magic bytes, 5MB) | ✅ |
| Secret redaction in logs | ✅ |
| Audit logging (no secrets) | ✅ |
| Account deactivation support | ⚠️ backend stub only |
| Payment provider gating (COD only; online disabled) | ✅ |
| Production config fail-fast (weak JWT/CORS) | ✅ |
| No secrets in frontend bundles | ✅ (only public API URL) |

## Pre-launch actions (require owner)
- Generate + store production secrets in the host vault.
- Set exact `CORS_ORIGIN` and `APP_URL`.
- Provision managed Postgres/Redis/SMTP/Cloudinary.
- Run `prisma migrate deploy` against the fresh production DB.
- Confirm no test users/orders exist in production.
- Enable monitoring/alerting; verify backups.
