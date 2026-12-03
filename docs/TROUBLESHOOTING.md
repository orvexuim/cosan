# COSMAN Production Troubleshooting Guide

This guide details resolutions for common deployment errors, runtime bugs, and infrastructure failures in the COSMAN application.

---

## 1. Prisma Migration Failures

### Symptom: `P1001: Can't reach database server` or Migration Fails on Deploys
- **Cause 1**: The database connection is blocked by network firewalls.
- **Cause 2**: The build runner is using the pooled database connection string (`DATABASE_URL_POOL`) on port `6543` instead of the direct migration string (`DATABASE_URL`).
- **Cause 3**: Host limits on connections are exhausted.

#### Resolutions:
1. **Verify Connection String**: Ensure that during migrations, the process executes with `DATABASE_URL` configured to the direct Supabase port (`5432`). Confirm that `?pgbouncer=true` is **not** present in the migration connection string.
2. **Network Whitelisting**: If utilizing Supabase or Neon, make sure your database security settings do not restrict access to specific IP ranges unless your build runner (e.g., GitHub Actions) uses a static proxy IP.
3. **Reset Lock Table**: If a previous migration crashed midway, Prisma might hold an active lease lock. Check the `_prisma_migrations` table in your database and delete the lock record if it remains stuck.
4. **Manual Run**: Check direct database accessibility using `psql`:
   ```bash
   psql "postgresql://postgres:password@db.reference.supabase.co:5432/postgres" -c "\dt"
   ```

---

## 2. CORS (Cross-Origin Resource Sharing) Errors

### Symptom: API Requests Blocked by Browser; Console Displays CORS Security Alerts
- **Cause**: The backend is configured with incorrect allowed origin endpoints, or browser clients are reaching subdomains missing from the backend config list.

#### Resolutions:
1. **Inspect Allowed Origins**: The `CORS_ORIGIN` environment variable in the backend must exactly match the frontend domains, including protocol (`https://`) and excluding trailing slashes.
   - *Incorrect*: `CORS_ORIGIN="cosman.com"` (missing protocol)
   - *Incorrect*: `CORS_ORIGIN="https://cosman.com/"` (trailing slash matches fail)
   - *Correct*: `CORS_ORIGIN="https://cosman.com,https://www.cosman.com"`
2. **Verify Port Mismatch (Development)**: When troubleshooting local configurations, remember that `localhost:3000` is fundamentally different from `127.0.0.1:3000` to the browser's origin-matching engine. Ensure your development CORS parameters match exactly.
3. **Response Headers Check**: Run `curl -I -H "Origin: https://cosman.com" https://api.cosman.com/api/health` and verify the output contains:
   ```http
   Access-Control-Allow-Origin: https://cosman.com
   Access-Control-Allow-Credentials: true
   ```

---

## 3. JWT Secret Mismatch & Session Loss

### Symptom: Users are Suddenly Logged Out; Authentication Tokens are Consistently Rejected
- **Cause 1**: The server cluster runs multi-container environments without synchronized static environment variables, generating local runtime keys instead of reading from configuration.
- **Cause 2**: `JWT_SECRET` and `JWT_REFRESH_SECRET` mismatch or are shared.

#### Resolutions:
1. **Ensure Key Consistency**: Confirm that all server instances on Railway/Render possess identical static environment variables for `JWT_SECRET` and `JWT_REFRESH_SECRET`.
2. **Verify Expiries**: Ensure `JWT_EXPIRES_IN` uses a format recognized by `jsonwebtoken` (such as `15m` for 15 minutes, `7d` for 7 days).
3. **Never Share Secrets**: Confirm that `JWT_SECRET` and `JWT_REFRESH_SECRET` are set to entirely different, high-entropy 64-character hex strings to prevent token validation spoofing.

---

## 4. Redis Connection Issues (Upstash TLS)

### Symptom: `Error: Connection lost` or `ECONNREFUSED` or App Freezes on Boot
- **Cause 1**: Standard Redis clients assume unencrypted TCP (`redis://`) on port `6379`. However, Upstash databases with SSL enabled require explicit TLS connections (`rediss://`).
- **Cause 2**: Connection pool limit reached.

#### Resolutions:
1. **Force SSL Scheme**: Verify that `REDIS_URL` begins with `rediss://` (note the double **`s`**).
2. **Configure Node-Redis Client**:
   Ensure your backend database initialization script configures secure socket options if manually parsing:
   ```javascript
   const client = createClient({
     url: process.env.REDIS_URL,
     socket: {
       tls: true,
       rejectUnauthorized: false // Required if certificate verification fails in containerized spaces
     }
   });
   ```
3. **Monitor Connections**: Check Upstash console for concurrent connection spikes. If reaching limits, adjust your application rate-limiter windows to decrease request frequency.

---

## 5. Cloudinary Upload Failures

### Symptom: Admin Panel Media Upload Fails; Backend Logs Cloudinary Signature Rejections
- **Cause 1**: Incorrect Cloudinary configuration credentials.
- **Cause 2**: File sizes exceed API or service package limitations.

#### Resolutions:
1. **Validate Keys**: Confirm that `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are loaded correctly.
2. **Check Server-Side File Limits**: Ensure middleware (like `multer` or `body-parser`) is configured to accept the payload sizes being uploaded. In Express:
   ```javascript
   app.use(express.json({ limit: '10mb' }));
   app.use(express.urlencoded({ limit: '10mb', extended: true }));
   ```
3. **Verify Upload Preset**: If your code requires an unsigned or signed upload preset, ensure the preset name configured in the environment variables exists in your Cloudinary Dashboard under Settings -> Upload -> Upload presets.

---

## 6. Stripe Webhook Signature Verification Failures

### Symptom: Payments Clear on Stripe but Order Status in COSMAN remains "Pending"
- **Cause 1**: `STRIPE_WEBHOOK_SECRET` does not match the secret of the registered webhook endpoint.
- **Cause 2**: Webhook body payload is parsed incorrectly by backend body-parser middleware.

#### Resolutions:
1. **Retrieve the Correct Secret**: Do not use the general API secret key (`sk_live_...`) for the webhook. Navigate to Stripe Dashboard -> **Developers** -> **Webhooks**, select your endpoint, and click **Reveal Signing Secret**. Use this value (starts with `whsec_`) for `STRIPE_WEBHOOK_SECRET`.
2. **Preserve Raw Body**: Stripe signature verification requires the unmodified, raw body string. Ensure your raw webhook route bypasses standard JSON body parsers:
   ```javascript
   // Webhook route must come BEFORE global bodyParser configurations
   app.post('/api/payments/stripe/webhook', express.raw({ type: 'application/json' }), (req, res) => {
     const sig = req.headers['stripe-signature'];
     // verification steps...
   });
   ```

---

## 7. Domain Name / DNS Propagation Issues

### Symptom: `site can't be reached` or `ERR_NAME_NOT_RESOLVED` after Domain Updates
- **Cause 1**: DNS changes have not propagated across world servers.
- **Cause 2**: Cloudflare proxy mismatch (Orange vs Gray cloud settings).

#### Resolutions:
1. **Verify Propagation**: Use diagnostic terminal tools to track propagation:
   ```bash
   dig cosman.com
   nslookup api.cosman.com 8.8.8.8
   ```
2. **Resolve Cloudflare SSL Loops**: If your Cloudflare SSL setting is "Flexible", Cloudflare will fetch from your origin servers via port 80 (HTTP). However, Vercel and Railway automatically redirect HTTP to HTTPS, creating an infinite redirect loop.
   - **Fix**: Set Cloudflare SSL/TLS to **Full** or **Full (Strict)**.
3. **Vercel A Records**: Ensure Vercel records are set as DNS-only (Gray Clouded in Cloudflare) if experiencing initial domain verification lockouts, as Vercel needs to see its IP addresses directly to provision the SSL certificate.

---

## 8. Docker Build & Compose Failures

### Symptom: Docker Container Crashes; Build Errors on Prisma Engine Generation
- **Cause 1**: Prisma client does not match the operating system architecture inside the container.
- **Cause 2**: Environment variables are missing at build time.

#### Resolutions:
1. **Target Engine Configuration**: In your `backend/prisma/schema.prisma` file, verify that `binaryTargets` includes the appropriate operating system architecture:
   ```prisma
   generator client {
     provider      = "prisma-client-js"
     binaryTargets = ["native", "debian-openssl-3.0.x", "linux-musl-openssl-3.0.x"]
   }
   ```
2. **Docker Multi-Stage Build Best Practices**: Use multi-stage Dockerfiles to build dependencies and run tests, and copy output binaries into light alpine-based runtimes. Ensure `npx prisma generate` is executed during the image build stage to generate native bindings.
3. **Bind Ports Correctly**: Check that the port specified inside `docker-compose.prod.yml` matches the backend host server mapping (`PORT` variable and container port configuration).
