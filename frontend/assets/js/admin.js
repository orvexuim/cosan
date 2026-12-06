/* COSMAN Admin Console — vanilla JS */
(function () {
  'use strict';
  var content = document.getElementById('a-content');
  var titleEl = document.getElementById('a-title');
  var navEl = document.getElementById('a-nav');
  var shell = document.getElementById('a-shell');

  var SECTIONS = [
    { id: 'overview', label: 'Overview' },
    { id: 'products', label: 'Products' },
    { id: 'categories', label: 'Categories' },
    { id: 'orders', label: 'Orders' },
    { id: 'customers', label: 'Customers' },
    { id: 'inventory', label: 'Inventory' },
    { id: 'discounts', label: 'Discounts' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'users', label: 'Admin Users' },
    { id: 'settings', label: 'Store Settings' }
  ];

  var state = {
    tab: 'overview', range: '30',
    products: { page: 1, search: '', categoryId: '', stock: '', active: '' },
    orders: { page: 1 }, customers: { page: 1, search: '' }
  };

  function esc(v) { return UI.esc(v); }
  function money(v) { return UI.money(v); }
  function fmtDate(v) { try { return new Date(v).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function badge(s) {
    var k = String(s || '').toLowerCase();
    var cls = (k === 'delivered' || k === 'paid' || k === 'active') ? 'a-badge--ok' :
      (k === 'cancelled' || k === 'failed' || k === 'refunded' || k === 'inactive') ? 'a-badge--bad' :
      (k === 'pending' || k === 'processing') ? 'a-badge--warn' : 'a-badge--gold';
    return '<span class="a-badge ' + cls + '">' + esc(s || '—') + '</span>';
  }
  function errBox(msg, retryId) {
    return '<div class="a-card" role="alert"><p class="a-err">' + esc(msg) + '</p>' +
      (retryId ? ' <button class="a-btn a-btn--ghost" id="' + retryId + '">Retry</button>' : '') + '</div>';
  }
  function rangeFrom(days) {
    if (!days) return undefined;
    var d = new Date(); d.setDate(d.getDate() - (parseInt(days, 10) - 1));
    return d.toISOString();
  }

  function buildNav() {
    navEl.innerHTML = SECTIONS.map(function (s) {
      return '<button class="a-nav__item" data-tab="' + s.id + '"><span class="a-nav__ico">•</span><span class="a-nav__label">' + s.label + '</span></button>';
    }).join('');
    Array.prototype.forEach.call(navEl.querySelectorAll('[data-tab]'), function (b) {
      b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
    });
  }

  function setTab(id) {
    state.tab = id;
    var sec = SECTIONS.filter(function (s) { return s.id === id; })[0];
    titleEl.textContent = sec ? sec.label : 'Overview';
    Array.prototype.forEach.call(navEl.querySelectorAll('[data-tab]'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab') === id);
    });
    shell.classList.remove('is-open');
    render();
  }

  function render() {
    content.innerHTML = '<div class="a-skel" style="width:30%"></div><div class="a-skel"></div><div class="a-skel" style="width:60%"></div>';
    var t = state.tab;
    if (t === 'products') return renderProducts();
    if (t === 'categories') return renderCategories();
    if (t === 'orders') return renderOrders();
    if (t === 'customers') return renderCustomers();
    if (t === 'inventory') return renderInventory();
    if (t === 'discounts') return renderDiscounts();
    if (t === 'analytics') return renderAnalytics();
    if (t === 'users') return renderUsers();
    if (t === 'settings') return renderSettings();
    return renderOverview();
  }

  function lineChart(data) {
    var pts = data || [];
    if (!pts.length) return '<div class="a-empty"><h3>No sales yet</h3><p>Revenue appears once orders are paid or processing.</p></div>';
    var w = 620, h = 220, pad = 28;
    var max = 1; pts.forEach(function (p) { var v = Number(p.revenue) || 0; if (v > max) max = v; });
    var step = (w - pad * 2) / Math.max(1, pts.length - 1);
    var co = pts.map(function (p, i) { return { x: pad + i * step, y: h - pad - ((Number(p.revenue) || 0) / max) * (h - pad * 2) }; });
    var line = co.map(function (c) { return c.x.toFixed(1) + ',' + c.y.toFixed(1); }).join(' ');
    var area = pad + ',' + (h - pad) + ' ' + line + ' ' + (pad + (pts.length - 1) * step).toFixed(1) + ',' + (h - pad);
    var grid = '';
    for (var g = 0; g <= 3; g++) { var gy = pad + (g * (h - pad * 2) / 3); grid += '<line class="a-chart__grid" x1="' + pad + '" y1="' + gy.toFixed(1) + '" x2="' + (w - pad) + '" y2="' + gy.toFixed(1) + '"/>'; }
    var dots = co.map(function (c) { return '<circle class="a-chart__dot" cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="3"/>'; }).join('');
    var lbl = '<text class="a-chart__lbl" x="' + pad + '" y="' + (h - 6) + '">' + esc(pts[0].period) + '</text>' +
      '<text class="a-chart__lbl" x="' + (w - pad) + '" y="' + (h - 6) + '" text-anchor="end">' + esc(pts[pts.length - 1].period) + '</text>';
    return '<svg class="a-chart" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="Sales chart">' +
      grid + '<polygon class="a-chart__area" points="' + area + '"/><polyline class="a-chart__line" points="' + line + '"/>' + dots + lbl + '</svg>';
  }
  function stat(label, value, meta) {
    return '<div class="a-stat"><div class="a-stat__label">' + esc(label) + '</div><div class="a-stat__value">' + value + '</div><div class="a-stat__meta">' + esc(meta || '') + '</div></div>';
  }
  function rangeBtns() {
    var o = [['1', 'Today'], ['7', '7 days'], ['30', '30 days'], ['90', '90 days']];
    return o.map(function (x) { return '<button data-range="' + x[0] + '" class="' + (state.range === x[0] ? 'is-active' : '') + '">' + x[1] + '</button>'; }).join('');
  }
  function wireRange() {
    Array.prototype.forEach.call(document.querySelectorAll('#ov-range [data-range]'), function (b) {
      b.addEventListener('click', function () { state.range = b.getAttribute('data-range'); renderOverview(); });
    });
  }

  function renderOverview() {
    var q = {};
    if (state.range !== '0') q.dateFrom = rangeFrom(state.range);
    Promise.all([
      api.admin.stats(q),
      api.admin.analytics.sales(q),
      api.admin.analytics.topProducts({ limit: 5 }),
      api.admin.analytics.orderStats()
    ]).then(function (r) {
      var s = r[0] || {}, sales = r[1] || [], top = r[2] || [], os = r[3] || [];
      var pending = 0;
      (Array.isArray(os) ? os : []).forEach(function (x) { if (x.status === 'PENDING') pending = x.count; });
      var recent = (s.recentOrders || []).map(function (o) {
        var who = (o.user && (o.user.firstName || o.user.email)) || 'Guest';
        return '<tr><td class="a-cell-main">' + esc(o.orderNumber) + '</td><td>' + esc(who) + '</td><td>' + money(o.totalAmount) + '</td><td>' + badge(o.status) + '</td><td class="a-cell-sub">' + fmtDate(o.createdAt) + '</td></tr>';
      }).join('');
      var topRows = top.map(function (p) {
        return '<tr><td><div style="display:flex;gap:.6rem;align-items:center">' + (p.image ? '<img class="a-thumb" src="' + esc(p.image) + '" alt="" />' : '<span class="a-thumb"></span>') + '<span class="a-cell-main">' + esc(p.name) + '</span></div></td><td>' + esc(p.salesCount) + '</td><td>' + money(p.revenue) + '</td></tr>';
      }).join('');
      content.innerHTML =
        '<div class="a-toolbar"><div class="a-seg" id="ov-range">' + rangeBtns() + '</div></div>' +
        '<div class="a-grid a-grid--stats">' +
          stat('Revenue', money(s.totalRevenue), 'Paid + processing') +
          stat('Orders', esc(s.totalOrders || 0), 'All time') +
          stat('Customers', esc(s.totalUsers || 0), 'Registered') +
          stat('Products', esc(s.totalProducts || 0), 'Catalogue') +
          stat('Pending', esc(pending), 'Awaiting action') +
        '</div>' +
        '<div class="a-grid a-grid--2">' +
          '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Sales</h2></div>' + lineChart(sales) + '</div>' +
          '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Best sellers</h2></div>' + (topRows ? '<table class="a-table"><thead><tr><th>Product</th><th>Sold</th><th>Revenue</th></tr></thead><tbody>' + topRows + '</tbody></table>' : '<div class="a-empty">No sales data</div>') + '</div>' +
        '</div>' +
        '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Recent orders</h2></div>' + (recent ? '<div style="overflow:auto"><table class="a-table"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Date</th></tr></thead><tbody>' + recent + '</tbody></table></div>' : '<div class="a-empty">No orders yet</div>') + '</div>';
      wireRange();
    }).catch(function (err) {
      content.innerHTML = errBox(err.message || 'Failed to load dashboard', 'ov-retry');
      var b = document.getElementById('ov-retry'); if (b) b.addEventListener('click', renderOverview);
    });
  }

  function renderProducts() {
    var st = state.products;
    Promise.all([
      api.admin.products.list({ page: st.page, limit: 10, search: st.search || undefined, categoryId: st.categoryId || undefined }),
      api.categories.list()
    ]).then(function (r) {
      var res = r[0] || {}, items = res.items || [], cats = r[1] || []; state.products.cache = items;
      var totalPages = res.totalPages || 1;
      var rows = items.map(function (p) {
        var stock = (p.variants || []).reduce(function (a, v) { return a + (v.stock || 0); }, 0);
        if (st.stock === 'out' && stock !== 0) return '';
        if (st.stock === 'low' && !(stock > 0 && stock <= 5)) return '';
        if (st.stock === 'in' && stock <= 0) return '';
        if (st.active === 'active' && !p.isActive) return '';
        if (st.active === 'inactive' && p.isActive) return '';
        var cat = p.category ? p.category.name : '—';
        return '<tr><td><div style="display:flex;gap:.6rem;align-items:center">' + (p.mainImage ? '<img class="a-thumb" src="' + esc(p.mainImage) + '" alt="" />' : '<span class="a-thumb"></span>') + '<div><div class="a-cell-main">' + esc(p.name) + '</div><div class="a-cell-sub">' + esc(p.sku || '') + '</div></div></div></td>' +
          '<td>' + esc(cat) + '</td><td>' + money(p.price) + '</td><td>' + esc(stock) + '</td><td>' + (p.isActive ? badge('Active') : badge('Inactive')) + '</td><td class="a-cell-sub">' + fmtDate(p.createdAt) + '</td>' +
          '<td style="white-space:nowrap"><button class="a-btn a-btn--ghost" data-edit="' + p.id + '">Edit</button> <button class="a-btn a-btn--danger" data-del="' + p.id + '">Delete</button></td></tr>';
      }).join('');
      var catOpts = '<option value="">All categories</option>' + cats.map(function (c) { return '<option value="' + esc(c.id) + '"' + (st.categoryId === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('');
      content.innerHTML =
        '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Products</h2><button class="a-btn a-btn--gold" id="p-new">+ New product</button></div>' +
        '<div class="a-toolbar" style="margin-bottom:.8rem">' +
          '<input class="a-input" id="f-search" placeholder="Search name or SKU" value="' + esc(st.search) + '" style="flex:1;min-width:180px" />' +
          '<select class="a-select" id="f-cat">' + catOpts + '</select>' +
          '<select class="a-select" id="f-stock"><option value="">Any stock</option><option value="in"' + (st.stock === 'in' ? ' selected' : '') + '>In stock</option><option value="low"' + (st.stock === 'low' ? ' selected' : '') + '>Low (≤5)</option><option value="out"' + (st.stock === 'out' ? ' selected' : '') + '>Out</option></select>' +
          '<select class="a-select" id="f-active"><option value="">Any status</option><option value="active"' + (st.active === 'active' ? ' selected' : '') + '>Active</option><option value="inactive"' + (st.active === 'inactive' ? ' selected' : '') + '>Inactive</option></select>' +
        '</div>' +
        (rows ? '<div style="overflow:auto"><table class="a-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="a-empty"><h3>No products</h3><p>Adjust filters or add your first product.</p></div>') +
        '<div class="a-pager"><span>Page ' + st.page + ' of ' + totalPages + ' · ' + (res.total || 0) + ' items</span><button class="a-btn a-btn--ghost" id="p-prev"' + (st.page <= 1 ? ' disabled' : '') + '>Prev</button><button class="a-btn a-btn--ghost" id="p-next"' + (st.page >= totalPages ? ' disabled' : '') + '>Next</button></div></div>';
      wireProducts();
    }).catch(function (err) {
      content.innerHTML = errBox(err.message || 'Failed to load products', 'p-retry');
      var b = document.getElementById('p-retry'); if (b) b.addEventListener('click', renderProducts);
    });
  }

  function wireProducts() {
    var st = state.products;
    var s = document.getElementById('f-search');
    if (s) s.addEventListener('keydown', function (e) { if (e.key === 'Enter') { st.search = s.value.trim(); st.page = 1; renderProducts(); } });
    var c = document.getElementById('f-cat'); if (c) c.addEventListener('change', function () { st.categoryId = c.value; st.page = 1; renderProducts(); });
    var k = document.getElementById('f-stock'); if (k) k.addEventListener('change', function () { st.stock = k.value; renderProducts(); });
    var a = document.getElementById('f-active'); if (a) a.addEventListener('change', function () { st.active = a.value; renderProducts(); });
    var prev = document.getElementById('p-prev'); if (prev) prev.addEventListener('click', function () { if (st.page > 1) { st.page--; renderProducts(); } });
    var next = document.getElementById('p-next'); if (next) next.addEventListener('click', function () { st.page++; renderProducts(); });
    var nb = document.getElementById('p-new'); if (nb) nb.addEventListener('click', function () { openProductForm(null); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-edit]'), function (b) { b.addEventListener('click', function () { openProductForm(b.getAttribute('data-edit')); }); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function (b) { b.addEventListener('click', function () { deleteProduct(b.getAttribute('data-del')); }); });
  }

  function deleteProduct(id) {
    if (!window.confirm('Delete this product? This cannot be undone.')) return;
    api.admin.products.remove(id).then(function () { UI.toast('Product deleted'); renderProducts(); })
      .catch(function (err) { UI.toast(err.message || 'Could not delete product'); });
  }

  function field(label, id, val, type) {
    return '<div class="a-field"><label for="' + id + '">' + esc(label) + '</label><input class="a-input" id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" /></div>';
  }

  function variantRows(vs) {
    return vs.map(function (v, i) {
      return '<div class="a-toolbar" data-var="' + i + '" style="margin-bottom:.4rem">' +
        '<input class="a-input" data-k="size" placeholder="Size" value="' + esc(v.size) + '" style="width:80px" />' +
        '<input class="a-input" data-k="color" placeholder="Colour" value="' + esc(v.color) + '" style="width:110px" />' +
        '<input class="a-input" data-k="colorHex" placeholder="#000000" value="' + esc(v.colorHex || '#000000') + '" style="width:100px" />' +
        '<input class="a-input" data-k="sku" placeholder="SKU" value="' + esc(v.sku) + '" style="width:130px" />' +
        '<input class="a-input" data-k="stock" type="number" placeholder="Stock" value="' + esc(v.stock) + '" style="width:90px" />' +
        '<input class="a-input" data-k="priceAdjustment" type="number" step="0.01" placeholder="+/-" value="' + esc(v.priceAdjustment || 0) + '" style="width:90px" />' +
        '</div>';
    }).join('');
  }

  function openProductForm(id) {
    var p = id ? ((state.products.cache || []).filter(function (x) { return x.id === id; })[0]) : null;
    api.categories.list().then(function (cats) {
      var imgs = p ? [].concat(p.mainImage ? [{ url: p.mainImage }] : [], (p.images || []).map(function (u) { return { url: u }; })) : [];
      var variants = (p && p.variants && p.variants.length) ? p.variants.map(function (v) { return { size: v.size, color: v.color, colorHex: v.colorHex || '#000000', sku: v.sku, stock: v.stock, priceAdjustment: v.priceAdjustment || 0 }; }) : [{ size: '', color: '', colorHex: '#000000', sku: '', stock: 0, priceAdjustment: 0 }];
      var catOpts = '<option value="">— None —</option>' + cats.map(function (c) { return '<option value="' + esc(c.id) + '"' + (p && p.categoryId === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('');
      var m = document.createElement('div');
      m.className = 'a-modal'; m.id = 'prod-modal';
      m.innerHTML = '<div class="a-modal__box"><div class="a-modal__head"><h2 class="a-card__title">' + (p ? 'Edit product' : 'New product') + '</h2><button class="a-btn a-btn--ghost" id="m-close">Close</button></div><div class="a-modal__body">' +
        '<div class="a-form">' +
        field('Name', 'm-name', p ? p.name : '') +
        field('SKU', 'm-sku', p ? p.sku : '') +
        field('Price (MAD)', 'm-price', p ? p.price : '', 'number') +
        field('Compare-at (MAD)', 'm-compare', p && p.compareAtPrice ? p.compareAtPrice : '', 'number') +
        '<div class="a-field"><label>Category</label><select class="a-select" id="m-cat">' + catOpts + '</select></div>' +
        '<div class="a-field"><label>Status</label><select class="a-select" id="m-active"><option value="true"' + (p && p.isActive ? ' selected' : '') + '>Active</option><option value="false"' + (p && !p.isActive ? ' selected' : '') + '>Inactive</option></select></div>' +
        '<div class="a-field a-field--full"><label>Description</label><textarea id="m-desc">' + esc(p ? p.description : '') + '</textarea></div>' +
        '<div class="a-field a-field--full"><label>Images</label><div class="a-drop" id="m-drop"><strong>Drag &amp; drop</strong> or click to upload<div class="a-drop__hint">JPG, PNG, WebP · max 5MB each · up to 6</div><input type="file" id="m-file" accept="image/png,image/jpeg,image/webp" multiple hidden /></div><div class="a-progress" id="m-prog" style="display:none"><span></span></div><div class="a-thumbs" id="m-thumbs"></div></div>' +
        '<div class="a-field a-field--full"><label>Variants</label><div id="m-variants">' + variantRows(variants) + '</div><button class="a-btn a-btn--ghost" type="button" id="m-addvar" style="margin-top:.5rem">+ Add variant</button></div>' +
        '</div><p class="a-err" id="m-err" style="display:none"></p>' +
        '<div class="a-toolbar" style="justify-content:flex-end;margin-top:1rem"><button class="a-btn a-btn--ghost" id="m-cancel">Cancel</button><button class="a-btn a-btn--gold" id="m-save">' + (p ? 'Save changes' : 'Create product') + '</button></div>' +
        '</div></div>';
      document.body.appendChild(m);
      wireProductForm(m, p, imgs);
    }).catch(function (err) { UI.toast(err.message || 'Could not open form'); });
  }

  function wireProductForm(m, p, imgs) {
    var errEl = m.querySelector('#m-err');
    function showErr(msg) { errEl.textContent = msg; errEl.style.display = 'block'; }
    function close() { if (m && m.parentNode) m.parentNode.removeChild(m); }
    m.querySelector('#m-close').addEventListener('click', close);
    m.querySelector('#m-cancel').addEventListener('click', close);
    var drop = m.querySelector('#m-drop'), file = m.querySelector('#m-file'), prog = m.querySelector('#m-prog'), bar = prog.querySelector('span'), thumbs = m.querySelector('#m-thumbs');
    function renderThumbs() {
      thumbs.innerHTML = imgs.map(function (it, i) {
        return '<div class="a-thumb-card"><img src="' + esc(it.url) + '" alt="" /><div class="a-thumb-card__bar"><button type="button" data-up="' + i + '" title="Move left">◀</button><button type="button" data-rm="' + i + '" title="Remove">✕</button><button type="button" data-down="' + i + '" title="Move right">▶</button></div></div>';
      }).join('');
      Array.prototype.forEach.call(thumbs.querySelectorAll('[data-rm]'), function (b) { b.addEventListener('click', function () { imgs.splice(+b.getAttribute('data-rm'), 1); renderThumbs(); }); });
      Array.prototype.forEach.call(thumbs.querySelectorAll('[data-up]'), function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-up'); if (i > 0) { var t = imgs[i - 1]; imgs[i - 1] = imgs[i]; imgs[i] = t; renderThumbs(); } }); });
      Array.prototype.forEach.call(thumbs.querySelectorAll('[data-down]'), function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-down'); if (i < imgs.length - 1) { var t = imgs[i + 1]; imgs[i + 1] = imgs[i]; imgs[i] = t; renderThumbs(); } }); });
    }
    renderThumbs();
    function doUpload(files) {
      var list = Array.prototype.slice.call(files).slice(0, 6);
      if (!list.length) return;
      errEl.style.display = 'none'; prog.style.display = 'block'; bar.style.width = '0%';
      api.uploads.images(list, function (pc) { bar.style.width = pc + '%'; }).then(function (res) {
        (res || []).forEach(function (r) { imgs.push({ url: r.url, publicId: r.publicId }); });
        prog.style.display = 'none'; renderThumbs();
      }).catch(function (err) {
        prog.style.display = 'none';
        showErr(err.status === 503 ? 'Image storage is not configured. Add Cloudinary credentials on the server.' : (err.message || 'Upload failed'));
      });
    }
    drop.addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () { doUpload(file.files); file.value = ''; });
    ['dragover', 'dragenter'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-drag'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-drag'); }); });
    drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) doUpload(e.dataTransfer.files); });
    var varsWrap = m.querySelector('#m-variants');
    m.querySelector('#m-addvar').addEventListener('click', function () { varsWrap.insertAdjacentHTML('beforeend', variantRows([{ size: '', color: '', colorHex: '#000000', sku: '', stock: 0, priceAdjustment: 0 }])); });
    m.querySelector('#m-save').addEventListener('click', function () {
      var name = m.querySelector('#m-name').value.trim(), desc = m.querySelector('#m-desc').value.trim(), sku = m.querySelector('#m-sku').value.trim();
      var price = parseFloat(m.querySelector('#m-price').value), compare = m.querySelector('#m-compare').value;
      var cat = m.querySelector('#m-cat').value, active = m.querySelector('#m-active').value === 'true';
      if (name.length < 2) return showErr('Name is required (min 2).');
      if (desc.length < 10) return showErr('Description must be at least 10 characters.');
      if (!(price > 0)) return showErr('Price must be greater than 0.');
      if (sku.length < 3) return showErr('SKU must be at least 3 characters.');
      if (!imgs.length) return showErr('Upload at least one product image.');
      var variants = Array.prototype.map.call(varsWrap.querySelectorAll('[data-var]'), function (row) {
        function v(k) { var el = row.querySelector('[data-k="' + k + '"]'); return el ? el.value.trim() : ''; }
        return { size: v('size'), color: v('color'), colorHex: v('colorHex') || '#000000', sku: v('sku'), stock: parseInt(v('stock'), 10) || 0, priceAdjustment: parseFloat(v('priceAdjustment')) || 0 };
      }).filter(function (v) { return v.size && v.color && v.sku; });
      if (!variants.length) return showErr('Add at least one complete variant (size, colour, SKU).');
      var payload = { name: name, description: desc, price: price, compareAtPrice: compare === '' ? null : parseFloat(compare), sku: sku, categoryId: cat || null, mainImage: imgs[0].url, images: imgs.slice(1).map(function (i) { return i.url; }), isActive: active, variants: variants };
      var btn = m.querySelector('#m-save'); btn.disabled = true;
      var req = p ? api.admin.products.update(p.id, payload) : api.admin.products.create(payload);
      req.then(function () { close(); UI.toast(p ? 'Product updated' : 'Product created'); renderProducts(); })
        .catch(function (err) { btn.disabled = false; showErr(err.message || 'Save failed'); });
    });
  }

  function renderCategories() {
    Promise.all([api.categories.list(), api.admin.products.list({ limit: 100 })]).then(function (r) {
      var cats = r[0] || [], prods = (r[1] && r[1].items) || [];
      var counts = {}; prods.forEach(function (p) { if (p.categoryId) counts[p.categoryId] = (counts[p.categoryId] || 0) + 1; });
      var rows = cats.map(function (c) {
        return '<tr><td class="a-cell-main">' + esc(c.name) + '</td><td class="a-cell-sub">' + esc(c.slug || '') + '</td><td>' + esc(counts[c.id] || 0) + '</td><td><button class="a-btn a-btn--danger" data-delcat="' + c.id + '">Delete</button></td></tr>';
      }).join('');
      content.innerHTML = '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Categories</h2><button class="a-btn a-btn--gold" id="c-new">+ New category</button></div>' +
        (rows ? '<table class="a-table"><thead><tr><th>Name</th><th>Slug</th><th>Products</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>' : '<div class="a-empty"><h3>No categories</h3></div>') + '</div>';
      var nb = document.getElementById('c-new');
      if (nb) nb.addEventListener('click', function () {
        var name = window.prompt('Category name');
        if (!name) return;
        api.admin.categories.create({ name: name }).then(function () { UI.toast('Category created'); renderCategories(); })
          .catch(function (err) { UI.toast(err.message || 'Could not create category'); });
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-delcat]'), function (b) {
        b.addEventListener('click', function () {
          if (!window.confirm('Delete this category?')) return;
          api.admin.categories.remove(b.getAttribute('data-delcat')).then(function () { UI.toast('Category deleted'); renderCategories(); })
            .catch(function (err) { UI.toast(err.message || 'Could not delete'); });
        });
      });
    }).catch(function (err) { content.innerHTML = errBox(err.message || 'Failed to load categories', 'c-retry'); var b = document.getElementById('c-retry'); if (b) b.addEventListener('click', renderCategories); });
  }

  function renderOrders() {
    var st = state.orders;
    api.admin.orders({ page: st.page, limit: 12 }).then(function (res) {
      var items = res.items || res.orders || [];
      var total = res.total || items.length;
      var totalPages = res.totalPages || Math.ceil(total / 12) || 1;
      var STATUSES = ['PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'];
      var rows = items.map(function (o) {
        var who = (o.user && (o.user.firstName || o.user.email)) || 'Guest';
        var opts = STATUSES.map(function (s) { return '<option value="' + s + '"' + (s === o.status ? ' selected' : '') + '>' + s + '</option>'; }).join('');
        return '<tr><td class="a-cell-main">' + esc(o.orderNumber) + '</td><td>' + esc(who) + '</td><td class="a-cell-sub">' + fmtDate(o.createdAt) + '</td><td>' + money(o.totalAmount) + '</td><td class="a-cell-sub">' + esc(o.paymentMethod) + '</td><td>' + badge(o.paymentStatus) + '</td><td><select class="a-select" data-status="' + o.id + '">' + opts + '</select></td><td><button class="a-btn a-btn--ghost" data-view="' + o.id + '">View</button></td></tr>';
      }).join('');
      content.innerHTML = '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Orders</h2></div>' +
        (rows ? '<div style="overflow:auto"><table class="a-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Paid?</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="a-empty"><h3>No orders yet</h3></div>') +
        '<div class="a-pager"><span>Page ' + st.page + ' of ' + totalPages + '</span><button class="a-btn a-btn--ghost" id="o-prev"' + (st.page <= 1 ? ' disabled' : '') + '>Prev</button><button class="a-btn a-btn--ghost" id="o-next"' + (st.page >= totalPages ? ' disabled' : '') + '>Next</button></div></div>';
      Array.prototype.forEach.call(document.querySelectorAll('[data-status]'), function (sel) {
        sel.addEventListener('change', function () {
          sel.disabled = true;
          api.admin.updateOrderStatus(sel.getAttribute('data-status'), { status: sel.value }).then(function () { UI.toast('Order status updated'); renderOrders(); })
            .catch(function (err) { sel.disabled = false; UI.toast(err.message || 'Could not update'); });
        });
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-view]'), function (b) { b.addEventListener('click', function () { viewOrder(items.filter(function (x) { return x.id === b.getAttribute('data-view'); })[0]); }); });
      var prev = document.getElementById('o-prev'); if (prev) prev.addEventListener('click', function () { if (st.page > 1) { st.page--; renderOrders(); } });
      var next = document.getElementById('o-next'); if (next) next.addEventListener('click', function () { if (st.page < totalPages) { st.page++; renderOrders(); } });
    }).catch(function (err) { content.innerHTML = errBox(err.message || 'Failed to load orders', 'o-retry'); var b = document.getElementById('o-retry'); if (b) b.addEventListener('click', renderOrders); });
  }

  function viewOrder(o) {
    if (!o) return;
    var items = (o.items || []).map(function (it) { return '<tr><td>' + esc(it.productName || '') + '</td><td>' + esc(it.quantity) + '</td><td>' + money(it.price) + '</td></tr>'; }).join('');
    var m = document.createElement('div'); m.className = 'a-modal';
    m.innerHTML = '<div class="a-modal__box"><div class="a-modal__head"><h2 class="a-card__title">Order ' + esc(o.orderNumber) + '</h2><button class="a-btn a-btn--ghost" id="om-close">Close</button></div><div class="a-modal__body">' +
      '<div class="a-grid a-grid--stats" style="grid-template-columns:repeat(3,1fr)">' + stat('Status', badge(o.status), '') + stat('Payment', badge(o.paymentStatus), esc(o.paymentMethod || '')) + stat('Total', money(o.totalAmount), esc(o.currency || 'MAD')) + '</div>' +
      (items ? '<table class="a-table" style="margin-top:1rem"><thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead><tbody>' + items + '</tbody></table>' : '<p class="a-help">Item detail not included in list response.</p>') +
      '</div></div>';
    document.body.appendChild(m);
    m.querySelector('#om-close').addEventListener('click', function () { m.remove(); });
  }

  function renderCustomers() {
    var st = state.customers;
    api.admin.customers.list({ page: st.page, limit: 12, search: st.search || undefined }).then(function (res) {
      var items = res.items || [], total = res.total || items.length, totalPages = res.totalPages || Math.ceil(total / 12) || 1;
      var rows = items.map(function (u) {
        return '<tr><td class="a-cell-main">' + esc(((u.firstName || '') + ' ' + (u.lastName || '')).trim() || '—') + '</td><td class="a-cell-sub">' + esc(u.email) + '</td><td class="a-cell-sub">' + fmtDate(u.createdAt) + '</td><td>' + esc(u.orderCount || 0) + '</td><td>' + money(u.totalSpent || 0) + '</td><td>' + badge(u.role) + '</td></tr>';
      }).join('');
      content.innerHTML = '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Customers</h2><input class="a-input" id="cu-search" placeholder="Search name or email" value="' + esc(st.search) + '" /></div>' +
        (rows ? '<div style="overflow:auto"><table class="a-table"><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Orders</th><th>Spent</th><th>Role</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="a-empty"><h3>No customers</h3></div>') +
        '<div class="a-pager"><span>Page ' + st.page + ' of ' + totalPages + ' · ' + total + '</span><button class="a-btn a-btn--ghost" id="cu-prev"' + (st.page <= 1 ? ' disabled' : '') + '>Prev</button><button class="a-btn a-btn--ghost" id="cu-next"' + (st.page >= totalPages ? ' disabled' : '') + '>Next</button></div></div>';
      var s = document.getElementById('cu-search'); if (s) s.addEventListener('keydown', function (e) { if (e.key === 'Enter') { st.search = s.value.trim(); st.page = 1; renderCustomers(); } });
      var prev = document.getElementById('cu-prev'); if (prev) prev.addEventListener('click', function () { if (st.page > 1) { st.page--; renderCustomers(); } });
      var next = document.getElementById('cu-next'); if (next) next.addEventListener('click', function () { if (st.page < totalPages) { st.page++; renderCustomers(); } });
    }).catch(function (err) { content.innerHTML = errBox(err.message || 'Failed to load customers', 'cu-retry'); var b = document.getElementById('cu-retry'); if (b) b.addEventListener('click', renderCustomers); });
  }

  function renderInventory() {
    api.admin.products.list({ limit: 100 }).then(function (res) {
      var items = res.items || [];
      var rows = items.map(function (p) {
        var stock = (p.variants || []).reduce(function (a, v) { return a + (v.stock || 0); }, 0);
        var cls = stock === 0 ? 'a-badge--bad' : (stock <= 5 ? 'a-badge--warn' : 'a-badge--ok');
        return '<tr><td><div style="display:flex;gap:.6rem;align-items:center">' + (p.mainImage ? '<img class="a-thumb" src="' + esc(p.mainImage) + '" alt="" />' : '<span class="a-thumb"></span>') + '<span class="a-cell-main">' + esc(p.name) + '</span></div></td><td class="a-cell-sub">' + esc(p.sku || '') + '</td><td><span class="a-badge ' + cls + '">' + stock + '</span></td><td>' + esc((p.variants || []).length) + '</td></tr>';
      }).join('');
      content.innerHTML = '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Inventory</h2><span class="a-help">Stock aggregated from variants</span></div>' +
        (rows ? '<table class="a-table"><thead><tr><th>Product</th><th>SKU</th><th>Stock</th><th>Variants</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<div class="a-empty">No products</div>') + '</div>';
    }).catch(function (err) { content.innerHTML = errBox(err.message || 'Failed to load inventory', 'i-retry'); var b = document.getElementById('i-retry'); if (b) b.addEventListener('click', renderInventory); });
  }

  function renderDiscounts() {
    api.admin.coupons.list().then(function (res) {
      var items = Array.isArray(res) ? res : (res.items || []);
      var rows = items.map(function (c) {
        return '<tr><td class="a-cell-main">' + esc(c.code) + '</td><td>' + esc(c.type) + '</td><td>' + esc(c.value) + '</td><td>' + money(c.minAmount || 0) + '</td><td>' + esc(c.usedCount || 0) + '/' + esc(c.usageLimit == null ? '∞' : c.usageLimit) + '</td><td>' + (c.isActive ? badge('Active') : badge('Inactive')) + '</td><td><button class="a-btn a-btn--danger" data-delc="' + c.id + '">Delete</button></td></tr>';
      }).join('');
      content.innerHTML = '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Discounts</h2><button class="a-btn a-btn--gold" id="d-new">+ New coupon</button></div>' +
        (rows ? '<div style="overflow:auto"><table class="a-table"><thead><tr><th>Code</th><th>Type</th><th>Value</th><th>Min</th><th>Used</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="a-empty"><h3>No coupons</h3></div>') + '</div>';
      var nb = document.getElementById('d-new');
      if (nb) nb.addEventListener('click', function () {
        var code = window.prompt('Coupon code (e.g. WELCOME10)'); if (!code) return;
        var type = (window.prompt('Type: PERCENTAGE or FIXED_AMOUNT', 'PERCENTAGE') || 'PERCENTAGE').toUpperCase();
        var value = parseFloat(window.prompt('Value (e.g. 10 for 10%)')); if (!(value > 0)) return UI.toast('Invalid value');
        api.admin.coupons.create({ code: code.toUpperCase(), type: type, value: value }).then(function () { UI.toast('Coupon created'); renderDiscounts(); })
          .catch(function (err) { UI.toast(err.message || 'Could not create coupon'); });
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-delc]'), function (b) {
        b.addEventListener('click', function () {
          if (!window.confirm('Delete this coupon?')) return;
          api.admin.coupons.remove(b.getAttribute('data-delc')).then(function () { UI.toast('Coupon deleted'); renderDiscounts(); })
            .catch(function (err) { UI.toast(err.message || 'Could not delete'); });
        });
      });
    }).catch(function (err) { content.innerHTML = errBox(err.message || 'Failed to load coupons', 'd-retry'); var b = document.getElementById('d-retry'); if (b) b.addEventListener('click', renderDiscounts); });
  }

  function renderAnalytics() {
    var q = {}; if (state.range !== '0') q.dateFrom = rangeFrom(state.range);
    Promise.all([api.admin.analytics.sales(q), api.admin.analytics.topProducts({ limit: 10 }), api.admin.analytics.topCustomers({ limit: 10 })]).then(function (r) {
      var sales = r[0] || [], top = r[1] || [], cust = r[2] || [];
      var topRows = top.map(function (p) { return '<tr><td class="a-cell-main">' + esc(p.name) + '</td><td>' + esc(p.salesCount) + '</td><td>' + money(p.revenue) + '</td></tr>'; }).join('');
      var custRows = cust.map(function (c) { return '<tr><td class="a-cell-sub">' + esc(c.userId || '') + '</td><td>' + esc(c.orderCount || 0) + '</td><td>' + money(c.totalSpent || c.totalAmount || 0) + '</td></tr>'; }).join('');
      content.innerHTML = '<div class="a-toolbar"><div class="a-seg" id="ov-range">' + rangeBtns() + '</div></div>' +
        '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Sales</h2></div>' + lineChart(sales) + '</div>' +
        '<div class="a-grid a-grid--2">' +
        '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Top products</h2></div>' + (topRows ? '<table class="a-table"><thead><tr><th>Product</th><th>Sold</th><th>Revenue</th></tr></thead><tbody>' + topRows + '</tbody></table>' : '<div class="a-empty">No data</div>') + '</div>' +
        '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Top customers</h2></div>' + (custRows ? '<table class="a-table"><thead><tr><th>User</th><th>Orders</th><th>Spent</th></tr></thead><tbody>' + custRows + '</tbody></table>' : '<div class="a-empty">No data</div>') + '</div>' +
        '</div>';
      wireRange();
    }).catch(function (err) { content.innerHTML = errBox(err.message || 'Failed to load analytics', 'an-retry'); var b = document.getElementById('an-retry'); if (b) b.addEventListener('click', renderAnalytics); });
  }

  function renderUsers() {
    api.admin.users({ page: 1, limit: 50 }).then(function (res) {
      var items = res.items || [];
      var rows = items.map(function (u) {
        var roleSel = '<select class="a-select" data-role="' + u.id + '">' + ['CUSTOMER', 'MODERATOR', 'ADMIN'].map(function (r) { return '<option value="' + r + '"' + (r === u.role ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select>';
        return '<tr><td class="a-cell-main">' + esc(((u.firstName || '') + ' ' + (u.lastName || '')).trim() || '—') + '</td><td class="a-cell-sub">' + esc(u.email) + '</td><td>' + roleSel + '</td><td class="a-cell-sub">' + fmtDate(u.createdAt) + '</td></tr>';
      }).join('');
      content.innerHTML = '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Admin &amp; Users</h2><span class="a-help">Server enforces ADMIN role</span></div>' +
        (rows ? '<div style="overflow:auto"><table class="a-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="a-empty">No users</div>') + '</div>';
      Array.prototype.forEach.call(document.querySelectorAll('[data-role]'), function (sel) {
        sel.addEventListener('change', function () {
          sel.disabled = true;
          api.admin.setUserRole(sel.getAttribute('data-role'), sel.value).then(function () { UI.toast('Role updated'); renderUsers(); })
            .catch(function (err) { sel.disabled = false; UI.toast(err.message || 'Could not update role'); });
        });
      });
    }).catch(function (err) { content.innerHTML = errBox(err.message || 'Failed to load users', 'u-retry'); var b = document.getElementById('u-retry'); if (b) b.addEventListener('click', renderUsers); });
  }

  function renderSettings() {
    content.innerHTML = '<div class="a-card"><div class="a-card__head"><h2 class="a-card__title">Store Settings</h2><span class="a-badge">Not configured</span></div>' +
      '<p class="a-help">There is no store-settings endpoint in the backend yet, so this section is intentionally read-only. Store name, contact details, shipping rules and policies need a backend settings model before they can be edited here.</p>' +
      '<p class="a-help" style="margin-top:.6rem">Currency is fixed to <strong>MAD (DH)</strong> and payment is <strong>Cash on Delivery</strong> only at launch.</p></div>';
  }

  function init() {
    if (!api.isAuthed()) { location.replace('auth.html?next=admin.html'); return; }
    var u = api.store.user;
    if (u && u.role && u.role !== 'ADMIN') {
      content.innerHTML = errBox('You do not have access to the admin console. An administrator account is required.');
      return;
    }
    document.getElementById('a-user').textContent = u ? (((u.firstName || '') + ' ' + (u.lastName || '')).trim() || u.email) + ' · ' + (u.role || '') : '—';
    buildNav();
    setTab('overview');
    document.getElementById('a-burger').addEventListener('click', function () { shell.classList.toggle('is-open'); });
    document.getElementById('a-signout').addEventListener('click', function () {
      var p = (api.auth && api.auth.logout) ? api.auth.logout() : Promise.resolve();
      p.catch(function () {}).then(function () { api.store.clear(); location.replace('auth.html'); });
    });
  }

  init();
})();
