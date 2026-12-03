import express from 'express';
import request from 'supertest';
import rateLimit from 'express-rate-limit';
import { apiLimiter, authLimiter, passwordResetLimiter } from '../../src/middlewares/rateLimiter.js';

describe('Rate limiting', () => {
  it('exports the configured limiters', () => {
    expect(apiLimiter).toBeDefined();
    expect(authLimiter).toBeDefined();
    expect(passwordResetLimiter).toBeDefined();
  });

  it('returns 429 after exceeding the limit', async () => {
    const app = express();
    app.use(rateLimit({ windowMs: 60000, max: 2, standardHeaders: true, legacyHeaders: false }));
    app.get('/x', (req, res) => res.json({ ok: true }));

    await request(app).get('/x');
    await request(app).get('/x');
    const third = await request(app).get('/x');
    expect(third.status).toBe(429);
  });
});
