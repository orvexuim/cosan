# COSMAN Production Deployment Guide

This comprehensive guide outlines the step-by-step production deployment process for the **COSMAN** platform. COSMAN utilizes a decoupled architecture with a static, edge-optimized frontend, a containerized or managed Node.js backend, a PostgreSQL database, a high-performance Redis cache, and several third-party integrations (Stripe, PayPal, Cloudinary, SMTP).

---

## Architecture Overview

```
                      +-----------------------------+
                      |       End User / Browser     |
                      +-----------------------------+
                         /                       \
             HTTPS (cosman.com)            HTTPS (api.cosman.com)
                       /                           \
         +--------------------------+     +--------------------------+
         |     Vercel CDN Edge      |     |  Railway / Render Host   |
         |  (Static Assets, HTML)   |     |    (Node.js / Express)   |
         +--------------------------+     +--------------------------+
                                                      |
                                          +-----------+-----------+
                                         /            |            \
                           PostgreSQL (SSL)       TLS (rediss://)   HTTPS APIs
                                       /              |              \
                +-------------------------+   +---------------+   +-------------------+
                |     Supabase / Neon     |   |    Upstash    |   | Cloudinary, SMTP, |
                |  (Managed PostgreSQL)   |   | (Redis Cache) |   |   Stripe, PayPal  |
                +-------------------------+   +---------------+   +-------------------+
```

- **Frontend**: Deployed on **Vercel** as a static, CDN-edge distributed application. It communicates directly with the backend API.
- **Backend**: Hosted on **Railway** (or alternatively **Render**) as a containerized or native Node.js application running behind a reverse proxy.
- **Database**: **Supabase** or **Neon** managed PostgreSQL instance. Direct connection is used for migrations, and a connection pooler is used for application runtime.
- **Cache / Session Store**: **Upstash** managed Serverless Redis running with forced TLS encryption.
- **Domains**: 
  - Main Site: `cosman.com` and `www.cosman.com`
  - API Site: `api.cosman.com`
- **DNS / Edge**: Managed via **Cloudflare** for secure DNS resolution, DDoS protection, edge caching, and SSL termination.

---

## Prerequisites

Before beginning the deployment, ensure you have active accounts and access credentials for the following platforms:

1. **GitHub Repository**: Write/admin access to the COSMAN code repository to configure CI/CD actions and deployment hooks.
2. **Vercel Account**: For deploying the frontend build.
3. **Railway or Render Account**: For hosting the Node.js backend.
4. **Supabase or Neon Account**: For the production PostgreSQL database.
5. **Upstash Account**: For setting up the serverless Redis cache.
6. **Domain Registrar / Cloudflare**: Access to the DNS management panel for `cosman.com` to configure routing records.
7. **Third-party integrations**:
   - **Cloudinary** account for image hosting and media transformations.
   - **Stripe** and **PayPal** developer accounts for payment processing.
   - **SMTP Relay Service** (e.g., SendGrid, Mailgun, or Resend) for system emails.

---

## Step 1: Database Setup (Supabase / Neon)

COSMAN uses Prisma ORM to manage database schemas and migrations. It requires separate connection strings for migration operations and runtime pool execution to avoid connection exhaustion in serverless or highly concurrent environments.

### 1. Provision the Database
1. Log in to your **Supabase** dashboard and click **New Project**.
2. Set your **Project Name** to `cosman-production`, select a strong password, and choose a region close to your backend hosting region (e.g., `us-east-1` or `eu-central-1`).
3. Wait for the database provision to complete.

### 2. Retrieve Connection Strings
Navigate to **Project Settings** -> **Database** in Supabase and locate the Connection Strings:
- **Direct Connection URL (Transaction/Session/Direct)**:
  - Format: `postgresql://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres`
  - Use this for the `DATABASE_URL` environment variable used during build, generation, and migration tasks.
- **Pooled Connection URL (Transaction Mode)**:
  - Format: `postgresql://postgres:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true`
  - Use this for the `DATABASE_URL_POOL` environment variable at runtime to handle client connections efficiently.

### 3. Apply Schema Migrations
From your local machine or build runner with access to the direct database:
1. Ensure your local `.env` contains the direct connection URL:
   ```bash
   DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres"
   ```
2. Run the Prisma migration deploy command:
   ```bash
   cd backend
   npx prisma migrate deploy
   ```
   *Note: Never use `prisma migrate dev` in a production environment, as it may prompt to reset or alter production databases.*

### 4. Seed Initial Data
Populate lookup tables, default admin configurations, and product categories:
```bash
npm run seed
```

---

## Step 2: Redis Setup (Upstash)

To ensure rapid response times, COSMAN uses Redis for session tracking, server-side caching, and API rate-limiting. **Upstash** is the recommended serverless Redis option due to its serverless model and built-in TLS security.

1. Log in to the **Upstash Console** and click **Create Database**.
2. Enter `cosman-cache` as the database name, select the primary region matching your database/backend, and enable **TLS (SSL)** support (mandatory).
3. Under the database details page, locate the **Redis Connect URL**.
4. Retrieve the secure connection string starting with `rediss://` (the double 's' denotes TLS):
   ```
   rediss://default:[TOKEN]@YOUR-DB.upstash.io:6379
   ```
   *Warning: Ensure the protocol is `rediss://` and not `redis://` to prevent unencrypted transit of session details and rate-limit data.*

---

## Step 3: Backend Deployment (Railway)

**Railway** is the preferred hosting platform for the COSMAN Node.js API server, providing automated container packaging, custom domain SSL provisioning, and easy health monitoring.

### 1. Connect Codebase
1. Log in to the **Railway Dashboard** and click **New Project** -> **Deploy from GitHub**.
2. Select your COSMAN repository.
3. In the project creation modal, select the **`backend`** directory as the root directory.

### 2. Set Up Build and Deploy Configurations
Railway automatically detects Node.js, but manual checks should confirm the following:
- **Start Command**: `npm run migrate && npm start` (runs pending migrations before executing the Node runtime).
- **Custom Domain**: Navigate to the service's **Settings** tab, select **Custom Domains**, and add `api.cosman.com`. Note the generated target URL (e.g., `cosman-backend.up.railway.app`) for DNS CNAME target mapping.
- **Health Check Path**: Set the health check path to `/api/health` with an initial delay of `15` seconds to allow database connection handshakes to complete.

### 3. Environment Variables
Add the following configuration variables inside the **Variables** tab on Railway (refer to the Environment Variables section below for exact formats):
- `PORT` (e.g., `8080`)
- `NODE_ENV` (`production`)
- `APP_URL` (`https://api.cosman.com`)
- `CORS_ORIGIN` (`https://cosman.com,https://www.cosman.com`)
- `DATABASE_URL` (Direct Supabase URL)
- `DATABASE_URL_POOL` (Pooled Supabase URL)
- `REDIS_URL` (Upstash connection string)
- *All JWT, Cloudinary, Stripe, PayPal, Email, and Logging keys (detailed in Section 9).*

---

## Step 3 Alternative: Backend Deployment (Render)

If deploying to **Render** instead of Railway, follow these steps to configure a Web Service.

### 1. Create Web Service
1. Log in to **Render**, click **New +** -> **Web Service**.
2. Connect your GitHub repository.
3. Configure the following basic settings:
   - **Name**: `cosman-backend`
   - **Region**: Select the region closest to your database.
   - **Branch**: `main`
   - **Root Directory**: `backend`
   - **Runtime**: `Node`

### 2. Configure Build & Run Commands
- **Build Command**: `npm install && npx prisma generate`
- **Start Command**: `npm run migrate && npm start`
- **Plan**: Select your appropriate CPU/RAM subscription (at least 512MB RAM recommended for production Prisma instances).

### 3. Add Custom Domain and Health Checks
- Navigate to **Settings** -> **Custom Domains** and add `api.cosman.com`. Note the Render target address (e.g., `cosman-backend.onrender.com`).
- Scroll down to **Advanced** -> **Health Check Path** and set it to `/api/health`.

### 4. Set Environment Variables
Navigate to the **Environment** tab and add all required environment variables individually, or upload a `.env` file containing the configuration values specified in the Environment Variables Reference.

---

## Step 4: Frontend Deployment (Vercel)

Vercel provides top-tier performance for COSMAN's pure static HTML, CSS, and client-side JavaScript assets.

### 1. Import Project
1. Open the **Vercel Dashboard**, click **Add New** -> **Project**.
2. Import your COSMAN repository.
3. Configure project settings:
   - **Project Name**: `cosman-frontend`
   - **Root Directory**: `frontend` (Click edit and select the `frontend` folder).
   - **Framework Preset**: Select `Other` (This tells Vercel it is a pure static site).
   - **Build Command**: Leave blank (no compilation is needed for these static assets).
   - **Output Directory**: `./` (This points to the root of the `frontend` folder, serving files directly).

### 2. Configure Environment Variables
Expand the environment variables dropdown and add:
- **`API_BASE_URL`**: `https://api.cosman.com/api`

### 3. Assign Production Domains
1. After the initial build finishes, go to **Project Settings** -> **Domains**.
2. Add your production domain: `cosman.com`.
3. Add the subdomain `www.cosman.com` and ensure it is configured to redirect to `cosman.com` (or vice-versa, depending on preference).
4. Vercel will display the target IP and CNAME record details needed for step 5.

---

## Step 5: Custom Domain & DNS Setup

To successfully bind all platforms under a single domain namespace (`cosman.com`), DNS records must be configured in your domain registrar or CDN service (Cloudflare is recommended).

### 1. Recommended Cloudflare Setup
1. Point your domain’s Name Servers (NS) at your domain registrar to Cloudflare's assigned nameservers.
2. In the Cloudflare DNS dashboard, add the following records:

| Type | Name | Content / Target | Proxy Status | Description |
|---|---|---|---|---|
| **A** | `@` (cosman.com) | `76.76.21.21` | DNS Only (Gray Cloud) | Points main domain to Vercel IP |
| **CNAME** | `www` | `cname.vercel-dns.com` | DNS Only (Gray Cloud) | Points www subdomain to Vercel |
| **CNAME** | `api` | *Your Railway or Render target URL* | Proxied (Orange Cloud) | Points API subdomain to Backend; provides Cloudflare DDoS and caching |

*Note on SSL: Ensure Cloudflare SSL/TLS configuration is set to **"Full"** or **"Full (Strict)"** to avoid redirect loops, as Vercel/Railway/Render generate their own automatic SSL certificates.*

---

## Step 6: CI/CD Setup (GitHub Actions)

COSMAN is configured with continuous integration and continuous deployment pipelines using GitHub Actions. The workflow files reside in `.github/workflows/`.

### 1. Configure Repository Secrets
Navigate to your GitHub repository -> **Settings** -> **Secrets and variables** -> **Actions** and add the following secrets:

- **`DATABASE_URL`**: Direct connection string to Supabase for Prisma migrations during deploy.
- **`REDIS_URL`**: Secure connection string to Upstash.
- **`VERCEL_TOKEN`**: Vercel Personal Access Token generated under your Vercel account settings.
- **`VERCEL_ORG_ID`**: Found in your Vercel team/account settings.
- **`VERCEL_PROJECT_ID`**: Found in your Vercel frontend project settings page.
- **`RAILWAY_TOKEN`**: Production deploy token generated in your Railway Project Settings (or `RENDER_API_KEY` + `RENDER_SERVICE_ID` if using Render).

### 2. Automation Architecture
- **Continuous Integration (CI)**: Triggers on every Pull Request to the `main` branch. It runs code linting, security scans, and Jest test suites.
- **Continuous Deployment (CD)**: Triggers on every push to the `main` branch. It:
  1. Installs dependencies and verifies backend types.
  2. Runs migrations against the production database (`npx prisma migrate deploy`).
  3. Deploys the updated Node.js container to Railway or Render.
  4. Bundles, uploads, and purges the edge cache for the static frontend on Vercel.

---

## Step 7: Docker Production Deployment (Self-Hosted Alternative)

For self-hosted virtual machines (AWS EC2, DigitalOcean Droplet, Hetzner), COSMAN includes a production-ready Docker configuration.

### 1. Set Up Production Configuration Files
Create your production environment configuration file at `backend/.env.production` containing all production variables, then copy `docker-compose.prod.yml` to the root directory.

### 2. Launch Stack
Execute the compose build and start commands:
```bash
docker-compose -f docker-compose.prod.yml up -d --build
```
This launches:
- Node.js backend cluster with scale configurations.
- Nginx reverse-proxy server mapping ports `80` and `443`.
- Internal health checks to guarantee zero-downtime restarts.

### 3. Nginx and SSL Configuration (Certbot)
To obtain automatic Let's Encrypt certificates on a self-hosted instance, map custom domains in Nginx and configure Certbot:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d cosman.com -d www.cosman.com -d api.cosman.com
```

---

## Step 8: Monitoring & Logging

Reliable production instances require thorough observability pipelines. Set up the following tools immediately upon launch:

1. **Winston Logger System**:
   - Backend logging output is organized via Winston into `backend/logs/access.log` and `backend/logs/error.log`.
   - Ensure the server host allows write access to these files, or forward standard out stream directly.
2. **Platform Logs**:
   - **Railway / Render logs stream**: View real-time console prints inside your host panel.
   - For aggregated and retained logs, configure log drain forwarders (such as **Logtail** or **Papertrail**) in the host dashboard.
3. **Sentry Error Tracking**:
   - Initialize Sentry in your Node.js backend using the `SENTRY_DSN` variable. This automatically intercepts unhandled exceptions, database deadlock failures, and slow REST endpoints.
4. **Health Monitoring Alerts**:
   - Configure external monitors (e.g., Uptime Robot, Better Stack) to call `GET https://api.cosman.com/api/health` every 60 seconds. This returns `{ status: "ok" }` and database connection check stats. Set up notifications for non-200 responses.

---

## Post-Deployment Checklist

Before public release, perform the following validation steps:

- [ ] **API Health Check**: Access `https://api.cosman.com/api/health` and verify HTTP status code is `200` with database connected.
- [ ] **API Documentation**: Access OpenAPI documentation at `https://api.cosman.com/api/docs` to ensure endpoint schemas generate correctly.
- [ ] **CORS Settings**: Open browser console on `https://cosman.com` and run a test API request. Verify no CORS blocks occur and `Access-Control-Allow-Origin` matches exactly.
- [ ] **SSL Validity Check**: Ensure SSL certificates are active, valid, and secure across all domains (`api.`, `www.`, `@`).
- [ ] **DNS Propagation Verification**: Run `dig cosman.com` and verify the returned records point to Vercel/Cloudflare.
- [ ] **Stripe Webhook Registration**:
  - Register `https://api.cosman.com/api/payments/stripe/webhook` inside the Stripe Dashboard under production webhook settings.
  - Set specific events to listen for: `checkout.session.completed`, `payment_intent.succeeded`.
- [ ] **PayPal Webhook Registration**: Register `https://api.cosman.com/api/payments/paypal/webhook` in the PayPal Developer dashboard.
- [ ] **Email System Integrity**: Attempt user signup and password reset. Verify that transactional emails are received without spam classifications.
- [ ] **Cloudinary Media Upload**: Upload a product image in the admin panel. Confirm image successfully uploads to Cloudinary storage and loads through the CDN.
- [ ] **Rate Limiting Action**: Make 100 fast requests to an endpoint and verify the API blocks and returns HTTP status `429 Too Many Requests`.
- [ ] **Sentry integration**: Trigger a test error endpoint and verify alerts trigger in the Sentry dashboard.
