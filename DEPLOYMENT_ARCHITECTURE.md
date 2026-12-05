# COSAN — Deployment Architecture

```
Browser ──HTTPS──> Frontend (static, CDN)
                       │  fetch /api/v1 (window.__COSMAN_API_URL__)
                       ▼
                 Backend (Node/Express, persistent process)
                  ├── PostgreSQL (managed, migrations via migrate deploy)
                  ├── Redis (cache + rate limiting)
                  ├── Cloudinary (product images)
                  └── SMTP (transactional email)
```

## Options & costs (assumptions: low traffic; prices indicative, no purchase made)
| Layer | Option A | Option B | Est. monthly |
|---|---|---|---|
| Frontend | Cloudflare Pages (free) | Netlify/Vercel free | $0 |
| Backend | Railway usage (~$5) | Render Starter ($7) | $5–7 |
| PostgreSQL | Neon free / Launch | Supabase free / Pro ($25) | $0–25 |
| Redis | Upstash free tier | Upstash pay-as-you-go | $0–10 |
| Images | Cloudinary free (25GB) | Cloudflare R2 (~$0.015/GB) | $0–5 |
| Email | Resend/Postmark free tier | Paid tier | $0–15 |
| TLS | Automatic (all above) | — | $0 |
| Domain | registrar | — | ~$10–15/yr |

**Rough total: $0–30/mo at low volume; $25–60/mo with paid managed DB + email.**

## Environment variables
All credentials via env (see `.env.production.example`). Backend fails fast in production if `CORS_ORIGIN` is missing/wildcard or JWT secrets are weak/identical.

## Health & startup
- Liveness: `GET /api/health`
- Readiness: `GET /api/health/ready` (DB + Redis)
- Start: `npm run start:prod` (Node, persistent process). Do not use serverless for webhooks/long jobs without adaptation.

## Payments
COD enabled. YouCan Pay implemented but `PAYMENT_YOUCANPAY_ENABLED=false`; Stripe/PayPal disabled. No live credentials.
