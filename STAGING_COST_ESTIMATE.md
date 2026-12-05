# COSAN — Staging Cost Estimate

> Estimates only (no purchase). Assumption: **1 USD ≈ 10 MAD** (illustrative, not a financial quote).

| Component | Free tier | Recommended staging | USD/mo | MAD/mo* |
|---|---|---|---|---|
| Frontend (Vercel/CF Pages) | ✅ | Hobby | $0 | 0 |
| Backend (Render/Railway) | sleeps | Starter | $5–7 | 50–70 |
| Managed PostgreSQL | 90d/trial | Basic | $0–7 | 0–70 |
| Managed Redis | ✅ small | Starter | $0–10 | 0–100 |
| Images (Cloudinary) | 25 GB | Free | $0 | 0 |
| Email (Resend) | 3k/mo | Free | $0 | 0 |
| Domain (later) | — | .com ~$12/yr | ~$1 | ~10 |
| **Total (staging)** | | | **$0–25** | **0–250** |

*MAD = USD × 10 (assumption). Free tiers have limits (sleep, DB expiry, connection caps). Paid staging ≈ **$15–25/mo (~150–250 MAD)** for stable, always-on.
