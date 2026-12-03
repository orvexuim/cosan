# COSMAN Environment Variables Reference

This document serves as the absolute source of truth for the environment variables configuration required across all deployment surfaces of the COSMAN application (Vercel, Railway, Render, Docker, Local).

---

## Environment Variables Directory

The environment variables are divided into logical modules based on the service/system they configure.

| Variable Name | Required | Target System | Recommended Value / Format | Description |
|---|---|---|---|---|
| **Server Configuration** | | | | |
| `PORT` | Yes | Backend | `8080` (or `3000`) | The port the Express application server binds to. |
| `NODE_ENV` | Yes | Backend | `production` / `development` | Dictates runtime characteristics (performance optimization, verbose stack traces). |
| `APP_URL` | Yes | Backend | `https://api.cosman.com` | Full, secure canonical URL of the deployed API backend. |
| `APP_NAME` | No | Backend | `COSMAN API` | System identifier string used in mail templates and logs. |
| `CORS_ORIGIN` | Yes | Backend | `https://cosman.com,https://www.cosman.com` | Comma-separated whitelist of allowed cross-origin request headers. |
| **Database Configuration** | | | | |
| `DATABASE_URL` | Yes | Backend | `postgresql://user:pass@db-ref.supabase.co:5432/postgres` | Direct connection string. Must be used for migrations and schema applications. |
| `DATABASE_URL_POOL` | No | Backend | `postgresql://user:pass@pooler.supabase.com:6543/postgres?pgbouncer=true` | Connection pooled connection string. Highly recommended for runtime. |
| **Redis Configuration** | | | | |
| `REDIS_URL` | Yes | Backend | `rediss://default:token@db-ref.upstash.io:6379` | Cache connection string. Use `rediss://` (double s) for TLS. |
| **Authentication (JWT)** | | | | |
| `JWT_SECRET` | Yes | Backend | *High-entropy random hex string (64 characters)* | Secret key used to sign client Access Tokens. |
| `JWT_REFRESH_SECRET` | Yes | Backend | *High-entropy random hex string (64 characters)* | Secret key used to sign client Refresh Tokens. |
| `JWT_EXPIRES_IN` | Yes | Backend | `15m` | Token validity duration for client-side API requests. |
| `JWT_REFRESH_EXPIRES_IN`| Yes | Backend | `7d` | Refresh token validity duration. |
| **Media (Cloudinary)** | | | | |
| `CLOUDINARY_CLOUD_NAME`| Yes | Backend | `cosman-media` | Cloudinary organization/cloud identifier. |
| `CLOUDINARY_API_KEY` | Yes | Backend | `123456789012345` | API Key provided in the Cloudinary dashboard. |
| `CLOUDINARY_API_SECRET`| Yes | Backend | `abcde-12345-fghij-67890` | API Secret. Keep extremely secure. |
| **Email (SMTP)** | | | | |
| `SMTP_HOST` | Yes | Backend | `smtp.sendgrid.net` (or Mailgun/Resend) | Hostname of the transactional email service. |
| `SMTP_PORT` | Yes | Backend | `587` (TLS) or `465` (SSL) | Communication port for outgoing SMTP. |
| `SMTP_USER` | Yes | Backend | `apikey` | Username for SMTP service authentication. |
| `SMTP_PASS` | Yes | Backend | `SG.your_sendgrid_key` | Secure password/API token for mailer authentication. |
| **Payment Gateway (Stripe)** | | | | |
| `STRIPE_SECRET_KEY` | Yes | Backend | `sk_live_51...` | Private Stripe API key for capturing card intents. |
| `STRIPE_WEBHOOK_SECRET`| Yes | Backend | `whsec_...` | Verification secret to validate incoming webhook payloads. |
| **Payment Gateway (PayPal)**| | | | |
| `PAYPAL_CLIENT_ID` | Yes | Backend | `AbCdEfGh...` | Client ID from the PayPal Developer Portal. |
| `PAYPAL_CLIENT_SECRET`| Yes | Backend | `EnG_your_secret...` | Client Secret from PayPal Developer Portal. |
| `PAYPAL_MODE` | Yes | Backend | `live` / `sandbox` | Sets PayPal environment target. |
| **Logging & Sentry** | | | | |
| `LOG_LEVEL` | No | Backend | `info` / `warn` / `error` | Minimum logging level for Winston logger stdout/file output. |
| `SENTRY_DSN` | No | Backend | `https://sentry-token@sentry.io/12345` | Remote error monitoring endpoint. |
| **Frontend Configuration**| | | | |
| `API_BASE_URL` | Yes | Frontend | `https://api.cosman.com/api` | Base API router endpoint fetched by client browsers. |

---

## Detailed Variable Specifications & Security Practices

### 1. Database Variables (`DATABASE_URL` vs `DATABASE_URL_POOL`)
Prisma relies on direct connections during schema alterations (`npx prisma migrate deploy`), as transaction poolers (like PgBouncer) do not support the explicit locking commands required during DDL execution.
- Set `DATABASE_URL` as a direct link (usually on port `5432`).
- Set `DATABASE_URL_POOL` for your production environment settings on port `6543` (transaction mode) to avoid database exhaust under high connection volumes.

### 2. Redis Connection String Security (`REDIS_URL`)
Since COSMAN deals with session variables and API rate limiting on Redis, unencrypted traffic presents a critical threat.
- **TLS Protocol Required**: Ensure your connection URI begins with `rediss://` rather than `redis://`. This tells Node-Redis to establish an SSL connection.

### 3. High-Entropy JWT Secrets
Do not use readable string values for JWT encryption. Generate unique, 64-character hexadecimal keys from your command line:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Use two different secrets for `JWT_SECRET` and `JWT_REFRESH_SECRET` to prevent token escalation attacks.

### 4. Stripe & PayPal Webhook Signature Verifiers
- **Stripe**: Do not use your regular Stripe API keys for `STRIPE_WEBHOOK_SECRET`. This value must be retrieved from the **Webhooks** section of the Stripe Dashboard *after* you register your webhook URL (`https://api.cosman.com/api/payments/stripe/webhook`). It always begins with `whsec_`.
- **PayPal**: Make sure `PAYPAL_MODE` is explicitly set to `live` in production. Setting this incorrectly can result in valid transactions getting approved on Sandbox without actual currency transfer.

---

## Example Configurations

### Production Backend Environment File (`/app/backend/.env.production`)
```ini
PORT=8080
NODE_ENV=production
APP_URL=https://api.cosman.com
APP_NAME="COSMAN Production API"
CORS_ORIGIN="https://cosman.com,https://www.cosman.com"

# DB
DATABASE_URL="postgresql://postgres:production_secure_pass@db.abcde.supabase.co:5432/postgres"
DATABASE_URL_POOL="postgresql://postgres:production_secure_pass@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true"

# Cache
REDIS_URL="rediss://default:upstash_token@us1-fine-snail-40000.upstash.io:6379"

# Security
JWT_SECRET="2bf3d9be5bda47ef1fcf81d5872d54e8cbba6e9198bca4cb09148d4fb98471e4"
JWT_REFRESH_SECRET="9c73e86c12fb3e74653bfa691a5dbfe048e78bc8a9b2ea510de12e3e5bc351bf"
JWT_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# Media
CLOUDINARY_CLOUD_NAME="cosman-media"
CLOUDINARY_API_KEY="741258963254125"
CLOUDINARY_API_SECRET="c_892hbfeuyh_198hdw8u9dh03"

# Transactional Mailer
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT=587
SMTP_USER="apikey"
SMTP_PASS="SG.production_token_here"

# Payments
STRIPE_SECRET_KEY="sk_live_51P0..."
STRIPE_WEBHOOK_SECRET="whsec_abc123xyz..."
PAYPAL_CLIENT_ID="A_production_client_id_here"
PAYPAL_CLIENT_SECRET="E_production_client_secret_here"
PAYPAL_MODE="live"

# Ops
LOG_LEVEL="info"
SENTRY_DSN="https://sentry-key@sentry.io/450000"
```

### Production Frontend Environment File (`/app/frontend/.env.production`)
```ini
API_BASE_URL="https://api.cosman.com/api"
```
