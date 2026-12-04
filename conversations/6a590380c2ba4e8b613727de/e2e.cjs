const BASE = process.env.E2E_BASE || 'http://localhost:5000/api/v1';
const ORIGIN = 'http://localhost:8080';
const jwt = require('/app/backend/node_modules/jsonwebtoken');
const results = [];
function check(id, name, ok, detail) {
  results.push({ id, name, pass: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' [' + id + '] ' + name + (detail ? ' :: ' + detail : ''));
}
async function req(method, path, opts = {}) {
  const h = Object.assign({ Accept: 'application/json' }, opts.headers || {});
  if (opts.token) h.Authorization = 'Bearer ' + opts.token;
  if (opts.body !== undefined) h['Content-Type'] = 'application/json';
  if (opts.cookie) h.Cookie = opts.cookie;
  const res = await fetch(BASE + path, { method, headers: h, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined, redirect: 'manual' });
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
  const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return { status: res.status, json, setCookie: sc };
}
function cookieMap(setCookie) {
  const m = {};
  (setCookie || []).forEach(function (c) { const p = c.split(';')[0].split('='); m[p[0]] = p.slice(1).join('='); });
  return m;
}
const data = (r) => (r.json && r.json.data !== undefined) ? r.json.data : r.json;
(async () => {
  // ---- Auth setup ----
  const adminLogin = await req('POST', '/auth/login', { body: { email: 'admin@cosman.com', password: 'Admin@Cosman2026' } });
  const adminToken = data(adminLogin) && data(adminLogin).tokens && data(adminLogin).tokens.accessToken;
  check('A1', 'Admin login', adminLogin.status === 200 && !!adminToken, 'status ' + adminLogin.status);

  const custLogin = await req('POST', '/auth/login', { body: { email: 'customer@cosman.com', password: 'Customer@Cosman2026' } });
  const custToken = data(custLogin) && data(custLogin).tokens && data(custLogin).tokens.accessToken;
  const custCookies = cookieMap(custLogin.setCookie);
  check('A2', 'Customer login', custLogin.status === 200 && !!custToken, 'status ' + custLogin.status);

  // ---- Register / login / logout a brand-new customer ----
  const stamp = Date.now();
  const newEmail = 'e2e' + stamp + '@cosman.com';
  const reg = await req('POST', '/auth/register', { body: { email: newEmail, password: 'E2ePass!2345', firstName: 'E2E', lastName: 'Tester', phone: '+212600000001' } });
  const newToken = data(reg) && data(reg).tokens && data(reg).tokens.accessToken;
  check('C1', 'Register new customer', reg.status === 201 && !!newToken, 'status ' + reg.status);

  const newLogin = await req('POST', '/auth/login', { body: { email: newEmail, password: 'E2ePass!2345' } });
  const newLoginToken = data(newLogin) && data(newLogin).tokens && data(newLogin).tokens.accessToken;
  const newCookies = cookieMap(newLogin.setCookie);
  check('C2', 'Login with new credentials', newLogin.status === 200 && !!newLoginToken, 'status ' + newLogin.status);

  const me = await req('GET', '/auth/me', { token: newLoginToken });
  check('C3', 'GET /auth/me returns user', me.status === 200 && data(me) && data(me).email === newEmail, 'status ' + me.status);

  const logout = await req('POST', '/auth/logout', { token: newLoginToken });
  const refreshAfterLogout = await req('POST', '/auth/refresh-token', { body: { refreshToken: newCookies.refreshToken } });
  check('C4', 'Logout invalidates refresh token', logout.status === 200 && refreshAfterLogout.status === 401, 'logout ' + logout.status + ', refresh ' + refreshAfterLogout.status);
  global.__ctx = { adminToken, custToken, custCookies, newToken };
  // export for next chunk
  require('fs').writeFileSync('/tmp/e2e-ctx.json', JSON.stringify(global.__ctx));
  require('fs').writeFileSync('/tmp/e2e-results-part1.json', JSON.stringify(results));
  console.log('--- part1 done, results:', results.length);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
