import { jest } from '@jest/globals';
import { errorHandler } from '../../src/middlewares/errorHandler.js';
import { redactUrl } from '../../src/middleware/requestLogger.js';
import { corsOptions } from '../../src/config/cors.js';

const mockRes = () => {
  const r = {};
  r.status = jest.fn(() => r);
  r.json = jest.fn(() => r);
  return r;
};

describe('HTTP security', () => {
  it('errorHandler hides raw DB error text in production', () => {
    const old = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const err = Object.assign(new Error('relation "users" does not exist — secret detail'), { code: 'P2010' });
    const res = mockRes();
    errorHandler(err, { headers: {} }, res, () => {});
    const body = res.json.mock.calls[0][0];
    expect(body.message).not.toMatch(/relation "users"/);
    process.env.NODE_ENV = old;
  });

  it('redacts sensitive query params in logged URLs', () => {
    const out = redactUrl('/api/v1/auth/reset-password?token=abc123&x=1');
    expect(out).not.toContain('abc123');
    expect(out).toContain('[REDACTED]');
  });

  it('CORS allows no-origin and denies unknown origins', (done) => {
    corsOptions.origin(undefined, (e, ok) => {
      expect(ok).toBe(true);
      corsOptions.origin('https://evil.example', (e2, ok2) => {
        expect(ok2).toBe(false);
        done();
      });
    });
  });
});
