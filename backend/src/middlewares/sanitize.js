/**
 * Lightweight stored-XSS input sanitizer (replaces deprecated xss-clean).
 *
 * Strips <script> blocks and inline event handlers from string values in
 * req.body / req.params without HTML-encoding normal text, so legitimate
 * content (accents, quotes, markup in product copy) is preserved.
 */
const SCRIPT_BLOCK = /<script\b[^>]*>[\s\S]*?<\/script>/gi;
const INLINE_HANDLER = /\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;

const cleanString = (value) =>
  value.replace(SCRIPT_BLOCK, '').replace(INLINE_HANDLER, '');

const sanitizeValue = (value) => {
  if (typeof value === 'string') return cleanString(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      value[key] = sanitizeValue(value[key]);
    }
    return value;
  }
  return value;
};

export const sanitizeInput = (req, res, next) => {
  if (Buffer.isBuffer(req.body)) return next(); // raw webhook payloads
  if (req.body && typeof req.body === 'object') req.body = sanitizeValue(req.body);
  if (req.params && typeof req.params === 'object') req.params = sanitizeValue(req.params);
  next();
};

export default sanitizeInput;
