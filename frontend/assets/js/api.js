/* ==========================================================================
   COSMAN — API Client (vanilla, no framework)
   Matches the verified backend contract: /api/v1
   Auth: Bearer access token (CSRF-exempt) + HttpOnly refresh cookie.
   ========================================================================== */
(function () {
  'use strict';

  var host = location.hostname;
  var isLocal = host === 'localhost' || host === '127.0.0.1' || host === '' || host === '0.0.0.0';
  var ORIGIN = window.__COSMAN_API_URL__ || (isLocal ? 'http://localhost:5000' : 'https://api.cosman.com');
  var BASE = ORIGIN + '/api/v1';

  var TOKEN_KEY = 'cosman_access_token';
  var USER_KEY = 'cosman_user';

  var store = {
    get token() { return localStorage.getItem(TOKEN_KEY) || null; },
    set token(v) { if (v) localStorage.setItem(TOKEN_KEY, v); else localStorage.removeItem(TOKEN_KEY); },
    get user() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (e) { return null; } },
    set user(u) { if (u) localStorage.setItem(USER_KEY, JSON.stringify(u)); else localStorage.removeItem(USER_KEY); },
    clear: function () { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); }
  };

  var csrfToken = null;
  function getCsrf(force) {
    if (csrfToken && !force) return Promise.resolve(csrfToken);
    return fetch(BASE + '/csrf-token', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (b) { csrfToken = b && b.csrfToken ? b.csrfToken : null; return csrfToken; })
      .catch(function () { csrfToken = null; return null; });
  }

  function ApiError(message, status, details) {
    this.name = 'ApiError';
    this.message = message || 'Request failed';
    this.status = status || 0;
    this.details = details || null;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function buildQuery(query) {
    if (!query) return '';
    var parts = [];
    Object.keys(query).forEach(function (k) {
      var v = query[k];
      if (v === undefined || v === null || v === '') return;
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  function request(method, path, opts) {
    opts = opts || {};
    var auth = opts.auth !== false;
    var url = BASE + path + buildQuery(opts.query);
    var headers = { 'Accept': 'application/json' };
    var unsafe = ['GET', 'HEAD', 'OPTIONS'].indexOf(method) === -1;
    var token = auth ? store.token : null;

    if (token) headers['Authorization'] = 'Bearer ' + token;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

    var pre = Promise.resolve();
    // Cookie-authenticated unsafe requests need the double-submit CSRF token.
    if (unsafe && !token) {
      pre = getCsrf().then(function (t) { if (t) headers['X-CSRF-Token'] = t; });
    }

    return pre.then(function () {
      return fetch(url, {
        method: method,
        headers: headers,
        credentials: 'include',
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
      });
    }).catch(function () {
      throw new ApiError('Network error — is the API running at ' + ORIGIN + '?', 0);
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (payload) {
        if (!res.ok || (payload && payload.success === false)) {
          throw new ApiError((payload && payload.message) || ('Request failed (' + res.status + ')'), res.status, payload && payload.errors);
        }
        return payload ? (payload.data !== undefined ? payload.data : payload) : null;
      });
    });
  }

  function persistSession(data) {
    if (data && data.tokens && data.tokens.accessToken) store.token = data.tokens.accessToken;
    if (data && data.user) store.user = data.user;
    return data;
  }

  function uploadRequest(path, files, onProgress) {
    return new Promise(function (resolve, reject) {
      var fd = new FormData();
      Array.prototype.forEach.call(files, function (f) { fd.append('images', f); });
      var xhr = new XMLHttpRequest();
      xhr.open('POST', BASE + path, true);
      if (store.token) xhr.setRequestHeader('Authorization', 'Bearer ' + store.token);
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.upload.onprogress = function (e) { if (onProgress && e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
      xhr.onload = function () {
        var body = null; try { body = JSON.parse(xhr.responseText); } catch (e) {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(body && body.data ? body.data : body);
        else reject(new ApiError((body && body.message) || 'Upload failed', xhr.status, body));
      };
      xhr.onerror = function () { reject(new ApiError('Network error during upload', 0)); };
      xhr.send(fd);
    });
  }

  var api = {
    config: { origin: ORIGIN, base: BASE },
    store: store,
    isAuthed: function () { return !!store.token; }, storeConfig: function () { return request('GET', '/store/config', { auth: false }); },

    auth: {
      login: function (email, password) {
        return request('POST', '/auth/login', { body: { email: email, password: password }, auth: false }).then(persistSession);
      },
      register: function (payload) {
        return request('POST', '/auth/register', { body: payload, auth: false }).then(persistSession);
      },
      me: function () { return request('GET', '/auth/me'); },
      logout: function () {
        return request('POST', '/auth/logout', {}).catch(function () {}).then(function () { store.clear(); });
      },
      refresh: function () {
        return request('POST', '/auth/refresh-token', { auth: false }).then(function (d) {
          if (d && d.accessToken) store.token = d.accessToken;
          return d;
        });
      },
      forgotPassword: function (email) { return request('POST', '/auth/forgot-password', { body: { email: email }, auth: false }); },
      resetPassword: function (token, password, confirmPassword) { return request('POST', '/auth/reset-password', { query: { token: token }, body: { password: password, confirmPassword: confirmPassword }, auth: false }); }
    },

    users: {
      profile: function () { return request('GET', '/users/profile'); },
      updateProfile: function (payload) { return request('PUT', '/users/profile', { body: payload }); },
      updateEmail: function (payload) { return request('PUT', '/users/email', { body: payload }); },
      addresses: {
        list: function () { return request('GET', '/users/addresses'); },
        add: function (payload) { return request('POST', '/users/addresses', { body: payload }); },
        update: function (id, payload) { return request('PUT', '/users/addresses/' + encodeURIComponent(id), { body: payload }); },
        remove: function (id) { return request('DELETE', '/users/addresses/' + encodeURIComponent(id)); },
        setDefault: function (id) { return request('PATCH', '/users/addresses/' + encodeURIComponent(id) + '/default'); }
      }
    },

    products: {
      list: function (query) { return request('GET', '/products', { query: query, auth: false }); },
      featured: function (limit) { return request('GET', '/products/featured', { query: { limit: limit || 8 }, auth: false }); },
      search: function (q, limit) { return request('GET', '/products/search', { query: { q: q, limit: limit || 10 }, auth: false }); },
      bySlug: function (slug) { return request('GET', '/products/' + encodeURIComponent(slug), { auth: false }); },
      related: function (id) { return request('GET', '/products/' + encodeURIComponent(id) + '/related', { auth: false }); }
    },

    categories: {
      list: function () { return request('GET', '/categories', { auth: false }); },
      tree: function () { return request('GET', '/categories/tree', { auth: false }); }
    },

    cart: {
      get: function () { return request('GET', '/cart'); },
      add: function (payload) { return request('POST', '/cart/items', { body: payload }); },
      update: function (id, quantity) { return request('PUT', '/cart/items/' + encodeURIComponent(id), { body: { quantity: quantity } }); },
      remove: function (id) { return request('DELETE', '/cart/items/' + encodeURIComponent(id)); },
      clear: function () { return request('DELETE', '/cart'); },
      applyCoupon: function (code) { return request('POST', '/cart/coupon', { body: { code: code } }); }
    },

    orders: {
      create: function (payload) { return request('POST', '/orders', { body: payload }); },
      mine: function (query) { return request('GET', '/orders', { query: query }); },
      get: function (id) { return request('GET', '/orders/' + encodeURIComponent(id)); },
      cancel: function (id) { return request('PUT', '/orders/' + encodeURIComponent(id) + '/cancel'); }
    },

    payments: {
      stripeIntent: function (orderId) { return request('POST', '/payments/stripe/intent', { body: { orderId: orderId } }); },
      paypalCreate: function (orderId) { return request('POST', '/payments/paypal/create', { body: { orderId: orderId } }); },
      youcanpayCheckout: function (orderId) { return request('POST', '/payments/youcanpay/checkout', { body: { orderId: orderId } }); },
      paypalCapture: function (orderId, paypalOrderId) { return request('POST', '/payments/paypal/capture', { body: { orderId: orderId, paypalOrderId: paypalOrderId } }); }
    },

    uploads: {
      images: function (files, onProgress) { return uploadRequest('/uploads/images', files, onProgress); },
      remove: function (payload) { return request('DELETE', '/uploads/images', { body: payload }); }
    },

    admin: {
      stats: function (q) { return request('GET', '/admin/dashboard/stats', { query: q }); },
      users: function (query) { return request('GET', '/admin/users', { query: query }); },
      setUserRole: function (id, role) { return request('PUT', '/admin/users/' + encodeURIComponent(id) + '/role', { body: { role: role } }); },
      setUserActive: function (id, isActive) { return request('PATCH', '/admin/users/' + encodeURIComponent(id) + '/active', { body: { isActive: isActive } }); },
      user: function (id) { return request('GET', '/admin/users/' + encodeURIComponent(id)); },
      customers: { list: function (q) { return request('GET', '/admin/customers', { query: q }); } },
      analytics: {
        sales: function (q) { return request('GET', '/admin/analytics/sales', { query: q }); },
        topProducts: function (q) { return request('GET', '/admin/analytics/top-products', { query: q }); },
        topCustomers: function (q) { return request('GET', '/admin/analytics/top-customers', { query: q }); },
        orderStats: function (q) { return request('GET', '/admin/analytics/order-stats', { query: q }); }
      },
      coupons: {
        list: function () { return request('GET', '/coupons'); },
        create: function (p) { return request('POST', '/coupons', { body: p }); },
        update: function (id, p) { return request('PUT', '/coupons/' + encodeURIComponent(id), { body: p }); },
        remove: function (id) { return request('DELETE', '/coupons/' + encodeURIComponent(id)); }
      },
      orders: function (query) { return request('GET', '/orders/all', { query: query }); },
      updateOrderStatus: function (id, payload) { return request('PUT', '/orders/' + encodeURIComponent(id) + '/status', { body: payload }); },
      products: {
        list: function (q) { return request('GET', '/admin/products', { query: q }); },
        create: function (payload) { return request('POST', '/products', { body: payload }); },
        update: function (id, payload) { return request('PUT', '/products/' + encodeURIComponent(id), { body: payload }); },
        remove: function (id) { return request('DELETE', '/products/' + encodeURIComponent(id)); }
      },
      categories: {
        create: function (payload) { return request('POST', '/categories', { body: payload }); },
        update: function (id, payload) { return request('PUT', '/categories/' + encodeURIComponent(id), { body: payload }); },
        remove: function (id) { return request('DELETE', '/categories/' + encodeURIComponent(id)); }
      }
    }
  };

  window.COSMAN = api;
  window.cosmanApi = api;
  window.ApiError = ApiError;
})();
