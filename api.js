/* ============ ورقة — عميل الـ API ============ */
/* العنوان بيجي من window.WARQA_API_BASE أو من إعداد محفوظ، ولو مفيش يشتغل الموقع في الوضع المحلي. */
window.WarqaAPI = (function () {
  'use strict';
  var BASE = (window.WARQA_API_BASE || localStorage.getItem('warqa.apiBase') || '').replace(/\/+$/, '');
  var TOKEN_KEY = 'warqa.token';

  function token() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(t) { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); }

  function req(path, opts) {
    opts = opts || {};
    if (!BASE) return Promise.reject(new Error('offline'));
    var headers = { 'content-type': 'application/json' };
    if (token()) headers.authorization = 'Bearer ' + token();
    return fetch(BASE + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || ('HTTP ' + res.status));
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  return {
    ready: !!BASE,
    base: BASE,
    token: token,
    setToken: setToken,
    req: req,
    signup: function (email, password, name) { return req('/signup', { method: 'POST', body: { email: email, password: password, name: name } }); },
    login: function (email, password) { return req('/login', { method: 'POST', body: { email: email, password: password } }); },
    logout: function () { return req('/logout', { method: 'POST' }).then(function (r) { setToken(''); return r; }, function (e) { setToken(''); throw e; }); },
    me: function () { return req('/me'); },
    saveProfile: function (profile) { return req('/profile', { method: 'POST', body: profile }); },
    listExams: function () { return req('/exams'); },
    saveExam: function (exam) { return req('/exams', { method: 'POST', body: exam }); },
    deleteExam: function (id) { return req('/exams/' + encodeURIComponent(id), { method: 'DELETE' }); },
    listNotes: function () { return req('/notes'); },
    saveNote: function (note) { return req('/notes', { method: 'POST', body: note }); },
    deleteNote: function (id) { return req('/notes/' + encodeURIComponent(id), { method: 'DELETE' }); },
    bank: function () { return req('/bank'); },
    saveBank: function (items) { return req('/bank', { method: 'POST', body: { items: items } }); },
    pay: function (payload) { return req('/pay', { method: 'POST', body: payload }); },
    myRequests: function () { return req('/pay/mine'); },
    adminPending: function () { return req('/admin/pending'); },
    adminStats: function () { return req('/admin/stats'); },
    adminApprove: function (id, days) { return req('/admin/approve', { method: 'POST', body: { id: id, days: days || 30 } }); },
    adminReject: function (id, reason) { return req('/admin/reject', { method: 'POST', body: { id: id, reason: reason || '' } }); },
    ai: function (payload) { return req('/ai', { method: 'POST', body: payload }); }
  };
})();
