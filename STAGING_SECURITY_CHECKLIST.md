# COSAN — Staging Security Checklist

| Control | Status |
|---|---|
| Argon2id hashing (+ rehash on login) | ✅ implemented/tested |
| Refresh-token rotation | ✅ implemented/tested |
| RBAC (admin routes) | ✅ tested (403 for customers) |
| CSRF double-submit + strict Origin | ✅ tested |
| CORS allowlist (no wildcard) | ✅ config; staging origin to set |
| Redis-backed rate limiting | ✅ in production mode |
| Zod input validation | ✅ |
| Prisma parameterization (SQLi) | ✅ |
| XSS: output escaping (`UI.esc`) | ✅ |
| Secure cookies (httpOnly/Secure/SameSite) | ✅ prod |
| HTTP security headers (helmet) | ✅ |
| Upload validation (MIME + magic bytes) | ✅ |
| Log redaction (no secrets) | ✅ |
| Audit logging | ✅ |
| Account deactivation | ⚠️ backend stub (`toggleUserActive`) |
| Auth on every protected route | ✅ |
| Payment gating (server-side) | ✅ 403/400 |
| Frontend hides disabled providers | ✅ |
| No secrets in frontend bundle | ✅ (only public API URL) |

## Staging-specific actions required before exposure
- Set exact `CORS_ORIGIN`; `NODE_ENV=production`; strong unique JWT secrets.
- Enable HTTPS; restrict access (password/IP allowlist) where supported.
- Verify `/api/health/ready` shows DB+Redis ok.
- Confirm no localhost URLs in deployed frontend.
- Keep YouCan Pay/Stripe/PayPal env flags false; COD true.
- Do not copy production data; fictional seed only.
