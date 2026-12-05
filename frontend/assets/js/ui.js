/* ==========================================================================
   COSMAN — Shared UI helpers (header/footer, product card, money, toast)
   ========================================================================== */
(function () {
  'use strict';

  var CURRENCY = (window.COSMAN_CURRENCY) || { symbol: 'DH', code: 'MAD', locale: 'en-MA' };

  function money(amount) {
    var n = Number(amount);
    if (!isFinite(n)) return '';
    var s = new Intl.NumberFormat(CURRENCY.locale || 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
    return CURRENCY.symbol + '\u00A0' + s;
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function placeholder(label) {
    return '<div class="media-placeholder" aria-hidden="true"><div class="media-placeholder__inner">' +
      '<div class="media-placeholder__mark">COSMAN</div>' +
      '<div class="media-placeholder__label">' + esc(label || 'Photo coming') + '</div>' +
      '</div></div>';
  }

  function productCard(p) {
    if (!p) return '';
    var href = 'product.html?slug=' + encodeURIComponent(p.slug || p.id);
    var hasImg = !!(p.mainImage && /^https?:\/\//.test(p.mainImage));
    var compare = (p.compareAtPrice && Number(p.compareAtPrice) > Number(p.price))
      ? '<span class="price--compare">' + money(p.compareAtPrice) + '</span>' : '';
    var badge = p.isFeatured ? '<span class="badge">Featured</span>'
      : (p.compareAtPrice && Number(p.compareAtPrice) > Number(p.price) ? '<span class="badge">Sale</span>' : '');
    return '<article class="card product-card">' +
      '<a class="product-card__media' + (hasImg ? '' : ' is-empty') + '" href="' + href + '">' + badge +
        placeholder('Photo coming') +
        (hasImg ? '<img src="' + esc(p.mainImage) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="this.remove()">' : '') +
      '</a>' +
      '<div class="product-card__body">' +
        '<div class="product-card__meta">' + esc(p.brand || 'COSMAN') + '</div>' +
        '<a class="product-card__name" href="' + href + '">' + esc(p.name || 'Untitled') + '</a>' +
        '<div class="product-card__price">' + money(p.price) + compare + '</div>' +
      '</div></article>';
  }

  function currentPage() {
    var f = (location.pathname.split('/').pop() || 'index.html');
    return f === '' ? 'index.html' : f;
  }

  function renderHeader(active) {
    var host = document.getElementById('site-header');
    if (!host) return;
    active = active || currentPage();
    var user = window.COSMAN && window.COSMAN.store.user;
    var accountLabel = user ? (user.firstName || 'Account') : 'Account';
    function nav(href, label) {
      var cur = (href === active) ? ' aria-current="page"' : '';
      return '<a href="' + href + '"' + cur + '>' + label + '</a>';
    }
    host.className = 'site-header';
    host.innerHTML =
      '<div class="container site-header__bar">' +
        '<a class="brand" href="index.html" aria-label="COSMAN home">' +
          '<span class="brand__word">Cosman</span><span class="brand__dot"></span>' +
        '</a>' +
        '<nav class="nav" aria-label="Primary">' +
          nav('shop.html', 'Shop') +
          nav('shop.html?sort=newest', 'New Arrivals') +
          nav('index.html#house', 'The House') +
        '</nav>' +
        '<div class="header-actions">' +
          '<a class="icon-btn" href="auth.html" aria-label="' + esc(accountLabel) + '" title="' + esc(accountLabel) + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>' +
          '</a>' +
          '<a class="icon-btn" href="cart.html" aria-label="Cart">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>' +
            '<span class="cart-count" id="cart-count" hidden>0</span>' +
          '</a>' +
          '<button class="icon-btn nav-toggle" id="nav-toggle" aria-label="Menu" aria-expanded="false">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>';
    var toggle = document.getElementById('nav-toggle');
    var navEl = host.querySelector('.nav');
    if (toggle && navEl) {
      toggle.addEventListener('click', function () {
        var open = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!open));
        navEl.style.display = open ? '' : 'flex';
        navEl.style.position = 'absolute';
        navEl.style.flexDirection = 'column';
        navEl.style.background = 'var(--bg)';
        navEl.style.padding = '1rem 1.25rem';
        navEl.style.insetInline = '0';
        navEl.style.top = 'var(--header-h)';
        navEl.style.borderBottom = '1px solid var(--line)';
        navEl.style.gap = '.85rem';
      });
    }
  }

  function renderFooter() {
    var host = document.getElementById('site-footer');
    if (!host) return;
    host.className = 'site-footer';
    host.innerHTML =
      '<div class="container">' +
        '<div class="footer-grid">' +
          '<div class="footer-brand">' +
            '<a class="brand" href="index.html"><span class="brand__word">Cosman</span><span class="brand__dot"></span></a>' +
            '<p class="lead" style="margin-top:1rem;color:var(--c-muted-dark)">Footwear crafted with intention. Designed in Morocco.</p>' +
          '</div>' +
          '<div class="footer-col"><h4>Shop</h4><ul role="list">' +
            '<li><a href="shop.html">All Footwear</a></li><li><a href="shop.html?sort=newest">New Arrivals</a></li>' +
            '<li><a href="shop.html?featured=true">Featured</a></li></ul></div>' +
          '<div class="footer-col"><h4>Maison</h4><ul role="list">' +
            '<li><a href="index.html#house">The House</a></li><li><a href="index.html#house">Craftsmanship</a></li>' +
            '<li><a href="auth.html">Account</a></li></ul></div>' +
          '<div class="footer-col"><h4>Support</h4><ul role="list">' +
            '<li><a href="cart.html">Cart</a></li><li><a href="shop.html">Shipping</a></li>' +
            '<li><a href="shop.html">Returns</a></li></ul></div>' +
        '</div>' +
        '<div class="footer-bottom"><span>&copy; ' + new Date().getFullYear() + ' COSMAN. All rights reserved.</span>' +
          '<span>Made in Morocco</span></div>' +
      '</div>';
  }

  function toast(message) {
    var wrap = document.querySelector('.toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }

  function setCartCount(n) {
    var el = document.getElementById('cart-count');
    if (!el) return;
    if (n && n > 0) { el.textContent = String(n); el.hidden = false; } else { el.hidden = true; }
  }

  function refreshCartCount() {
    if (!window.COSMAN || !window.COSMAN.isAuthed()) { setCartCount(0); return; }
    window.COSMAN.cart.get().then(function (cart) {
      var count = (cart && cart.items ? cart.items : []).reduce(function (a, i) { return a + (i.quantity || 0); }, 0);
      setCartCount(count);
    }).catch(function () {});
  }

  function syncCurrency() {
    try {
      var base = window.COSMAN && window.COSMAN.config && window.COSMAN.config.BASE;
      if (!base) return;
      fetch(base + '/store/config').then(function (r) { return r.json(); }).then(function (j) {
        var c = j && j.data && j.data.currency;
        if (c && c.code) { CURRENCY = c; window.COSMAN_UI.currency = CURRENCY; }
      }).catch(function () {});
    } catch (e) {}
  }

  window.COSMAN_UI = {
    money: money, esc: esc, placeholder: placeholder, productCard: productCard,
    renderHeader: renderHeader, renderFooter: renderFooter, toast: toast,
    setCartCount: setCartCount, refreshCartCount: refreshCartCount, currency: CURRENCY
  };
  syncCurrency();
})();
