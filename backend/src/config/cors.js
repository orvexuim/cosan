import config from './env.js';

const raw = process.env.CORS_ORIGIN || '';
const allowlist = raw.split(',').map((s) => s.trim()).filter(Boolean);
const isProd = config.app.env === 'production';

const LOCALHOST = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * CORS options with an explicit origin allowlist.
 * Never combines a wildcard origin with credentials (an invalid/unsafe combo).
 * Configure allowed origins via the comma-separated CORS_ORIGIN env var.
 */
export const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true); // non-browser (curl, same-origin)
    if (allowlist.includes(origin)) return callback(null, true);
    if (!isProd && LOCALHOST.test(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Request-ID'],
  maxAge: 600,
};

export default corsOptions;
