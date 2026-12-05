# COSAN — Staging Test Report

## Scope / status
- **Cloud staging: NOT DEPLOYED.** No hosting accounts, credentials, domain, or authorization were used. All tests below ran **locally** (same code) against a local PostgreSQL 15 + Redis, i.e. a *staging simulation*, not the deployed URLs.
- Deployed-URL tests (HTTPS, CORS across origins, platform health, private access): **NOT RUN**.

## Local verification (this run)
| Check | Result |
|---|---|
| Backend Jest | **154 passed, 0 failed, 1 skipped** (27 suites) |
| Prisma validate | **valid** |
| Migrations on fresh disposable DB | **4/4 applied, up to date, no drift** |
| Existing dev DB | up to date, no drift, data preserved |
| `/api/health` | **UP** |
| `/api/health/ready` | **ok** (database ok, redis ok) |
| `/api/v1/store/config` payments | **COD true; YouCan Pay/Stripe/PayPal false** |
| YouCan Pay checkout (disabled) | **403** |
| Stripe intent (disabled) | **403** |
| Order with YOUCANPAY (disabled) | **400** |
| Unauthenticated `/orders` | **401** |
| Frontend pages (checkout/404/api.js) | **200**, inline JS syntax OK |
| COD order E2E (Prompt 7 run, same commit) | **PASS** — CSM-839807-4094, PENDING/PENDING/MAD |

## Not tested (blocked)
- Cloud staging deploy, HTTPS/TLS, cross-origin CORS in a real browser, platform health checks.
- Full customer journey and admin journey on deployed URLs.
- Redis rate limiting under real multi-instance staging.
- Email delivery (test mode), Cloudinary staging uploads.
- YouCan Pay sandbox E2E (no merchant account/keys) — provider remains disabled.

## Verdict
Local staging simulation **PASS**; cloud staging **blocked by missing accounts/authorization**. No failures observed locally.
