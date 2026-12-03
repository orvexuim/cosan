import crypto from 'crypto';
import { ApiError } from '../utils/ApiError.js';
import { csrfCookieOptions } from '../config/cookies.js';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
export const CSRF_COOKIE = 'csrfToken';
export const CSRF_HEADER = 'x-csrf-token';

const timingSafeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
};

/**
 * Ensure every client receives a CSRF token cookie (double-submit pattern).
 */
export const issueCsrfToken = (req, res, next) => {
  let token = req.cookies?.[CSRF_COOKIE];
  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie(CSRF_COOKIE, token, { ...csrfCookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
  }
  req.csrfToken = token;
  next();
};

/**
 * Enforce CSRF for cookie-authenticated state-changing requests.
 *
 * CSRF only applies when the browser automatically attaches credentials
 * (session cookies). Requests authenticated via the Authorization: Bearer
 * header are not vulnerable to CSRF, and unauthenticated requests (no session
 * cookie) have nothing to forge, so both are exempt.
 */
export const csrfProtection = (req, res, next) => {
  if (!UNSAFE_METHODS.has(req.method)) return next();

  const hasBearer = (req.headers.authorization || '').startsWith('Bearer ');
  if (hasBearer) return next();

  const hasSessionCookie = Boolean(req.cookies?.accessToken || req.cookies?.refreshToken);
  if (!hasSessionCookie) return next();

  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.headers[CSRF_HEADER];

  if (!cookieToken || !headerToken || !timingSafeEqual(cookieToken, headerToken)) {
    return next(new ApiError(403, 'Invalid or missing CSRF token'));
  }
  return next();
};

export default { issueCsrfToken, csrfProtection, CSRF_COOKIE, CSRF_HEADER };
