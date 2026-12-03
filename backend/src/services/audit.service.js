import { prisma } from '../config/database.js';
import { logger } from '../utils/logger.js';

/**
 * Audit logging service — best-effort, append-only.
 *
 * Records sensitive actions (auth events, admin changes, order operations).
 * Never throws: a failure to write an audit log must not break the request.
 * Sensitive keys are scrubbed so passwords, tokens and payment secrets are
 * never persisted.
 */

const SENSITIVE_KEY_PATTERNS = [
  'password', 'passwd', 'token', 'authorization', 'secret',
  'card', 'cvv', 'cvc', 'clientsecret', 'stripepaymentintentid',
  'paypalorderid', 'refreshtoken', 'accesstoken', 'apikey',
];

const scrub = (value) => {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(scrub);

  const out = {};
  for (const [key, val] of Object.entries(value)) {
    const lower = key.toLowerCase();
    if (SENSITIVE_KEY_PATTERNS.some((p) => lower.includes(p))) {
      out[key] = '[REDACTED]';
    } else if (val && typeof val === 'object') {
      out[key] = scrub(val);
    } else {
      out[key] = val;
    }
  }
  return out;
};

export const auditService = {
  /**
   * Write an audit entry. Resolves regardless of outcome.
   */
  async log({
    action,
    entity,
    entityId = null,
    actorId = null,
    actorEmail = null,
    ip = null,
    userAgent = null,
    metadata = null,
  }) {
    try {
      await prisma.auditLog.create({
        data: {
          action,
          entity,
          entityId,
          actorId,
          actorEmail,
          ip,
          userAgent,
          metadata: metadata ? scrub(metadata) : undefined,
        },
      });
    } catch (err) {
      logger.error(`Audit log write failed for action=${action}: ${err.message}`);
    }
  },

  /**
   * Convenience wrapper that extracts actor/ip/userAgent from an Express req.
   */
  async fromRequest(req, { action, entity, entityId = null, metadata = null }) {
    const actor = req.user || {};
    return this.log({
      action,
      entity,
      entityId,
      actorId: actor.id || null,
      actorEmail: actor.email || null,
      ip: req.ip || req.headers['x-forwarded-for'] || null,
      userAgent: req.headers['user-agent'] || null,
      metadata,
    });
  },
};

export default auditService;
