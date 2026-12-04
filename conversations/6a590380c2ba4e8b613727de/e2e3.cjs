const BASE = process.env.E2E_BASE || 'http://localhost:5000/api/v1';
const ORIGIN = 'http://localhost:8080';
const fs = require('fs');
const jwt = require('/app/backend/node_modules/jsonwebtoken');
const envTxt = fs.readFileSync('/app/backend/.env', 'utf8');
const JWT_SECRET = (envTxt.match(/^JWT_SECRET=(.*)$/m) || [])[1];
const c2 = JSON.parse(fs.readFileSync('/tmp/e2e-ctx2.json', 'utf8'));
const results = [];
function check(id, name, ok, detail) { results.push({ id, name, pass: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL') + ' [' + id + '] ' + name + (detail ? ' :: ' + detail : '')); }
async function req(method, path, opts = {}) {
  const h = Object.assign({ Accept: 'application/json' }, opts.headers || {});
  if (opts.token) h.Authorization = 'Bearer ' + opts.token;
  if (opts.body !== undefined) h['Content-Type'] = 'application/json';
  if (opts.cookie) h.Cookie = opts.cookie;
  const res = await fetch(BASE + path, { method, headers: h, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  const t = await res.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return { status: res.status, json: j, setCookie: sc };
}
const D = (r) => (r.json && r.json.data !== undefined) ? r.json.data : r.json;
function cookies(setCookie) { const m = {}; (setCookie || []).forEach(c => { const p = c.split(';')[0].split('='); m[p[0]] = p.slice(1).join('='); }); return m; }
(async () => {
  const admin = c2.adminToken, cust = c2.custToken;
  const stamp = Date.now();
  // ---- Security: customer vs admin ----
  const s1 = await req('GET', '/admin/dashboard/stats', { token: cust });
  check('S1', 'Customer blocked from admin stats (403)', s1.status === 403, 'status ' + s1.status);
  const s2 = await req('PUT', '/orders/' + c2.orderAId + '/status', { token: cust, body: { status: 'DELIVERED' } });
  check('S2', 'Customer cannot change order status (403)', s2.status === 403, 'status ' + s2.status);
  const s6 = await req('GET', '/auth/me', { token: 'garbage.token.value' });
  check('S6', 'Invalid token rejected (401)', s6.status === 401, 'status ' + s6.status);
  const expired = jwt.sign({ id: 'x', role: 'ADMIN' }, JWT_SECRET, { expiresIn: '-10s' });
  const s7 = await req('GET', '/auth/me', { token: expired });
  check('S7', 'Expired token rejected (401)', s7.status === 401, 'status ' + s7.status);

  // ---- Second customer for IDOR ----
  const c2email = 'e2e2_' + stamp + '@cosman.com';
  const reg2 = await req('POST', '/auth/register', { body: { email: c2email, password: 'E2ePass!2345', firstName: 'Other', lastName: 'Customer' } });
  const c2login = await req('POST', '/auth/login', { body: { email: c2email, password: 'E2ePass!2345' } });
  const c2token = D(c2login) && D(c2login).tokens && D(c2login).tokens.accessToken;
  const c2user = D(c2login) && D(c2login).user;
  check('S3', 'Second customer registered/logged in', reg2.status === 201 && !!c2token, 'status ' + reg2.status);
  const s4 = await req('GET', '/orders/' + c2.orderAId, { token: c2token });
  check('S4', 'IDOR: cannot view another customer order (403)', s4.status === 403, 'status ' + s4.status);
  // cart IDOR
  const addC = await req('POST', '/cart/items', { token: cust, body: { productId: c2.productId, productVariantId: c2.variantId, quantity: 1 } });
  const cartC = D(await req('GET', '/cart', { token: cust }));
  const itemId = cartC.items[0] && cartC.items[0].id;
  const s5 = await req('PUT', '/cart/items/' + itemId, { token: c2token, body: { quantity: 5 } });
  check('S5', 'IDOR: cannot modify another customer cart item', (s5.status === 404 || s5.status === 403), 'status ' + s5.status);

  // ---- CSRF ----
  const login = await req('POST', '/auth/login', { body: { email: 'customer@cosman.com', password: 'Customer@Cosman2026' } });
  const ck = cookies(login.setCookie);
  const refreshCookie = 'refreshToken=' + (ck.refreshToken || '');
  const noCsrf = await req('POST', '/auth/refresh-token', { headers: { Origin: ORIGIN }, cookie: refreshCookie });
  check('S8a', 'CSRF: refresh without token blocked (403)', noCsrf.status === 403, 'status ' + noCsrf.status);
  const csrfGet = await req('GET', '/csrf-token', { cookie: refreshCookie });
  const csrf = (csrfGet.json && csrfGet.json.csrfToken) || cookies(csrfGet.setCookie).csrfToken;
  const withCsrf = await req('POST', '/auth/refresh-token', { headers: { Origin: ORIGIN, 'X-CSRF-Token': csrf }, cookie: refreshCookie + '; csrfToken=' + csrf });
  check('S8b', 'CSRF: refresh with valid token + origin allowed (200)', withCsrf.status === 200, 'status ' + withCsrf.status);
  const evil = await req('POST', '/auth/refresh-token', { headers: { Origin: 'http://evil.example', 'X-CSRF-Token': csrf }, cookie: refreshCookie + '; csrfToken=' + csrf });
  check('S8c', 'CSRF: evil origin blocked (403)', evil.status === 403, 'status ' + evil.status);

  // ---- Admin operations ----
  const stats = await req('GET', '/admin/dashboard/stats', { token: admin });
  const st = D(stats);
  check('AD1', 'Admin dashboard stats', stats.status === 200 && st.totalUsers >= 3 && st.totalProducts >= 2, 'users ' + st.totalUsers + ', products ' + st.totalProducts + ', orders ' + st.totalOrders);
  const cats = D(await req('GET', '/categories'));
  const catId = (Array.isArray(cats) ? cats[0] : {}).id;
  const newProd = await req('POST', '/products', { token: admin, body: { name: 'E2E Shoe ' + stamp, description: 'Automated E2E test product description', price: 99.99, sku: 'E2E-' + stamp, mainImage: 'https://example.com/e2e-main.jpg', images: ['https://example.com/e2e-side.jpg'], tags: [], isFeatured: false, categoryId: catId, variants: [{ size: '40', color: 'Noir', colorHex: '#0A0A0A', sku: 'E2E-' + stamp + '-40', stock: 5 }] } });
  check('AD2', 'Admin product create (201)', newProd.status === 201 && D(newProd).sku === 'E2E-' + stamp, 'status ' + newProd.status + ' ' + ((D(newProd) && D(newProd).message) || (newProd.json && newProd.json.message) || ''));
  const newCat = await req('POST', '/categories', { token: admin, body: { name: 'E2E Cat ' + stamp, description: 'Automated test category' } });
  check('AD3', 'Admin category create (201)', newCat.status === 201, 'status ' + newCat.status + ' ' + ((newCat.json && newCat.json.message) || ''));
  // order B for status update
  await req('POST', '/cart/items', { token: cust, body: { productId: c2.productId, productVariantId: c2.variantId, quantity: 1 } });
  const cartB = D(await req('GET', '/cart', { token: cust }));
  const itemsB = cartB.items.map(i => ({ productId: i.productId, productVariantId: i.productVariantId || undefined, quantity: i.quantity }));
  const orderB = await req('POST', '/orders', { token: cust, body: { items: itemsB, shippingAddressId: c2.addressId, paymentMethod: 'CASH_ON_DELIVERY', notes: 'E2E order B' } });
  const oB = D(orderB);
  const updB = await req('PUT', '/orders/' + oB.id + '/status', { token: admin, body: { status: 'PROCESSING' } });
  check('AD4', 'Admin order status update', orderB.status === 201 && updB.status === 200 && D(updB).status === 'PROCESSING', 'status ' + updB.status + ' -> ' + (D(updB) && D(updB).status));
  // user role mgmt
  const users = await req('GET', '/admin/users?limit=50', { token: admin });
  const uList = (D(users) && D(users).items) || [];
  const target = uList.filter(u => u.email === c2email)[0];
  let roleOk = false, roleVal = '';
  if (target) { const setRole = await req('PUT', '/admin/users/' + target.id + '/role', { token: admin, body: { role: 'MODERATOR' } }); roleVal = (D(setRole) && D(setRole).role) || (setRole.json && setRole.json.data && setRole.json.data.role) || ''; roleOk = setRole.status === 200 && roleVal === 'MODERATOR'; await req('PUT', '/admin/users/' + target.id + '/role', { token: admin, body: { role: 'CUSTOMER' } }); }
  check('AD5', 'Admin user role management', roleOk, 'role ' + roleVal);
  // authorization on admin ops with customer token
  const cProd = await req('POST', '/products', { token: cust, body: { name: 'X' } });
  const cRole = await req('PUT', '/admin/users/' + (target ? target.id : 'x') + '/role', { token: cust, body: { role: 'ADMIN' } });
  check('AD6', 'Customer blocked from admin mutations (403)', cProd.status === 403 && cRole.status === 403, 'product ' + cProd.status + ', role ' + cRole.status);

  fs.writeFileSync('/tmp/e2e-ctx3.json', JSON.stringify({ orderBId: oB.id, orderBNumber: oB.orderNumber }));
  fs.writeFileSync('/tmp/e2e-results-part3.json', JSON.stringify(results));
  console.log('--- part3 done:', results.filter(r => r.pass).length + '/' + results.length);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
