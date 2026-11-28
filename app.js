/* ================= ورقة — app ================= */
(function () {
  'use strict';

  const LS = 'warqa.v1';
  const TYPES = { mcq: 'اختيار من متعدد', tf: 'صح وغلط', fill: 'أكمل', essay: 'مقالي' };
  const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* ---------- state ---------- */
  function defaults() {
    return {
      v: 1,
      profile: { teacherName: '', subject: '', school: '', phone: '', watermark: '', watermarkOn: true, logo: null },
      exam: {
        id: uid(), title: '', subject: '', grade: '', duration: '', date: '',
        totalMarks: '', instructions: '', model: 'أ', copy: 'student', questions: []
      },
      bank: []
    };
  }

  function sample() {
    const s = defaults();
    s.exam.title = 'امتحان الفصل الدراسي الأول';
    s.exam.subject = 'رياضيات';
    s.exam.grade = 'الصف الثالث الإعدادي';
    s.exam.duration = 'ساعة ونصف';
    s.exam.instructions = 'أجب عن جميع الأسئلة. الدرجة مكتوبة أمام كل سؤال.';
    s.exam.questions = [
      {
        id: uid(), type: 'mcq', text: 'ناتج $2^{3} \\times 2^{2}$ يساوي:', marks: 1, image: null,
        options: [{ id: uid(), text: '16' }, { id: uid(), text: '32' }, { id: uid(), text: '64' }, { id: uid(), text: '8' }],
        correct: 1
      },
      {
        id: uid(), type: 'tf', text: 'كل مربع هو مستطيل.', marks: 1, image: null, answer: 'true'
      },
      {
        id: uid(), type: 'fill', text: 'مساحة الدائرة = .............. × نصف القطر تربيع.', marks: 1, image: null,
        answer: 'π (باي)'
      },
      {
        id: uid(), type: 'essay', text: 'اشرح خطوات حل معادلة من الدرجة الأولى بمتغير واحد، مع مثال.', marks: 3, image: null, answer: ''
      }
    ];
    return s;
  }

  let S = load();

  function load() {
    try {
      const raw = localStorage.getItem(LS);
      if (raw) {
        const d = JSON.parse(raw);
        const base = defaults();
        d.profile = Object.assign(base.profile, d.profile || {});
        d.exam = Object.assign(base.exam, d.exam || {});
        d.bank = Array.isArray(d.bank) ? d.bank : [];
        d.exam.questions = Array.isArray(d.exam.questions) ? d.exam.questions : [];
        return d;
      }
    } catch (e) { /* ignore */ }
    return sample();
  }

  let saveTimer = null;
  function save(immediate) {
    clearTimeout(saveTimer);
    const write = () => {
      try {
        localStorage.setItem(LS, JSON.stringify(S));
        const f = $('#savedFlag');
        if (f) { f.classList.add('flash'); f.textContent = 'محفوظ ✓'; setTimeout(() => { f.classList.remove('flash'); f.textContent = 'محفوظ تلقائيًا'; }, 1200); }
      } catch (e) {
        toast('مساحة التخزين اتملت — قلل الصور أو احذف أسئلة قديمة');
      }
    };
    if (immediate) { write(); pushCloud(); } else saveTimer = setTimeout(write, 350);
  }

  /* ---------- cloud sync ---------- */
  var syncTs = {};
  try { syncTs = JSON.parse(localStorage.getItem('warqa.sync') || '{}'); } catch (e) { }

  function apiOn() { return window.WarqaAPI && window.WarqaAPI.ready && window.WarqaAPI.token(); }

  function pushCloud() {
    if (!apiOn()) return;
    var ts = Date.now();
    ['profile', 'exams', 'bank'].forEach(function (k) { syncTs[k] = ts; });
    try { localStorage.setItem('warqa.sync', JSON.stringify(syncTs)); } catch (e) { }
    window.WarqaAPI.set('profile', { ts: ts, data: S.profile }).catch(function () { });
    window.WarqaAPI.set('exams', { ts: ts, data: S.exam }).catch(function (err) {
      if (err && err.status === 402) toast('وصلت للحد الشهري في باقتك — رقّي من حسابي');
    });
    window.WarqaAPI.set('bank', { ts: ts, data: S.bank }).catch(function () { });
  }

  function pullCloud() {
    if (!apiOn()) return;
    ['profile', 'exams', 'bank'].forEach(function (k) {
      window.WarqaAPI.get(k).then(function (v) {
        if (!v || typeof v !== 'object' || !v.ts || !v.data) return;
        if ((syncTs[k] || 0) >= v.ts) return;
        if (k === 'profile') S.profile = Object.assign(S.profile, v.data);
        else if (k === 'exams') S.exam = Object.assign(S.exam, v.data);
        else if (k === 'bank') S.bank = Array.isArray(v.data) ? v.data : S.bank;
        syncTs[k] = v.ts;
        try { localStorage.setItem('warqa.sync', JSON.stringify(syncTs)); localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { }
        renderAll(); fillProfile();
      }).catch(function () { });
    });
  }

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- model shuffling ---------- */
  function rngFrom(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
    let a = h >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  // returns [{q, order, correct}] where order = option indexes in display order
  function modelQuestions(exam, model) {
    const base = exam.questions.map((q, i) => ({
      q,
      order: q.type === 'mcq' ? q.options.map((_, k) => k) : null,
      correct: q.type === 'mcq' ? (q.correct || 0) : null
    }));
    if (!model || model === 'أ') return base;
    const rng = rngFrom(exam.id + '::' + model);
    const shuffled = shuffle(base, rng);
    shuffled.forEach((item) => {
      if (item.q.type === 'mcq' && item.q.options.length > 1) {
        item.order = shuffle(item.order, rng);
      }
    });
    return shuffled;
  }

  /* ---------- paper ---------- */
  function marksOf(q) { const m = parseFloat(q.marks); return isNaN(m) ? 1 : m; }
  function totalOf(exam) {
    const t = parseFloat(exam.totalMarks);
    if (!isNaN(t) && t > 0) return t;
    return exam.questions.reduce((sum, q) => sum + marksOf(q), 0);
  }

  function renderMath(el) {
    if (!el || typeof window.renderMathInElement !== 'function') return;
    try {
      window.renderMathInElement(el, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false,
        strict: false
      });
    } catch (e) { /* ignore */ }
  }

  function paperHTML(exam, profile, model, copy) {
    const list = modelQuestions(exam, model);
    const total = totalOf(exam);
    const wmText = profile.watermark || profile.teacherName || 'ورقة';
    const wm = profile.watermarkOn === false ? '' :
      '<div class="wm" aria-hidden="true">' + Array.from({ length: 12 }, () => '<span>' + esc(wmText) + '</span>').join('') + '</div>';

    const title = exam.title || 'امتحان';
    const subBits = [exam.subject || profile.subject, exam.grade].filter(Boolean).map(esc).join(' — ');
    const isKey = copy === 'key';

    let qs = '';
    if (!list.length) {
      qs = '<p class="paper-empty">مفيش أسئلة لسه — ابدأ بإضافة سؤال من المحرر.</p>';
    } else {
      qs = list.map((item, i) => {
        const q = item.q;
        let body = '<p class="paper-q-text">' + esc(q.text || '') + '</p>';
        if (q.image) body += '<img class="paper-img" src="' + q.image + '" alt="">';

        if (q.type === 'mcq') {
          const opts = item.order.map((idx, pos) => {
            const o = q.options[idx] || { text: '' };
            const isRight = idx === q.correct;
            const cls = isKey && isRight ? ' class="paper-correct"' : '';
            return '<li class="paper-opt"><span class="l">' + LETTERS[pos] + ')</span><span' + cls + '>' + esc(o.text || '') + '</span></li>';
          }).join('');
          body += '<ul class="paper-opts' + (item.order.length === 4 ? ' two' : '') + '">' + opts + '</ul>';
          if (isKey) {
            const pos = item.order.indexOf(q.correct);
            body += '<div class="paper-key">الإجابة الصحيحة: <b>' + (LETTERS[pos] || '-') + '</b> — ' +
              esc((q.options[q.correct] || {}).text || '') + '</div>';
          }
        } else if (q.type === 'tf') {
          const yes = q.answer === 'true';
          if (isKey) {
            body += '<div class="paper-tf"><span class="' + (yes ? 'paper-correct' : '') + '"><i class="box"></i> صح' + (yes ? ' ✓' : '') + '</span>' +
              '<span class="' + (!yes ? 'paper-correct' : '') + '"><i class="box"></i> غلط' + (!yes ? ' ✓' : '') + '</span></div>';
          } else {
            body += '<div class="paper-tf"><span><i class="box"></i> صح</span><span><i class="box"></i> غلط</span></div>';
          }
        } else if (q.type === 'fill') {
          if (isKey && q.answer) body += '<div class="paper-key">الإجابة: <b>' + esc(q.answer) + '</b></div>';
        } else if (q.type === 'essay') {
          if (isKey && q.answer) {
            body += '<div class="paper-key">الإجابة النموذجية: <b>' + esc(q.answer) + '</b></div>';
          } else if (!isKey) {
            const lines = Math.max(2, Math.min(8, Math.round(marksOf(q) * 2)));
            body += '<div class="paper-lines">' + Array.from({ length: lines }, () => '<div></div>').join('') + '</div>';
          }
        }

        return '<div class="paper-q"><div class="paper-q-head"><span class="paper-q-num">' + (i + 1) + '.</span>' +
          '<div class="paper-q-body">' + body + '</div>' +
          '<span class="paper-marks">(' + marksOf(q) + ')</span></div></div>';
      }).join('');
    }

    const footBits = [
      profile.teacherName ? 'أ/ ' + esc(profile.teacherName) : '',
      profile.school ? esc(profile.school) : '',
      profile.phone ? esc(profile.phone) : ''
    ].filter(Boolean).join(' &nbsp;•&nbsp; ');

    return wm +
      '<div class="paper-head">' +
        (profile.logo ? '<img class="paper-logo" src="' + profile.logo + '" alt="">' : '') +
        '<div class="paper-id">' +
          (profile.school ? '<p class="paper-school">' + esc(profile.school) + '</p>' : '') +
          '<p class="paper-title">' + esc(title) + '</p>' +
          (subBits ? '<p class="paper-sub">' + subBits + '</p>' : '') +
        '</div>' +
        '<div class="paper-model">نموذج (' + model + ')</div>' +
      '</div>' +
      '<div class="paper-meta"><span>الاسم: ................................................</span><span>رقم الجلوس: ....................</span></div>' +
      '<div class="paper-meta">' +
        '<span>الدرجة الكلية: ' + total + '</span>' +
        (exam.duration ? '<span>الزمن: ' + esc(exam.duration) + '</span>' : '') +
        (exam.date ? '<span>التاريخ: ' + esc(exam.date) + '</span>' : '') +
        (isKey ? '<span><b>نموذج الإجابة</b></span>' : '') +
      '</div>' +
      (exam.instructions ? '<div class="paper-instructions">' + esc(exam.instructions) + '</div>' : '') +
      qs +
      '<div class="paper-foot"><span>' + (footBits || '') + '</span><span>ورقة</span></div>';
  }

  function renderPaper() {
    const paper = $('#paper');
    if (!paper) return;
    paper.innerHTML = paperHTML(S.exam, S.profile, S.exam.model || 'أ', S.exam.copy || 'student');
    renderMath(paper);
    fitPaper();
  }

  function renderPrintRoot(models) {
    const root = $('#print-root');
    if (!root) return;
    const copy = S.exam.copy || 'student';
    root.innerHTML = models.map((m) => '<div class="paper">' + paperHTML(S.exam, S.profile, m, copy) + '</div>').join('');
    renderMath(root);
  }

  function fitPaper() {
    const wrap = $('#paperWrap');
    const paper = $('#paper');
    if (!wrap || !paper) return;
    if (window.matchMedia('(max-width: 760px)').matches && document.body.dataset.mview !== 'preview') {
      paper.style.zoom = ''; return;
    }
    const avail = (wrap.clientWidth || (window.innerWidth - 40)) - 24;
    const pw = 794;
    const s = Math.min(1, Math.max(0.26, avail / pw));
    paper.style.zoom = s;
  }

  /* ---------- editor ---------- */
  function renderMeta() {
    $$('[data-meta]').forEach((el) => {
      const k = el.dataset.meta;
      el.value = S.exam[k] == null ? '' : S.exam[k];
    });
  }

  function questionCard(q, i) {
    const tools = '<div class="q-tools">' +
      '<button data-qact="up" title="تحريك لأعلى">▲</button>' +
      '<button data-qact="down" title="تحريك لأسفل">▼</button>' +
      '<button data-qact="dup">نسخ</button>' +
      '<button data-qact="save">لل بنك</button>' +
      (q._ai ? '<button data-qact="aireplace" title="بدّل السؤال ده بسؤال تاني من نفس المحتوى">↺ بدّل</button>' : '') +
      '<button data-qact="del" class="del">حذف</button>' +
      '</div>';

    let body = '<textarea class="q-text" data-qf="text" rows="2" placeholder="نص السؤال… استخدم $x^2$ للمعادلات">' + esc(q.text || '') + '</textarea>';

    if (q.type === 'mcq') {
      body += '<div class="opt-list">' + (q.options || []).map((o, k) => (
        '<div class="opt' + (k === (q.correct || 0) ? ' is-correct' : '') + '">' +
          '<input type="radio" name="corr-' + q.id + '" data-qact="correct" data-idx="' + k + '"' + (k === (q.correct || 0) ? ' checked' : '') + ' title="الإجابة الصحيحة">' +
          '<span class="opt-letter">' + LETTERS[k] + '</span>' +
          '<input type="text" data-qf="opt" data-idx="' + k + '" value="' + esc(o.text || '') + '" placeholder="الاختيار ' + LETTERS[k] + '">' +
          '<button class="rm" data-qact="rmopt" data-idx="' + k + '" title="حذف">✕</button>' +
        '</div>'
      )).join('') + '</div>' +
        '<div class="q-foot"><button class="btn ghost sm" data-qact="addopt">+ اختيار</button>' +
        '<span class="hint">اضغط على الدايرة اللي جانب الاختيار الصح.</span></div>';
    } else if (q.type === 'tf') {
      body += '<div class="tf-row">' +
        '<label class="tf-opt"><input type="radio" name="tf-' + q.id + '" data-qf="answer" value="true"' + (q.answer === 'true' ? ' checked' : '') + '> صح</label>' +
        '<label class="tf-opt"><input type="radio" name="tf-' + q.id + '" data-qf="answer" value="false"' + (q.answer === 'false' ? ' checked' : '') + '> غلط</label>' +
        '</div>';
    } else if (q.type === 'fill') {
      body += '<div class="q-foot" style="margin-top:9px"><label style="flex:1">الإجابة <input type="text" data-qf="answer" value="' + esc(q.answer || '') + '" placeholder="الإجابة النموذجية" style="flex:1;border:1px solid var(--line);border-radius:8px;padding:7px 10px"></label></div>';
    } else if (q.type === 'essay') {
      body += '<div class="q-foot" style="margin-top:9px"><label style="flex:1">الإجابة النموذجية <input type="text" data-qf="answer" value="' + esc(q.answer || '') + '" placeholder="اختياري" style="flex:1;border:1px solid var(--line);border-radius:8px;padding:7px 10px"></label></div>';
    }

    body += '<div class="q-foot">' +
      '<label>الدرجة <input type="number" min="0" step="0.5" data-qf="marks" value="' + marksOf(q) + '"></label>' +
      '<label class="btn ghost sm filebtn">صورة<input type="file" accept="image/*" data-qf="image" hidden></label>' +
      (q.image ? '<img src="' + q.image + '" alt="" style="max-height:44px;border-radius:6px;border:1px solid var(--line)"><button class="btn ghost sm" data-qact="imgclear">حذف الصورة</button>' : '') +
      '</div>';

    return '<article class="q-card" data-q="' + q.id + '">' +
      '<div class="q-head"><span class="q-num">' + (i + 1) + '</span>' +
      '<span class="q-type">' + TYPES[q.type] + '</span>' + tools + '</div>' + body + '</article>';
  }

  function renderQuestions() {
    const list = $('#qList');
    if (!list) return;
    list.innerHTML = S.exam.questions.map(questionCard).join('');
    $('#qCount').textContent = S.exam.questions.length;
    $('#emptyState').style.display = S.exam.questions.length ? 'none' : 'block';
  }

  function renderAll() {
    renderMeta();
    renderQuestions();
    renderPaper();
    $$('[data-model]').forEach((b) => b.classList.toggle('on', b.dataset.model === (S.exam.model || 'أ')));
    $$('[data-copy]').forEach((b) => b.classList.toggle('on', b.dataset.copy === (S.exam.copy || 'student')));
  }

  /* ---------- question ops ---------- */
  function newQuestion(type) {
    const q = { id: uid(), type: type, text: '', marks: type === 'essay' ? 3 : 1, image: null };
    if (type === 'mcq') {
      q.options = [{ id: uid(), text: '' }, { id: uid(), text: '' }, { id: uid(), text: '' }, { id: uid(), text: '' }];
      q.correct = 0;
    } else if (type === 'tf') q.answer = 'true';
    else q.answer = '';
    return q;
  }

  function findQ(id) { return S.exam.questions.find((q) => q.id === id); }

  /* ---------- image handling ---------- */
  function fileToDataURL(file, max, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let w = img.width, h = img.height;
          const k = Math.min(1, max / Math.max(w, h));
          const c = document.createElement('canvas');
          c.width = Math.round(w * k); c.height = Math.round(h * k);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', quality || 0.82));
        };
        img.onerror = () => reject(new Error('bad image'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('read error'));
      reader.readAsDataURL(file);
    });
  }

  /* ---------- bank ---------- */
  function openBank() {
    renderBank();
    const d = $('#dlgBank');
    if (d && !d.open) d.showModal();
  }
  function renderBank() {
    const wrap = $('#bankList');
    if (!wrap) return;
    const term = ($('#bankSearch').value || '').trim();
    const type = $('#bankType').value;
    const items = S.bank.filter((b) => (!type || b.type === type) && (!term || (b.text || '').includes(term)));
    if (!items.length) {
      wrap.innerHTML = '<div class="bank-empty">' + (S.bank.length ? 'مفيش نتايج للبحث ده.' : 'بنك الأسئلة فاضي. اضغط "لل بنك" على أي سؤال تحبه.') + '</div>';
      return;
    }
    wrap.innerHTML = items.map((b) => (
      '<div class="bank-item">' +
        '<div class="bank-item-top"><span class="t">' + TYPES[b.type] + '</span>' +
        '<span class="hint" style="margin:0">' + marksOf(b) + ' درجة</span></div>' +
        '<p class="txt">' + esc(b.text || '(بدون نص)') + '</p>' +
        '<div class="row"><button class="btn soft sm" data-bankadd="' + b.id + '">إضافة للامتحان</button>' +
        '<button class="btn ghost sm" data-bankdel="' + b.id + '">حذف</button></div>' +
      '</div>'
    )).join('');
  }

  /* ---------- profile ---------- */
  function fillProfile() {
    $$('[data-prof]').forEach((el) => {
      const k = el.dataset.prof;
      if (el.type === 'checkbox') el.checked = S.profile[k] !== false;
      else el.value = S.profile[k] || '';
    });
    const prev = $('#logoPrev');
    if (prev) prev.innerHTML = S.profile.logo ? '<img src="' + S.profile.logo + '" alt="">' : 'لوجو';
  }

  /* ---------- print ---------- */
  let inPrint = false;
  async function doPrint(all) {
    const models = all ? ['أ', 'ب', 'ج'] : [S.exam.model || 'أ'];
    inPrint = true;
    renderPrintRoot(models);
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { /* ignore */ }
    await new Promise((r) => setTimeout(r, 150));
    window.print();
    setTimeout(() => { inPrint = false; }, 600);
  }

  /* ---------- math insert ---------- */
  let lastField = null;
  function insertMath(snippet) {
    const el = lastField && document.contains(lastField) ? lastField : $('.q-text');
    if (!el) { toast('اختار مربع نص السؤال الأول'); return; }
    const start = el.selectionStart == null ? el.value.length : el.selectionStart;
    const end = el.selectionEnd == null ? el.value.length : el.selectionEnd;
    el.value = el.value.slice(0, start) + snippet + el.value.slice(end);
    el.focus();
    el.selectionStart = el.selectionEnd = start + snippet.length;
    const card = el.closest('.q-card');
    if (card) { const q = findQ(card.dataset.q); if (q) q.text = el.value; }
    save(); renderPaper();
  }


  /* ---------- AI generation ---------- */
  var aiImages = [];
  var lastCtx = null;
  var lastSummary = '';

  function normalizeAI(q) {
    var t = (q && (q.type || 'mcq')) || 'mcq';
    if (['mcq', 'tf', 'fill', 'essay'].indexOf(t) < 0) t = 'mcq';
    var out = { id: uid(), type: t, text: (q.text || q.question || '').toString(), marks: Number(q.marks) || 1, image: null };
    if (t === 'mcq') {
      var opts = (q.options || []).map(function (o) {
        return { id: uid(), text: (typeof o === 'string' ? o : (o && o.text) || '').toString() };
      });
      while (opts.length < 2) opts.push({ id: uid(), text: '' });
      var c = 0;
      if (typeof q.correct === 'number') c = q.correct;
      else if (typeof q.correct === 'string') {
        var l = LETTERS.indexOf(q.correct.trim());
        if (l >= 0) c = l;
      }
      if (typeof q.answer === 'string' && q.answer) {
        var idx = opts.findIndex(function (o) { return o.text.trim() === q.answer.trim(); });
        if (idx >= 0) c = idx;
      }
      out.options = opts;
      out.correct = Math.max(0, Math.min(c, opts.length - 1));
    } else if (t === 'tf') {
      var a = q.answer;
      out.answer = (a === true || /^(true|صح|صحيح)$/i.test(String(a || ''))) ? 'true' : 'false';
    } else {
      out.answer = (q.answer || '').toString();
    }
    return out;
  }

  function aiStatus(msg, kind) {
    var el = $('#aiStatus');
    if (!el) return;
    el.className = 'ai-status' + (kind ? ' ' + kind : '');
    el.innerHTML = msg;
  }

  function renderAiThumbs() {
    var box = $('#aiThumbs');
    if (!box) return;
    box.hidden = !aiImages.length;
    box.innerHTML = aiImages.map(function (d, i) {
      return '<span class="ai-thumb"><img src="' + d + '" alt="صفحة ' + (i + 1) + '"><button type="button" data-airm="' + i + '" title="حذف الصورة">✕</button></span>';
    }).join('');
  }

  async function addAiFiles(input) {
    var files = Array.from((input && input.files) || []);
    if (!files.length) return;
    for (var i = 0; i < files.length; i++) {
      if (aiImages.length >= 6) { toast('أقصى عدد ٦ صور — امسح صورة لو عايز تضيف تاني'); break; }
      try {
        aiImages.push(await fileToDataURLCapped(files[i]));
      } catch (e) { toast('في صورة مش مدعومة — جرب JPG أو PNG'); }
    }
    input.value = '';
    renderAiThumbs();
  }

  async function fileToDataURLCapped(file) {
    var d = await fileToDataURL(file, 1280, 0.8);
    var q = 0.8;
    while (d.length > 900000 && q > 0.3) { q -= 0.1; d = await fileToDataURL(file, 1280, q); }
    return d;
  }

  function summaryToBlocks(text) {
    var blocks = [];
    String(text || '').split(/\r?\n/).forEach(function (ln) {
      var s = ln.trim();
      if (!s) return;
      var h = s.match(/^#{1,3}\s+(.*)/) || s.match(/^\*\*(.+)\*\*$/);
      if (h) { blocks.push({ id: uid(), type: 'h2', text: h[1].trim() }); return; }
      s = s.replace(/^[-*]\s+/, '• ');
      if (/^(ملاحظة|ملحوظة|تنبيه)/.test(s)) { blocks.push({ id: uid(), type: 'note', text: s }); return; }
      if (/^(قانون|القانون|القاعدة)/.test(s)) { blocks.push({ id: uid(), type: 'law', text: s }); return; }
      blocks.push({ id: uid(), type: 'p', text: s });
    });
    if (!blocks.length) blocks.push({ id: uid(), type: 'p', text: String(text || '') });
    return blocks;
  }

  function bindAI() {
    var imgInput = $('#aiImage');
    var camInput = $('#aiCamera');
    if (imgInput) imgInput.addEventListener('change', function () { addAiFiles(imgInput); });
    if (camInput) camInput.addEventListener('change', function () { addAiFiles(camInput); });
    var thumbs = $('#aiThumbs');
    if (thumbs) thumbs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-airm]');
      if (!b) return;
      aiImages.splice(+b.dataset.airm, 1);
      renderAiThumbs();
    });
    var toNotes = $('#aiToNotes');
    if (toNotes) toNotes.addEventListener('click', function () {
      if (!lastSummary) return;
      var ex = null;
      try { ex = JSON.parse(localStorage.getItem('warqa.notes.v1') || 'null'); } catch (e) { }
      var hasContent = ex && Array.isArray(ex.blocks) && ex.blocks.some(function (b) { return (b.text || '').trim(); });
      if (hasContent && !confirm('فيه مذكرة محفوظة عندك — الملخص هياخد مكانها. كمل؟')) return;
      var doc = {
        title: S.exam.title || 'ملخص الدرس',
        subject: S.exam.subject || S.profile.subject || '',
        grade: S.exam.grade || '', term: S.exam.term || '', cover: 'teal',
        blocks: summaryToBlocks(lastSummary)
      };
      try {
        localStorage.setItem('warqa.notes.v1', JSON.stringify(doc));
        location.href = 'notes.html';
      } catch (e) { toast('مساحة التخزين اتملت'); }
    });
    var go = $('#aiGo');
    if (!go) return;
    go.addEventListener('click', async function () {
      var text = ($('#aiText') || {}).value || '';
      text = text.trim();
      if (!text && !aiImages.length) { aiStatus('اكتب نص الدرس أو صوّر صفحة من الكتاب الأول.', 'err'); return; }
      if (!window.WarqaAPI || !window.WarqaAPI.ready) {
        aiStatus('خدمة توليد الأسئلة لسه بتتنزل. باقي الموقع شغال عادي — جرّب التوليد تاني بعد شوية.', 'err');
        return;
      }
      if (!window.WarqaAPI.token()) {
        aiStatus('سجّل دخول من <a href="account.html">حسابي</a> الأول عشان تستخدم التوليد بالذكاء.', 'err');
        return;
      }
      go.disabled = true;
      aiStatus('<span class="spin"></span>بنجهز الأسئلة من المحتوى… (ممكن تاخد من 10 لـ 30 ثانية)');
      try {
        var level = ($('#aiLevel') || {}).value || 'medium';
        var res = await window.WarqaAPI.ai({
          text: text,
          image: aiImages[0] || null,
          images: aiImages.slice(),
          count: Number(($('#aiCount') || {}).value) || 5,
          type: ($('#aiType') || {}).value || 'mcq',
          level: level
        });
        var items = res.questions || res.items || res.result || [];
        if (!items.length) throw new Error('empty');
        lastCtx = { text: text, images: aiImages.slice(), level: level };
        items.map(normalizeAI).forEach(function (q) { q._ai = true; S.exam.questions.push(q); });
        save(true); renderQuestions(); renderPaper();
        lastSummary = (res.summary && String(res.summary).trim()) || '';
        var sumBox = $('#aiSummary');
        if (sumBox) {
          sumBox.hidden = !lastSummary;
          if (lastSummary) $('#aiSummaryText').textContent = lastSummary;
        }
        aiStatus('تمت إضافة ' + items.length + ' أسئلة للامتحان بإجاباتهم ✓' + (lastSummary ? ' — والملخص جاهز تحت.' : ''), 'ok');
        toast('اتضافت ' + items.length + ' أسئلة بالذكاء');
        aiImages = [];
        renderAiThumbs();
        if ($('#aiText')) $('#aiText').value = '';
      } catch (e) {
        var m = (e && e.message) || '';
        if (m === 'offline') aiStatus('خدمة توليد الأسئلة لسه بتتنزل — جرّب تاني بعد شوية.', 'err');
        else if (e && e.status === 401) aiStatus('سجّل دخول من <a href="account.html">حسابي</a> الأول.', 'err');
        else if (e && e.status === 402) aiStatus('رصيد التوليد خلص في باقتك. اشترك من صفحة <a href="account.html">الباقات</a>.', 'err');
        else if (e && e.status === 429) aiStatus('رصيد الذكاء بتاع النهاردة خلص — جرب بكرة أو رقّي باقتك من <a href="account.html">حسابي</a>.', 'err');
        else aiStatus('حصلت مشكلة في التوليد: ' + esc(m || 'حاول تاني'), 'err');
      }
      go.disabled = false;
    });
  }

  async function aiReplace(q, idx) {
    if (!lastCtx) { toast('ولّد أسئلة من الدرس الأول وبعدين بدّل اللي يعجبك'); return; }
    if (!window.WarqaAPI || !window.WarqaAPI.ready) { aiStatus('خدمة التوليد لسه بتتنزل — جرب تاني بعد شوية.', 'err'); return; }
    if (!window.WarqaAPI.token()) { aiStatus('سجل دخول من <a href="account.html">حسابي</a> الأول.', 'err'); return; }
    aiStatus('<span class="spin"></span>بنجهز سؤال بديل…');
    try {
      var res = await window.WarqaAPI.ai({
        text: lastCtx.text,
        image: lastCtx.images[0] || null,
        images: lastCtx.images.slice(),
        count: 1,
        type: q.type,
        level: lastCtx.level,
        subject: S.exam.subject || S.profile.subject || '',
        avoid: q.text || ''
      });
      var items = res.questions || res.items || res.result || [];
      if (!items.length) throw new Error('empty');
      var nq = normalizeAI(items[0]);
      nq._ai = true;
      nq.marks = q.marks;
      S.exam.questions.splice(idx, 1, nq);
      save(true); renderQuestions(); renderPaper();
      aiStatus('اتبدل السؤال ✓', 'ok');
    } catch (e) {
      aiStatus('مقدرناش نجهز بديل دلوقتي — جرب تاني.', 'err');
    }
  }

  async function refreshAccountChip() {
    var label = $('#accountLabel');
    if (!label) return;
    if (!window.WarqaAPI || !window.WarqaAPI.ready || !window.WarqaAPI.token()) return;
    try {
      var me = await window.WarqaAPI.me();
      var u = me.user || me;
      if (u && (u.name || u.email)) label.textContent = (u.name || u.email).split(' ')[0];
    } catch (e) { /* keep default */ }
  }

  /* ---------- events ---------- */
  function bind() {
    // meta inputs
    document.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.meta) {
        S.exam[t.dataset.meta] = t.value;
        save(); renderPaper();
        return;
      }
      if (t.dataset && t.dataset.prof) {
        S.profile[t.dataset.prof] = t.type === 'checkbox' ? t.checked : t.value;
        save(); renderPaper();
        return;
      }
      if (t.dataset && t.dataset.qf) {
        const card = t.closest('.q-card');
        if (!card) return;
        const q = findQ(card.dataset.q);
        if (!q) return;
        const f = t.dataset.qf;
        if (f === 'text') q.text = t.value;
        else if (f === 'marks') q.marks = t.value;
        else if (f === 'answer') q.answer = t.value;
        else if (f === 'opt') { q.options[+t.dataset.idx].text = t.value; }
        save(); renderPaper();
      }
    });

    document.addEventListener('change', async (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.qf === 'image' && t.files && t.files[0]) {
        const card = t.closest('.q-card');
        const q = card && findQ(card.dataset.q);
        if (!q) return;
        try {
          q.image = await fileToDataURL(t.files[0], 1000, 0.8);
          save(true); renderQuestions(); renderPaper();
          toast('تمت إضافة الصورة');
        } catch (err) { toast('الصورة مش مدعومة — جرب JPG أو PNG'); }
      }
      if (t.id === 'logoInput' && t.files && t.files[0]) {
        try {
          S.profile.logo = await fileToDataURL(t.files[0], 320, 0.9);
          save(true); fillProfile(); renderPaper();
          toast('تم رفع اللوجو');
        } catch (err) { toast('اللوجو مش مدعوم — جرب PNG'); }
      }
      if (t.dataset && t.dataset.qf === 'answer') {
        const card = t.closest('.q-card');
        const q = card && findQ(card.dataset.q);
        if (q) { q.answer = t.value; save(); renderPaper(); }
      }
    });

    document.addEventListener('click', async (e) => {
      const el = e.target.closest('button, [data-act], [data-mview], [data-add], [data-math], [data-model], [data-copy]');
      if (!el) return;

      // mobile view switch
      if (el.dataset.mview) {
        document.body.dataset.mview = el.dataset.mview;
        $$('[data-mview]').forEach((b) => b.classList.toggle('on', b.dataset.mview === el.dataset.mview));
        $$('.seg').forEach((b) => b.classList.toggle('on', b.dataset.mview === el.dataset.mview));
        $$('.bb').forEach((b) => b.classList.toggle('on', b.dataset.mview === el.dataset.mview));
        requestAnimationFrame(fitPaper);
        setTimeout(fitPaper, 90);
        return;
      }

      if (el.dataset.add) {
        const q = newQuestion(el.dataset.add);
        S.exam.questions.push(q);
        save(); renderQuestions(); renderPaper();
        const card = $('.q-card[data-q="' + q.id + '"]');
        if (card) { const ta = $('.q-text', card); if (ta) ta.focus(); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        return;
      }

      if (el.dataset.math) { insertMath(el.dataset.math); return; }

      if (el.dataset.model) {
        S.exam.model = el.dataset.model; save(); renderPaper();
        $$('[data-model]').forEach((b) => b.classList.toggle('on', b.dataset.model === S.exam.model));
        return;
      }
      if (el.dataset.copy) {
        S.exam.copy = el.dataset.copy; save(); renderPaper();
        $$('[data-copy]').forEach((b) => b.classList.toggle('on', b.dataset.copy === S.exam.copy));
        return;
      }

      // question actions
      if (el.dataset.qact) {
        const card = el.closest('.q-card');
        const q = card && findQ(card.dataset.q);
        if (!q) return;
        const act = el.dataset.qact;
        const idx = S.exam.questions.indexOf(q);
        if (act === 'up' && idx > 0) {
          S.exam.questions.splice(idx, 1); S.exam.questions.splice(idx - 1, 0, q);
        } else if (act === 'down' && idx < S.exam.questions.length - 1) {
          S.exam.questions.splice(idx, 1); S.exam.questions.splice(idx + 1, 0, q);
        } else if (act === 'dup') {
          const copy = JSON.parse(JSON.stringify(q));
          copy.id = uid();
          if (copy.options) copy.options.forEach((o) => { o.id = uid(); });
          S.exam.questions.splice(idx + 1, 0, copy);
        } else if (act === 'del') {
          S.exam.questions.splice(idx, 1);
        } else if (act === 'save') {
          S.bank.unshift(JSON.parse(JSON.stringify(q)));
          toast('اتحفظ في بنك الأسئلة');
        } else if (act === 'addopt') {
          q.options.push({ id: uid(), text: '' });
        } else if (act === 'rmopt') {
          if (q.options.length <= 2) { toast('لازم اختيارين على الأقل'); return; }
          const k = +el.dataset.idx;
          q.options.splice(k, 1);
          if (q.correct >= q.options.length) q.correct = q.options.length - 1;
          if (q.correct > k) q.correct--;
        } else if (act === 'correct') {
          q.correct = +el.dataset.idx;
        } else if (act === 'imgclear') {
          q.image = null;
        } else if (act === 'aireplace') {
          aiReplace(q, idx);
          return;
        }
        save(); renderQuestions(); renderPaper();
        return;
      }

      // bank items
      if (el.dataset.bankadd) {
        const b = S.bank.find((x) => x.id === el.dataset.bankadd);
        if (b) {
          const copy = JSON.parse(JSON.stringify(b));
          copy.id = uid();
          if (copy.options) copy.options.forEach((o) => { o.id = uid(); });
          S.exam.questions.push(copy);
          save(); renderQuestions(); renderPaper();
          toast('اتضاف للامتحان');
        }
        return;
      }
      if (el.dataset.bankdel) {
        S.bank = S.bank.filter((x) => x.id !== el.dataset.bankdel);
        save(true); renderBank();
        return;
      }

      const act = el.dataset.act;
      if (!act) return;
      if (act === 'home') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      if (act === 'print') { doPrint(false); return; }
      if (act === 'print-all') { doPrint(true); return; }
      if (act === 'open-bank') { openBank(); return; }
      if (act === 'close-bank') { $('#dlgBank').close(); return; }
      if (act === 'open-profile') { fillProfile(); $('#dlgProfile').showModal(); return; }
      if (act === 'reset') {
        if (!confirm('تحب تبدأ امتحان جديد؟ الأسئلة الحالية هتتمسح (هويتك بتفضل).')) return;
        if (apiOn()) {
          try { await window.WarqaAPI.usage(false); }
          catch (err) {
            if (err && err.status === 402) { toast('وصلت للحد الشهري في باقتك — رقّي من حسابي'); return; }
          }
        }
        const p = S.profile;
        S = defaults(); S.profile = p;
        save(true); renderAll(); toast('امتحان جديد');
        return;
      }
      if (act === 'logo-clear') { S.profile.logo = null; save(true); fillProfile(); renderPaper(); return; }
    });

    // remember last focused text field (for math insert)
    document.addEventListener('focusin', (e) => {
      if (e.target.matches && e.target.matches('.q-text')) lastField = e.target;
    });

    // correct-answer radio
    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.qact === 'correct') {
        const card = t.closest('.q-card');
        const q = card && findQ(card.dataset.q);
        if (q) { q.correct = +t.dataset.idx; save(); renderQuestions(); renderPaper(); }
      }
      if (t.dataset && t.dataset.qf === 'answer' && t.type === 'radio') {
        const card = t.closest('.q-card');
        const q = card && findQ(card.dataset.q);
        if (q) { q.answer = t.value; save(); renderQuestions(); renderPaper(); }
      }
    });

    // bank filters
    const bs = $('#bankSearch'), bt = $('#bankType');
    if (bs) bs.addEventListener('input', renderBank);
    if (bt) bt.addEventListener('change', renderBank);

    window.addEventListener('resize', fitPaper);
    window.addEventListener('beforeprint', () => { if (!inPrint) renderPrintRoot([S.exam.model || 'أ']); });
    window.addEventListener('beforeunload', () => save(true));
  }

  /* ---------- boot ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    bind();
    bindAI();
    renderAll();
    refreshAccountChip();
    fillProfile();
    pullCloud();
    document.body.dataset.mview = 'editor';
    setTimeout(fitPaper, 60);
    if (!S.profile.teacherName) {
      setTimeout(() => toast('اكتب اسمك من "هويتي" عشان يظهر على الورقة'), 900);
    }
  });
})();
