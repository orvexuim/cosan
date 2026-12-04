const BASE = process.env.E2E_BASE || 'http://localhost:5000/api/v1';
const fs = require('fs');
const ctx = JSON.parse(fs.readFileSync('/tmp/e2e-ctx.json', 'utf8'));
const results = [];
function check(id, name, ok, detail) { results.push({ id, name, pass: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL') + ' [' + id + '] ' + name + (detail ? ' :: ' + detail : '')); }
async function req(method, path, opts = {}) {
  const h = Object.assign({ Accept: 'application/json' }, opts.headers || {});
  if (opts.token) h.Authorization = 'Bearer ' + opts.token;
  if (opts.body !== undefined) h['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, { method, headers: h, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  const t = await res.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  return { status: res.status, json: j };
}
const D = (r) => (r.json && r.json.data !== undefined) ? r.json.data : r.json;
(async () => {
  const t = ctx.custToken, admin = ctx.adminToken;
  // Browse
  const list = await req('GET', '/products?limit=50');
  const items = (D(list) && D(list).items) || [];
  check('B1', 'Browse products', list.status === 200 && items.length >= 2, 'items ' + items.length);
  const cats = await req('GET', '/categories');
  const catArr = Array.isArray(D(cats)) ? D(cats) : [];
  check('B2', 'Browse categories', cats.status === 200 && catArr.length >= 2, 'categories ' + catArr.length);
  // Search / filter / paginate
  const search = await req('GET', '/products?search=Loafer');
  check('B3', 'Search products (q=Loafer)', search.status === 200 && (D(search).items || []).length >= 1, 'hits ' + ((D(search).items || []).length));
  const catId = catArr[0].id;
  const filt = await req('GET', '/products?categoryId=' + catId);
  check('B4', 'Filter by category', filt.status === 200 && (D(filt).items || []).length >= 1, 'hits ' + ((D(filt).items || []).length));
  const pg = await req('GET', '/products?sortBy=price_asc&page=1&limit=1');
  const pgd = D(pg);
  check('B5', 'Sort + paginate (limit=1)', pg.status === 200 && pgd.items.length === 1 && pgd.meta.limit === 1 && pgd.meta.totalPages >= 2, 'totalPages ' + (pgd.meta && pgd.meta.totalPages));
  const pr = await req('GET', '/products?minPrice=100&maxPrice=150');
  const prItems = (D(pr).items || []);
  check('B6', 'Price filter 100-150', pr.status === 200 && prItems.length >= 1 && prItems.every(p => p.price >= 100 && p.price <= 150), 'hits ' + prItems.length);
  // Product + variant
  const slug = items[0].slug;
  const prod = await req('GET', '/products/' + encodeURIComponent(slug));
  const p = D(prod);
  const variant = (p.variants || []).filter(v => v.stock > 0)[0];
  check('B7', 'Open product detail + variant', prod.status === 200 && !!variant, 'product ' + slug + ', variant ' + (variant && variant.size + '/' + variant.color));
  // Cart
  const add = await req('POST', '/cart/items', { token: t, body: { productId: p.id, productVariantId: variant.id, quantity: 2 } });
  let cart = D(await req('GET', '/cart', { token: t }));
  let line = (cart.items || []).filter(i => i.productVariantId === variant.id)[0];
  check('B8', 'Add to cart', add.status < 300 && !!line && line.quantity === 2, 'qty ' + (line && line.quantity));
  const upd = await req('PUT', '/cart/items/' + line.id, { token: t, body: { quantity: 3 } });
  cart = D(await req('GET', '/cart', { token: t }));
  line = cart.items.filter(i => i.id === line.id)[0];
  check('B9', 'Update cart quantity', upd.status === 200 && line.quantity === 3, 'qty ' + line.quantity);
  // second item then remove
  const variant2 = (p.variants || []).filter(v => v.stock > 0 && v.id !== variant.id)[0];
  const add2 = await req('POST', '/cart/items', { token: t, body: { productId: p.id, productVariantId: (variant2 || variant).id, quantity: 1 } });
  let cart2 = D(await req('GET', '/cart', { token: t }));
  const extra = cart2.items.filter(i => i.id !== line.id)[0];
  let removedOk = false;
  if (extra) { const rm = await req('DELETE', '/cart/items/' + extra.id, { token: t }); const c3 = D(await req('GET', '/cart', { token: t })); removedOk = rm.status === 200 && !c3.items.some(i => i.id === extra.id); }
  check('B10', 'Remove cart item', removedOk, 'extra removed');
  // Addresses
  const addrList = await req('GET', '/users/addresses', { token: t });
  let addrs = Array.isArray(D(addrList)) ? D(addrList) : [];
  const newAddr = await req('POST', '/users/addresses', { token: t, body: { label: 'E2E', firstName: 'E2E', lastName: 'Tester', street: '1 Test St', city: 'Casablanca', state: 'Casablanca-Settat', postalCode: '20000', country: 'Morocco', phone: '+212600000002', isDefault: false } });
  addrs = Array.isArray(D(await req('GET', '/users/addresses', { token: t }))) ? D(await req('GET', '/users/addresses', { token: t })) : addrs;
  const addrId = (D(newAddr) && D(newAddr).id) || (addrs[0] && addrs[0].id);
  check('B11', 'Address list + add', addrList.status === 200 && newAddr.status === 201 && !!addrId, 'addr ' + addrId);
  // Order A (with price manipulation attempt)
  const cartNow = D(await req('GET', '/cart', { token: t }));
  const orderItems = cartNow.items.map(i => ({ productId: i.productId, productVariantId: i.productVariantId || undefined, quantity: i.quantity }));
  const orderA = await req('POST', '/orders', { token: t, body: { items: orderItems, shippingAddressId: addrId, paymentMethod: 'CASH_ON_DELIVERY', notes: 'E2E order A', totalAmount: 1, subtotal: 1 } });
  const oA = D(orderA);
  const consistent = oA && Math.abs(oA.totalAmount - (oA.subtotal - oA.discount + oA.taxAmount + oA.shippingCost)) < 0.01;
  check('B12', 'Place COD order (price tampering ignored)', orderA.status === 201 && oA.totalAmount > 1 && consistent && oA.paymentStatus === 'PENDING' && oA.paymentMethod === 'CASH_ON_DELIVERY', 'total ' + (oA && oA.totalAmount) + ', status ' + (oA && oA.paymentStatus));
  // History + detail
  const hist = await req('GET', '/orders', { token: t });
  const histItems = (D(hist) && D(hist).items) || [];
  check('B13', 'Order history contains order', hist.status === 200 && histItems.some(o => o.id === oA.id), 'orders ' + histItems.length);
  const det = await req('GET', '/orders/' + oA.id, { token: t });
  check('B14', 'Order detail', det.status === 200 && D(det).orderNumber === oA.orderNumber && (D(det).items || []).length >= 1, 'items ' + ((D(det).items || []).length));
  // Cancel
  const cancel = await req('PUT', '/orders/' + oA.id + '/cancel', { token: t });
  check('B15', 'Cancel own PENDING order', cancel.status === 200 && D(cancel).status === 'CANCELLED', 'status ' + (D(cancel) && D(cancel).status));
  fs.writeFileSync('/tmp/e2e-ctx2.json', JSON.stringify({ adminToken: admin, custToken: t, productId: p.id, variantId: variant.id, addressId: addrId, orderAId: oA.id, orderANumber: oA.orderNumber }));
  fs.writeFileSync('/tmp/e2e-results-part2.json', JSON.stringify(results));
  console.log('--- part2 done:', results.filter(r => r.pass).length + '/' + results.length);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
