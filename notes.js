/* ============ ورقة — منشئ المذكرات ============ */
(function () {
  'use strict';
  const LS = 'warqa.notes.v1';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const TYPES = { h2: 'عنوان درس', p: 'فقرة', law: 'مربع قانون', note: 'ملاحظة هامة', ex: 'تدريب' };

  function defaults() {
    return {
      title: '', subject: '', grade: '', term: '', cover: 'teal',
      blocks: [
        { id: uid(), type: 'h2', text: 'الوحدة الأولى' },
        { id: uid(), type: 'p', text: 'اكتب هنا شرح الدرس… تقدر تستخدم $x^2$ للمعادلات.' },
        { id: uid(), type: 'law', text: 'مساحة المربع = طول الضلع × نفسه' },
        { id: uid(), type: 'note', text: 'ركز في الوحدات قبل التعويض في القانون.' },
        { id: uid(), type: 'ex', text: 'مربع طول ضلعه ٥ سم — احسب مساحته.' }
      ]
    };
  }
  function load() {
    try {
      const raw = localStorage.getItem(LS);
      if (raw) { const d = JSON.parse(raw); d.blocks = Array.isArray(d.blocks) ? d.blocks : []; return Object.assign(defaults(), d); }
    } catch (e) { }
    return defaults();
  }
  function profile() {
    try {
      const raw = localStorage.getItem('warqa.v1');
      if (raw) return (JSON.parse(raw).profile) || {};
    } catch (e) { }
    return {};
  }

  let S = load();
  let saveTimer = null;
  function save(now) {
    clearTimeout(saveTimer);
    const w = () => {
      try {
        localStorage.setItem(LS, JSON.stringify(S));
        const f = $('#savedFlag'); if (f) { f.textContent = 'محفوظ ✓'; setTimeout(() => f.textContent = 'محفوظ تلقائيًا', 1000); }
      } catch (e) { toast('مساحة التخزين اتملت'); }
    };
    if (now) { w(); pushCloud(); } else saveTimer = setTimeout(w, 300);
  }

  /* ---------- cloud sync ---------- */
  let syncTs = 0;
  try { syncTs = (JSON.parse(localStorage.getItem('warqa.sync') || '{}')).notes || 0; } catch (e) { }
  function apiOn() { return window.WarqaAPI && window.WarqaAPI.ready && window.WarqaAPI.token(); }
  function saveSyncTs() {
    try {
      const all = JSON.parse(localStorage.getItem('warqa.sync') || '{}');
      all.notes = syncTs;
      localStorage.setItem('warqa.sync', JSON.stringify(all));
    } catch (e) { }
  }
  function pushCloud() {
    if (!apiOn()) return;
    syncTs = Date.now();
    saveSyncTs();
    window.WarqaAPI.set('notes', { ts: syncTs, data: S }).catch(function () { });
  }
  function pullCloud() {
    if (!apiOn()) return;
    window.WarqaAPI.get('notes').then(function (v) {
      if (!v || typeof v !== 'object' || !v.ts || !v.data) return;
      if (syncTs >= v.ts) return;
      S = Object.assign(defaults(), v.data);
      syncTs = v.ts;
      saveSyncTs();
      try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { }
      renderMeta(); renderBlocks(); renderPaper();
    }).catch(function () { });
  }
  function toast(m) { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 1800); }

  function math(el) {
    if (typeof window.renderMathInElement !== 'function') return;
    try { window.renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false, strict: false }); } catch (e) { }
  }

  function renderBlocks() {
    const wrap = $('#blocks'); if (!wrap) return;
    wrap.innerHTML = S.blocks.map((b, i) => (
      '<div class="blk" data-b="' + b.id + '">' +
      '<div class="blk-head"><span class="blk-type">' + TYPES[b.type] + '</span>' +
      '<div class="blk-tools"><button data-bact="up">▲</button><button data-bact="down">▼</button><button data-bact="del">حذف</button></div></div>' +
      '<textarea data-bf="text" rows="' + (b.type === 'p' ? 4 : 2) + '" placeholder="اكتب المحتوى…">' + esc(b.text) + '</textarea>' +
      '</div>'
    )).join('');
    $('#emptyState').style.display = S.blocks.length ? 'none' : 'block';
  }

  function renderMeta() {
    $$('[data-n]').forEach((el) => { el.value = S[el.dataset.n] || ''; });
  }

  function coverHTML(p) {
    const c = S.cover;
    const bg = c === 'bold' ? 'background:#12211f;color:#fff;' : c === 'paper' ? 'background:#fbfaf6;color:#111;border:1px solid #e6e2da;' : 'background:linear-gradient(160deg,#0f6b5c,#0a4f45);color:#fff;';
    const accent = c === 'bold' ? '#8fd6c3' : c === 'paper' ? '#0f6b5c' : '#cfe9e2';
    return '<div class="n-cover" style="' + bg + 'border-radius:4px">' +
      (p.logo ? '<img src="' + p.logo + '" alt="" style="width:22mm;height:22mm;object-fit:contain;margin:0 auto 4mm">' : '') +
      '<div class="badge" style="color:' + accent + '">' + esc(S.subject || p.subject || 'مذكرة') + '</div>' +
      '<h1>' + esc(S.title || 'مذكرة') + '</h1>' +
      '<div class="line" style="background:' + accent + '"></div>' +
      (S.grade ? '<p class="sub" style="opacity:.9">' + esc(S.grade) + '</p>' : '') +
      (S.term ? '<p class="sub" style="opacity:.75">' + esc(S.term) + '</p>' : '') +
      '<p class="teach" style="color:' + accent + '">أ/ ' + esc(p.teacherName || 'اسم المدرس') + '</p>' +
      (p.school ? '<p class="sub" style="opacity:.7;font-size:11pt">' + esc(p.school) + '</p>' : '') +
      '</div>';
  }

  function blockHTML(b) {
    const t = esc(b.text || '');
    if (b.type === 'h2') return '<div class="n-h2">' + t + '</div>';
    if (b.type === 'law') return '<div class="n-law"><span class="t">قانون</span>' + t + '</div>';
    if (b.type === 'note') return '<div class="n-note"><span class="t">ملاحظة هامة</span>' + t + '</div>';
    if (b.type === 'ex') return '<div class="n-ex"><span class="t">تدريب</span>' + t + '</div>';
    return '<p class="n-p">' + t + '</p>';
  }

  function paperHTML() {
    const p = profile();
    const wm = p.watermarkOn === false ? '' : '<div class="wm" aria-hidden="true">' +
      Array.from({ length: 12 }, () => '<span>' + esc(p.watermark || p.teacherName || 'ورقة') + '</span>').join('') + '</div>';
    return wm + coverHTML(p) +
      '<div class="n-body">' + S.blocks.map(blockHTML).join('') + '</div>' +
      '<div class="n-foot"><span>أ/ ' + esc(p.teacherName || '') + (p.phone ? ' — ' + esc(p.phone) : '') + '</span><span>ورقة</span></div>';
  }

  function renderPaper() {
    const el = $('#paper'); if (!el) return;
    el.innerHTML = paperHTML();
    math(el);
    fit();
  }
  function renderPrint() {
    const root = $('#print-root');
    root.innerHTML = '<div class="paper">' + paperHTML() + '</div>';
    math(root);
  }
  function fit() {
    const wrap = $('#paperWrap'), paper = $('#paper');
    if (!wrap || !paper) return;
    if (window.matchMedia('(max-width:760px)').matches && document.body.dataset.mview !== 'preview') { paper.style.zoom = ''; return; }
    const avail = (wrap.clientWidth || (window.innerWidth - 40)) - 24;
    paper.style.zoom = Math.min(1, Math.max(0.26, avail / 794));
  }

  async function doPrint() {
    renderPrint();
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
    await new Promise((r) => setTimeout(r, 150));
    window.print();
  }

  function bind() {
    document.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.n) { S[t.dataset.n] = t.value; save(); renderPaper(); return; }
      if (t.dataset.bf) {
        const blk = t.closest('.blk'); const b = S.blocks.find((x) => x.id === blk.dataset.b);
        if (b) { b.text = t.value; save(); renderPaper(); }
      }
    });
    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.n) { S[t.dataset.n] = t.value; save(); renderPaper(); }
    });
    document.addEventListener('click', (e) => {
      const el = e.target.closest('button, [data-mview]');
      if (!el) return;
      if (el.dataset.mview) {
        document.body.dataset.mview = el.dataset.mview;
        $$('[data-mview]').forEach((b) => b.classList.toggle('on', b.dataset.mview === el.dataset.mview));
        requestAnimationFrame(fit); setTimeout(fit, 90); return;
      }
      if (el.dataset.add) {
        S.blocks.push({ id: uid(), type: el.dataset.add, text: '' });
        save(); renderBlocks(); renderPaper();
        const last = $('#blocks .blk:last-child textarea'); if (last) last.focus();
        return;
      }
      if (el.dataset.bact) {
        const blk = el.closest('.blk'); const i = S.blocks.findIndex((x) => x.id === blk.dataset.b);
        if (i < 0) return;
        const a = el.dataset.bact;
        if (a === 'up' && i > 0) { const [x] = S.blocks.splice(i, 1); S.blocks.splice(i - 1, 0, x); }
        if (a === 'down' && i < S.blocks.length - 1) { const [x] = S.blocks.splice(i, 1); S.blocks.splice(i + 1, 0, x); }
        if (a === 'del') S.blocks.splice(i, 1);
        save(); renderBlocks(); renderPaper(); return;
      }
      if (el.dataset.act === 'print') { doPrint(); return; }
      if (el.dataset.act === 'newcover') { toast('الغلاف بيتغير من قائمة "غلاف المذكرة"'); return; }
    });
    window.addEventListener('resize', fit);
    window.addEventListener('beforeprint', renderPrint);
    window.addEventListener('beforeunload', () => save(true));
  }

  document.addEventListener('DOMContentLoaded', () => {
    bind(); renderMeta(); renderBlocks(); renderPaper();
    setTimeout(fit, 80);
    pullCloud();
  });
})();
