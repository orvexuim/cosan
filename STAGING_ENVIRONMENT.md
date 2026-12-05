# COSAN — Staging Environment Variables

> Names + descriptions only. Never commit real values. Backend secrets never go to the frontend.

## Backend (required at startup; validated by `src/config/env.js`)
| Variable | Purpose | Staging value |
|---|---|---|
| `NODE_ENV` | Runtime mode | `production` |
| `PORT` | HTTP port | `5000` (platform-provided) |
| `APP_NAME` | App label | `COSMAN` |
| `APP_URL` | Public backend URL | `https://api-staging.example.com` |
| `LOG_LEVEL` | Log verbosity | `info` |
| `CORS_ORIGIN` | Exact frontend allowlist (no `*`) | `https://staging.example.com` |
| `DATABASE_URL` | Staging Postgres (SSL as required) | `postgresql://USER:PASS@HOST:5432/cosman_staging?sslmode=require` |
| `REDIS_URL` | Staging Redis | `rediss://:PASS@HOST:6379` |
| `JWT_SECRET` | Access token secret (≥32 chars, unique) | `REPLACE_64_CHAR_RANDOM` |
| `JWT_REFRESH_SECRET` | Refresh secret (≥32, different) | `REPLACE_DIFFERENT_64_CHAR` |
| `JWT_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | Token lifetimes | `15m` / `7d` |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | Image storage | staging folder credentials |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Email (test mode) | test SMTP |
| `PAYMENT_COD_ENABLED` | COD | `true` |
| `PAYMENT_YOUCANPAY_ENABLED` | YouCan Pay | `false` |
| `PAYMENT_STRIPE_ENABLED` | Stripe | `false` |
| `PAYMENT_PAYPAL_ENABLED` | PayPal | `false` |
| `YOUCANPAY_*` / `STRIPE_*` / `PAYPAL_*` | Provider creds | empty (disabled) |

## Frontend (public, no secrets)
| Setting | Value |
|---|---|
| `window.__COSMAN_API_URL__` | `https://api-staging.example.com` (set before `api.js`) |
| Currency | MAD / DH (from `/api/v1/store/config`) |

## Rules
- Strong, independent secrets; generate per environment; rotate on exposure.
- `.env` is gitignored; use platform secret stores. Never print values.
- Startup fails fast in production on wildcard/missing `CORS_ORIGIN` or weak/identical JWT secrets.
- No localhost URLs in the deployed frontend.
