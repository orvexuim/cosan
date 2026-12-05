# COSAN — Hosting Comparison (staging, research only)

> Nothing purchased or created. Costs are estimates (USD/mo, low traffic) with an **assumed 1 USD ≈ 10 MAD** for illustration only.

## 1. Comparison
| Option | Backend | Managed PG | Managed Redis | Static frontend | GitHub deploy | TLS/domain | Free tier |
|---|---|---|---|---|---|---|---|
| **Render** | ✅ Web Service (Node) | ✅ Postgres | ✅ Key Value (Redis) | ✅ Static Site | ✅ auto | ✅ auto TLS | Web sleeps; PG free 90d |
| **Railway** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | $5 trial credit |
| **Fly.io** | ✅ (machines) | ✅ Fly PG | ⚠️ Upstash | ✅ (static) | ✅ | ✅ | limited |
| **Hetzner** | ✅ VPS (self-managed) | ⚠️ self-host | ⚠️ self-host | ✅ (nginx) | ⚠️ manual | ⚠️ manual (Certbot) | none |
| **DigitalOcean** | ✅ Droplet/App | ✅ Managed PG | ✅ Managed Redis | ✅ App Platform | ✅ | ✅ | none |
| **Vercel** | ❌ (static/serverless only) | ❌ | ❌ | ✅ | ✅ | ✅ | Hobby free |
| **Neon** | — | ✅ serverless PG | — | — | — | ✅ | free tier |
| **Upstash** | — | — | ✅ serverless Redis | — | — | ✅ | 10k cmd/day |
| **Cloudinary** | — | — | — | image storage | — | ✅ | 25 GB free |
| **Resend** | — | — | — | email | — | ✅ | 3k emails/mo |

## 2. Estimated monthly cost (staging)
| Stack | Estimate |
|---|---|
| Render Web Starter ($7) + Render PG ($7) + Render Redis ($10) + Vercel Hobby ($0) | **~$24/mo (~240 MAD)** |
| Railway Hobby ($5 base + usage) + Vercel Hobby | **~$5–15/mo (~50–150 MAD)** |
| Fly.io small machine + Fly PG + Upstash free + Vercel | **~$6–14/mo (~60–140 MAD)** |
| Hetzner CX22 VPS (app+PG+Redis) + Cloudflare DNS | **~$5/mo (~50 MAD)** (more ops) |
| DigitalOcean Droplet $6 + Managed PG $15 + Managed Redis $15 | **~$36/mo (~360 MAD)** |
| Add-ons: Cloudinary (free tier), Resend (free tier) | **$0** at low volume |

## 3. Advantages / disadvantages
- **Render:** simplest GitHub→deploy, managed PG/Redis, TLS, health checks; free web sleeps and free PG expires (90d) → use paid for stable staging.
- **Railway:** great DX, usage-based, fast; costs can drift with usage.
- **Fly.io:** cheap, global regions, but more config (machines, volumes).
- **Hetzner:** cheapest raw compute; you own OS, backups, TLS, security patching.
- **DigitalOcean:** predictable managed services; pricier at small scale.
- **Vercel:** ideal for the **static** frontend only; not for the Express backend or PG/Redis.

## 4. Recommended architecture
**Render** for backend + **Render managed Postgres** + **Render Redis**, **Vercel (or Render Static Site / Cloudflare Pages)** for the frontend, **Cloudinary** for images, **Resend** (or any SMTP) for email. Region: **EU (Frankfurt/Paris)** for Moroccan latency.

## 5. Why it fits COSAN
- Managed TLS + GitHub auto-deploy + health checks match our Docker/`start:prod` + `/api/health`.
- Isolated staging PG/Redis keeps production data untouched.
- Static frontend stays vanilla (no build), served over HTTPS with a configurable API URL.
- Costs stay low (~$5–25/mo) and every piece has a free tier to validate before paying.
