/* ============ ورقة — عميل الـ API ============ */
/* السيرفر: warqa-api. كل النداءات POST JSON والتوكن في جسم الطلب "t". */
window.WarqaAPI = (function () {
  'use strict';
  var BASE = (window.WARQA_API_BASE || localStorage.getItem('warqa.apiBase') || 'https://warqa-api.workbykomsan.workers.dev').replace(/\/+$/, '');
  var TOKEN_KEY = 'warqa.token';

  function token() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(t) { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); }

  function req(path, body) {
    body = body || {};
    if (token() && body.t == null) body.t = token();
    return fetch(BASE + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || data.message || ('HTTP ' + res.status));
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function getVal(k) {
    return req('/get', { k: k }).then(function (r) {
      if (r && typeof r === 'object') {
        if (r.v !== undefined) return r.v;
        if (r.value !== undefined) return r.value;
      }
      return r;
    });
  }

  return {
    ready: true,
    base: BASE,
    token: token,
    setToken: setToken,
    req: req,
    signup: function (email, password, name) { return req('/signup', { e: email, p: password, name: name || '' }); },
    login: function (email, password) { return req('/login', { e: email, p: password }); },
    reset: function (email, rc, password) { return req('/reset', { e: email, rc: rc, p: password }); },
    newcode: function () { return req('/newcode'); },
    logout: function () { setToken(''); return Promise.resolve(); },
    me: function () { return req('/me'); },
    get: getVal,
    set: function (k, v) { return req('/set', { k: k, v: v }); },
    usage: function (peek) { return req('/usage', peek ? { peek: 1 } : {}); },
    pay: function (payload) { return req('/pay', payload); },
    myRequests: function () { return req('/pay/mine'); },
    adminLogin: function (s) { return req('/admin/login', { s: s }); },
    adminList: function (st) { return req('/admin/list', st ? { st: st } : {}); },
    adminImg: function (id) { return req('/admin/img', { id: id }); },
    adminAct: function (id, a, note) { return req('/admin/act', { id: id, a: a, note: note || '' }); },
    adminStats: function () { return req('/admin/stats'); },
    ai: function (payload) { return req('/ai', payload); }
  };
})();
