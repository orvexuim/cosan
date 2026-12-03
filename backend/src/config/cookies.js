import config from './env.js';

const isProd = config.app.env === 'production';

/**
 * Cookie options for session tokens (httpOnly, secure in prod).
 * Cross-site (api.cosman.com <-> cosman.com) requires SameSite=None + Secure
 * in production; localhost uses Lax without Secure.
 */
export const sessionCookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'lax',
  path: '/',
};

/**
 * CSRF token cookie must be readable by the browser JS (double-submit pattern),
 * so httpOnly is false. It carries no secret beyond the CSRF value itself.
 */
export const csrfCookieOptions = {
  httpOnly: false,
  secure: isProd,
  sameSite: isProd ? 'none' : 'lax',
  path: '/',
};
