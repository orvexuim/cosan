import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { issueCsrfToken, csrfProtection } from '../../src/middlewares/csrf.js';
import errorHandler from '../../src/middlewares/errorHandler.js';

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(issueCsrfToken);
  app.use(csrfProtection);
  app.get('/ping', (req, res) => res.json({ ok: true, token: req.csrfToken }));
  app.post('/mutate', (req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  return app;
};

describe('CSRF protection (double-submit cookie)', () => {
  const app = buildApp();

  it('exempts Bearer-authenticated requests', async () => {
    const res = await request(app).post('/mutate').set('Authorization', 'Bearer x').set('Cookie', 'accessToken=t');
    expect(res.status).toBe(200);
  });

  it('exempts unauthenticated requests (no session cookie)', async () => {
    const res = await request(app).post('/mutate').send({});
    expect(res.status).toBe(200);
  });

  const ALLOWED = 'http://localhost';

  it('blocks cookie-authenticated POST without CSRF header (403)', async () => {
    const res = await request(app).post('/mutate').set('Origin', ALLOWED).set('Cookie', 'accessToken=t; csrfToken=abc');
    expect(res.status).toBe(403);
  });

  it('blocks cookie-authenticated POST with mismatched CSRF header (403)', async () => {
    const res = await request(app).post('/mutate').set('Origin', ALLOWED).set('Cookie', 'accessToken=t; csrfToken=abc').set('x-csrf-token', 'zzz');
    expect(res.status).toBe(403);
  });

  it('allows cookie-authenticated POST with matching CSRF token + allowed Origin', async () => {
    const res = await request(app).post('/mutate').set('Origin', ALLOWED).set('Cookie', 'accessToken=t; csrfToken=abc').set('x-csrf-token', 'abc');
    expect(res.status).toBe(200);
  });

  it('blocks cookie-authenticated POST from a disallowed Origin even with a valid token (403)', async () => {
    const res = await request(app).post('/mutate').set('Origin', 'https://evil.example').set('Cookie', 'accessToken=t; csrfToken=abc').set('x-csrf-token', 'abc');
    expect(res.status).toBe(403);
  });

  it('blocks cookie-authenticated POST with no Origin/Referer (403)', async () => {
    const res = await request(app).post('/mutate').set('Cookie', 'accessToken=t; csrfToken=abc').set('x-csrf-token', 'abc');
    expect(res.status).toBe(403);
  });

  it('accepts a valid Referer when Origin is absent', async () => {
    const res = await request(app).post('/mutate').set('Referer', 'http://localhost/some/page').set('Cookie', 'accessToken=t; csrfToken=abc').set('x-csrf-token', 'abc');
    expect(res.status).toBe(200);
  });

  it('issues a CSRF cookie to new clients', async () => {
    const res = await request(app).get('/ping');
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    const setCookie = (res.headers['set-cookie'] || []).join(';');
    expect(setCookie).toContain('csrfToken=');
  });
});
