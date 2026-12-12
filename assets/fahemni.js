/* فاهمني — واجهة الفهم بالعامية. بتستخدم SekkaNL (البارسر المحلي) + داتا app.js. */
(function () {
  'use strict';
  var NL = window.SekkaNL;
  // رابط الـCloudflare Worker بتاع Gemini (منشور على حساب محمد). سيبه فاضي لو الـWorker اتوقف.
  // لما يتحط، الصفحة بتستخدمه بس لما الفهم المحلي يفشل (مش في كل بحث).
  var AI_URL = 'https://sekka-fahemni.sekka-jobs.workers.dev';

  var LV_AR = { entry: 'مبتدئ', mid: 'متوسط', senior: 'خبير', lead: 'خبير' };
  var KIND_AR = { full: 'دوام كامل', part: 'دوام جزئي', contract: 'عقد / مؤقت', intern: 'تدريب', other: 'غير محدد' };
  var REMOTE_AR = { remote: 'عن بعد', hybrid: 'هجين', onsite: 'من المكتب' };
  var DAYS_AR = { '1': 'آخر ٢٤ ساعة', '7': 'آخر أسبوع', '30': 'آخر شهر' };
  var TRACK_AR = { software: 'هندسة البرمجيات', data: 'البيانات والذكاء الاصطناعي', design: 'التصميم', marketing: 'التسويق', sales: 'المبيعات', finance: 'المالية والمحاسبة', hr: 'الموارد البشرية', operations: 'التشغيل واللوجستيات', engineering: 'الهندسة', support: 'دعم العملاء', product: 'المنتج والتنفيذ', risk: 'الامتثال والمخاطر', other: 'وظائف أخرى' };
  var EXAMPLES = [
    'عايز شغل كول سنتر في القاهرة بفلوس كويس وبدون خبرة',
    'فيه حاجة ريموت من البيت للبرمجة؟',
    'بدور على شغل محاسب في دبي',
    'محتاج شغل جرافيك ديزاين بارت تايم',
    'شغل في السعودية بفيزا وسكن'
  ];
  var PAGE_SIZE = 20;

  var ST = null, TEXT = '', PAGE = 1, EDIT = null, RES = null, AI_NOTE = '';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (n) { return new Intl.NumberFormat('en-US').format(n || 0); };
  function jobs() { return (window.SEKKA && window.SEKKA.S && window.SEKKA.S.jobs) || []; }
  function card(j) { return window.SEKKA ? window.SEKKA.jobCard(j) : ''; }

  function emptyState() { return { city: '', country: [], track: '', level: '', kind: '', remote: '', travel: '', days: '', pay: null, terms: [], arTerms: [] }; }

  /* ---------- شرايح الفهم ---------- */
  function chips() {
    var out = [];
    if (ST.city) { var g = NL.cityGroup(ST.city); out.push({ k: 'city', label: g ? g.label : ST.city }); }
    var cityG = ST.city ? NL.cityGroup(ST.city) : null;
    var countryRedundant = cityG && cityG.country && ST.country && ST.country.length === 1 && ST.country[0] === cityG.country;
    if (ST.country && ST.country.length && !countryRedundant) out.push({ k: 'country', label: ST.country.map(function (c) { return NL.COUNTRY_LABEL[c] || c; }).join(' أو ') });
    if (ST.track) out.push({ k: 'track', label: TRACK_AR[ST.track] || ST.track });
    if (ST.level) out.push({ k: 'level', label: LV_AR[ST.level] || ST.level });
    if (ST.kind) out.push({ k: 'kind', label: KIND_AR[ST.kind] || ST.kind });
    if (ST.remote) out.push({ k: 'remote', label: REMOTE_AR[ST.remote] || ST.remote });
    if (ST.travel) out.push({ k: 'travel', label: 'فيه فرصة سفر' });
    if (ST.days) out.push({ k: 'days', label: DAYS_AR[ST.days] || ST.days });
    if (ST.pay) out.push({ k: 'pay', label: ST.pay.min ? 'مرتب من ' + fmt(ST.pay.min) + ' ' + curLabel(ST.pay.cur) : 'مرتب معلن' });
    if (ST.terms && ST.terms.length) out.push({ k: 'terms', label: 'كلمات: ' + ST.terms.slice(0, 2).join(' / ') });
    return out;
  }
  function curLabel(c) { return (NL.CUR_LABEL && NL.CUR_LABEL[c || 'EGP']) || 'جنيه'; }
  function dropped(k) { return !!(RES && ((RES.dropped && RES.dropped.indexOf(k) !== -1) || (RES.useless && RES.useless.indexOf(k) !== -1))); }
  function summary() {
    var bits = [];
    var what = ST.track ? 'شغل ' + (TRACK_AR[ST.track] || '') : 'شغل';
    if (ST.terms && ST.terms.length && !ST.track) what = 'شغل بكلمة «' + ST.terms[0] + '»';
    if (what.trim() !== 'شغل') bits.push(what.trim());
    if (ST.city && !dropped('city')) { var g = NL.cityGroup(ST.city); bits.push('في ' + (g ? g.label : ST.city)); }
    else if (ST.country && ST.country.length) bits.push('في ' + ST.country.map(function (c) { return NL.COUNTRY_LABEL[c] || c; }).join(' أو '));
    if (ST.remote && !dropped('remote')) bits.push(REMOTE_AR[ST.remote]);
    if (ST.level && !dropped('level')) bits.push(LV_AR[ST.level]);
    if (ST.kind && !dropped('kind')) bits.push(KIND_AR[ST.kind]);
    if (ST.travel && !dropped('travel')) bits.push('بفرصة سفر');
    if (ST.days && !dropped('days')) bits.push(DAYS_AR[ST.days]);
    if (ST.pay) bits.push(ST.pay.min ? 'مرتب من ' + fmt(ST.pay.min) + ' ' + curLabel(ST.pay.cur) : 'مرتب معلن');
    return bits.filter(Boolean).join(' · ');
  }

  /* ---------- خيارات التعديل ---------- */
  function optionsFor(k) {
    var list = jobs(), counts = {}, i, j;
    var add = function (v, label) { if (!counts[v]) counts[v] = { v: v, label: label, n: 0 }; counts[v].n++; };
    if (k === 'city') {
      for (i = 0; i < list.length; i++) {
        for (j = 0; j < NL.CITIES.length; j++) {
          var g = NL.CITIES[j], c = String(list[i].city || '').toLowerCase(), hit = false;
          for (var m = 0; m < g.match.length; m++) if (c.indexOf(g.match[m]) !== -1) { hit = true; break; }
          if (hit) { add(g.key, g.label); break; }
        }
      }
    } else if (k === 'country') {
      for (i = 0; i < list.length; i++) { var cc = list[i].countryCode; if (cc && cc !== 'WW') add(cc, NL.COUNTRY_LABEL[cc] || cc); }
    } else if (k === 'track') {
      for (i = 0; i < list.length; i++) if (list[i].track) add(list[i].track, list[i].trackLabel || TRACK_AR[list[i].track] || list[i].track);
    } else if (k === 'level') {
      for (i = 0; i < list.length; i++) if (list[i].level) add(list[i].level, LV_AR[list[i].level] || list[i].level);
    } else if (k === 'kind') {
      for (i = 0; i < list.length; i++) if (list[i].kind) add(list[i].kind, KIND_AR[list[i].kind] || list[i].kind);
    } else if (k === 'remote') {
      for (i = 0; i < list.length; i++) if (list[i].remote) add(list[i].remote, REMOTE_AR[list[i].remote] || list[i].remote);
    } else if (k === 'days') {
      return [{ v: '1', label: DAYS_AR['1'] }, { v: '7', label: DAYS_AR['7'] }, { v: '30', label: DAYS_AR['30'] }];
    }
    var arr = Object.keys(counts).map(function (x) { return counts[x]; }).filter(function (o) { return o.n > 0; });
    arr.sort(function (a, b) { return b.n - a.n; });
    return arr.slice(0, k === 'city' ? 14 : 12);
  }
  function setChip(k, v) {
    if (k === 'track') ST.terms = [];
    if (k === 'country') { ST.country = v ? [v] : []; if (ST.city && v) { var g = NL.cityGroup(ST.city); if (g && g.country && g.country !== v) ST.city = ''; } }
    else if (k === 'days') ST.days = v || '';
    else if (k === 'terms') ST.terms = [];
    else if (k === 'pay') ST.pay = null;
    else ST[k] = v || '';
    if (k === 'city' && v) { var g2 = NL.cityGroup(v); if (g2 && g2.country && !ST.country.length) ST.country = [g2.country]; }
    EDIT = null; PAGE = 1; render();
  }

  /* ---------- رسم ---------- */
  function render() {
    var out = $('#fh-out');
    if (!ST) { out.hidden = true; return; }
    var hasSignal = (ST.track || ST.city || (ST.country && ST.country.length) || ST.level || ST.kind || ST.remote || ST.travel || ST.days || ST.pay || (ST.terms && ST.terms.length));
    var box = $('#fh-understood');

    if (!hasSignal) {
      out.hidden = false;
      RES = null;
      box.innerHTML = '<div class="fh-head"><span class="fh-k">مش فاهمك أوي</span></div>' +
        '<div class="fh-body">' + (AI_NOTE ? '<div class="fh-ai">' + esc(AI_NOTE) + '</div>' : '') +
        'قولّي حاجتين وخلاص: المجال (كول سنتر، برمجة، محاسبة…) والبلد أو المدينة (القاهرة، دبي…)، وكمان لو عايز عن بعد أو من غير خبرة. جرّب واحدة من الأمثلة اللي تحت.' +
        '</div><div class="fh-acts">' +
        '<button type="button" class="btn" id="fh-raw">دوّر بكلامي زي ما هو</button>' +
        (AI_URL ? '<button type="button" class="btn" id="fh-ai">جرّب الفهم الذكي</button>' : '') +
        '</div>';
      $('#fh-list').innerHTML = '';
      $('#fh-note').innerHTML = '';
      $('#fh-count').textContent = '—';
      $('#fh-resbar').hidden = true; $('#fh-pager').hidden = true; $('#fh-pager-top').hidden = true;
      var raw = $('#fh-raw'); if (raw) raw.onclick = function () { location.href = 'jobs.html?q=' + encodeURIComponent(TEXT); };
      var ai = $('#fh-ai'); if (ai) ai.onclick = function () { callAI(TEXT); };
      return;
    }

    RES = NL.search(jobs(), ST);
    out.hidden = false;

    var ch = chips();
    box.innerHTML = '<div class="fh-head"><span class="fh-k">فهمت إنك عايز</span><span class="fh-sum">' + esc(summary()) + '</span></div>' +
      '<div class="chips fh-chips">' + ch.map(function (c) {
        var off = dropped(c.k);
        return '<button type="button" class="u fh-chip' + (EDIT === c.k ? ' on' : '') + (off ? ' off' : '') + '" data-k="' + c.k + '" title="' + (off ? 'الفلاتر دي مش لاقية نتايج، فمتشالة مؤقتاً' : 'دوس تعدّل') + '">' + esc(c.label) + '<i>×</i></button>';
      }).join('') + '<button type="button" class="u clr" id="fh-clear">امسح الكل</button></div>' +
      '<div class="fh-tip small muted">دوس على أي شريحة تعدّلها أو تشيلها.</div>' +
      (EDIT ? editPanel(EDIT) : '');

    var clr = $('#fh-clear'); if (clr) clr.onclick = function () { ST = emptyState(); EDIT = null; PAGE = 1; render(); };

    // ملاحظات
    var notes = [];
    var dropLabel = { days: 'التاريخ', kind: 'نوع الدوام', level: 'المستوى', travel: 'فرصة السفر', city: 'المدينة', track: 'المجال', pay: 'المرتب المعلن', country: 'البلد', remote: 'مكان الشغل', terms: 'كلامك' };
    if (RES.mode === 'weak') {
      notes.push({ t: 'مفيش وظايف مطابقة لكلامك دلوقتي. دي أقرب حاجة حسب اللي فهمته — جرّب تشيل شريحة أو تغيّرها.', cls: 'warn' });
    } else if (RES.thin && RES.dropped.length) {
      notes.push({ t: 'كان فيه ' + fmt(RES.beforeCount) + ' وظيفة بس بالفلتر ده، فوسّعنا وشيلنا «' + (dropLabel[RES.dropped[0]] || RES.dropped[0]) + '» — تقدر ترجّعه.', cls: 'warn', restore: RES.dropped[0] });
    } else if (RES.dropped.length) {
      notes.push({ t: 'مفيش نتايج بكل الفلاتر — شلت «' + (dropLabel[RES.dropped[0]] || RES.dropped[0]) + '» مؤقتاً عشان تلاقي حاجة.', cls: 'warn', restore: RES.dropped[0] });
    }
    // ملاحظات المرتب: مبنعرضش تنبيهين متناقضين مع بعض.
    // لو الفلتر اتشال أصلاً، أو اتوسّع (رقم مفيش له نتايج) — سطر واحد بس.
    var payDropped = (RES.dropped || []).indexOf('pay') !== -1;
    var payActive = !!ST.pay && !payDropped;
    if (payActive && RES.payRelaxed && ST.pay.min) {
      notes.push({ t: 'مفيش وظيفة مرتبها المعلن ' + fmt(ST.pay.min) + ' ' + curLabel(ST.pay.cur) + ' — بنوريك الوظايف اللي مرتبها معلن (' + fmt(RES.total) + ') بعملاتها زي ما هي.', cls: 'warn', unset: 'pay', unsetLabel: 'شيل «المرتب»' });
    } else if (payActive) {
      notes.push({ t: 'المرتب معلن في ' + fmt(SAL_N()) + ' وظيفة بس من ' + fmt(jobs().length) + ' — بنوريك اللي مرتبه معلوم.', cls: '' });
      if (ST.pay.min) {
        notes.push({ t: 'بندوّر على مرتب ' + fmt(ST.pay.min) + ' ' + curLabel(ST.pay.cur) + ' أو أكتر جوه نفس العملة — مش بنحوّل بين العملات.', cls: '' });
        if (RES.total && RES.total < 5) {
          var altC = otherCurrency(ST.pay.cur, ST.pay.min);
          notes.push({
            t: 'مرتب معلن بال' + curLabel(ST.pay.cur) + ': ' + fmt(RES.total) + ' وظيفة بس.' + (altC ? ' عندنا ' + fmt(altC.n) + ' وظيفة كمان مرتبها معلن بال' + curLabel(altC.cur) + '.' : ''),
            cls: 'warn',
            swap: altC ? { cur: altC.cur, label: 'شوفهم بال' + curLabel(altC.cur) } : null
          });
        }
      }
    }
    if (RES.kindRelaxed) notes.push({ t: 'مفيش وظايف مسجّلة بنوع الدوام ده، فبنوريك الوظايف اللي مكتوب في وصفها نفس الكلمة.', cls: 'warn' });
    if (RES.useless && RES.useless.length) notes.push({ t: 'شلت «' + (dropLabel[RES.useless[0]] || RES.useless[0]) + '» لأن لوحده بيشيل أقل من ١٠٪ من الوظايف — يعني مش بيفلتر.', cls: 'warn', restore: RES.useless[0] });
    if (RES.total && RES.total < 4 && !RES.kindRelaxed) notes.push({ t: 'النتايج قليلة — جرّب تشيل شريحة (المدينة أو المستوى) عشان توسّع.', cls: '' });
    if (AI_NOTE) notes.push({ t: AI_NOTE, cls: 'ai' });
    $('#fh-note').innerHTML = notes.map(function (n) {
      return '<div class="fh-note ' + n.cls + '"><span>' + esc(n.t) + '</span>' +
        (n.restore && n.restore !== 'terms' ? '<button type="button" class="linkbtn" data-restore="' + n.restore + '">رجّع «' + (dropLabel[n.restore] || 'الفلتر') + '»</button>' : '') +
        (n.swap ? '<button type="button" class="linkbtn" data-swap="' + n.swap.cur + '">' + esc(n.swap.label) + '</button>' : '') +
        (n.unset ? '<button type="button" class="linkbtn" data-unset="' + n.unset + '">' + esc(n.unsetLabel || 'شيل') + '</button>' : '') + '</div>';
    }).join('');
    var rs = document.querySelector('[data-restore]');
    if (rs) rs.onclick = function () { restore(rs.dataset.restore); };
    var sw = document.querySelector('[data-swap]');
    if (sw) sw.onclick = function () { ST.pay = { min: ST.pay.min, cur: sw.dataset.swap }; PAGE = 1; render(); };
    var un = document.querySelector('[data-unset]');
    if (un) un.onclick = function () { if (un.dataset.unset === 'pay') ST.pay = null; PAGE = 1; render(); };

    // مدينة اتسمّت ومفيش فيها وظايف — بانل مخصوص بدل ما نعرض الفهرس كله
    if (RES.mode === 'city-empty') {
      $('#fh-resbar').hidden = true; $('#fh-pager').hidden = true; $('#fh-pager-top').hidden = true;
      $('#fh-list').innerHTML = cityEmptyPanel(RES.cityEmpty || { label: 'المدينة دي', suggest: [] });
      bindCityEmpty();
      return;
    }
    // نتايج
    if (!RES.total) {
      $('#fh-resbar').hidden = true; $('#fh-pager').hidden = true; $('#fh-pager-top').hidden = true;
      $('#fh-list').innerHTML = emptyPanel();
      bindEmpty();
      return;
    }
    var pages = Math.max(1, Math.ceil(RES.total / PAGE_SIZE));
    if (PAGE > pages) PAGE = pages;
    var from = (PAGE - 1) * PAGE_SIZE, to = Math.min(RES.total, from + PAGE_SIZE);
    $('#fh-resbar').hidden = false;
    $('#fh-count').textContent = fmt(RES.total) + ' وظيفة';
    var orderEl = document.querySelector('#fh-resbar .small');
    if (orderEl) {
      var fullOrder = RES.countryNamed
        ? 'الترتيب: البلد اللي اخترته الأول، وبعدين الشغل عن بعد، وبعدين الأنسب لكلامك، وبعدين الأحدث'
        : 'الترتيب: مصر الأول، وبعدين الشغل عن بعد، وبعدين الأنسب لكلامك، وبعدين الأحدث';
      // اللابل المختصر لازم يقول الترتيب كله، مش أول خطوة بس.
      var shortOrder = RES.countryNamed ? 'البلد الأول ← عن بعد ← الأنسب ← الأحدث' : 'مصر ← عن بعد ← الأنسب ← الأحدث';
      orderEl.textContent = shortOrder;
      orderEl.title = fullOrder;
      orderEl.setAttribute('role', 'button');
      orderEl.setAttribute('tabindex', '0');
      orderEl.onclick = function () { orderEl.textContent = orderEl.textContent === shortOrder ? fullOrder : shortOrder; };
    }
    $('#fh-list').innerHTML = RES.items.slice(from, to).map(card).join('');
    var pager = function (id) {
      var el = $(id);
      el.hidden = false;
      el.innerHTML = '<button class="btn" type="button" data-pg="prev"' + (PAGE <= 1 ? ' disabled' : '') + '>السابق</button>' +
        '<span class="small">' + fmt(from + 1) + '–' + fmt(to) + ' من ' + fmt(RES.total) + '</span>' +
        '<button class="btn" type="button" data-pg="next"' + (PAGE >= pages ? ' disabled' : '') + '>التالي</button>';
    };
    pager('#fh-pager-top'); pager('#fh-pager');
    Array.prototype.forEach.call(document.querySelectorAll('[data-pg]'), function (b) {
      b.onclick = function () {
        if (b.dataset.pg === 'prev' && PAGE > 1) PAGE--;
        else if (b.dataset.pg === 'next' && PAGE < pages) PAGE++;
        render(); window.scrollTo({ top: Math.max(0, $('#fh-out').offsetTop - 90), behavior: 'smooth' });
      };
    });
  }

  function otherCurrency(cur, min) {
    var by = {}, l = jobs(), best = null;
    for (var i = 0; i < l.length; i++) {
      var si = NL.salaryInfo(l[i]);
      if (!si || si.cur === cur || si.monthly < min) continue;
      by[si.cur] = (by[si.cur] || 0) + 1;
    }
    Object.keys(by).forEach(function (c) {
      if (c === '?') return;
      if (!best || by[c] > best.n) best = { cur: c, n: by[c] };
    });
    return best;
  }

  function SAL_N() {
    var n = 0, l = jobs();
    for (var i = 0; i < l.length; i++) if ((l[i].salaryNum || 0) > 0) n++;
    return n;
  }

  function editPanel(k) {
    if (k === 'travel' || k === 'pay' || k === 'terms') {
      return '<div class="fh-edit"><div class="small muted">الشريحة دي مش ليها بدايل — تقدر تشيلها بس.</div>' +
        '<button type="button" class="btn" data-rm="' + k + '">شيل «' + esc(k === 'travel' ? 'فرصة سفر' : k === 'pay' ? 'المرتب' : 'الكلمات') + '»</button></div>';
    }
    var opts = optionsFor(k);
    return '<div class="fh-edit"><div class="small muted" style="margin-bottom:10px">اختار بديل لـ«' +
      esc(k === 'city' ? 'المدينة' : k === 'country' ? 'البلد' : k === 'track' ? 'المجال' : k === 'level' ? 'المستوى' : k === 'kind' ? 'نوع الدوام' : 'مكان الشغل') + '»:</div>' +
      '<div class="fh-opts">' + opts.map(function (o) {
        return '<button type="button" class="fh-opt" data-k="' + k + '" data-v="' + esc(o.v) + '">' + esc(o.label) + '<span>' + fmt(o.n) + '</span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="linkbtn" data-rm="' + k + '" style="margin-top:10px">شيل الشريحة دي</button></div>';
  }

  // مدينة اتسمّت ومفيش فيها وظايف: مبنحطّش الفهرس كله على إنه نتايج المدينة.
  function cityEmptyPanel(ce) {
    return '<div class="fh-empty"><b>مفيش ولا وظيفة في ' + esc(ce.label) + ' دلوقتي.</b>' +
      '<div class="small muted" style="margin-top:8px">مبنعرضش وظايف من مدن تانية على إنها نتايج ' + esc(ce.label) + '. دي أقرب مدن فيها شغل فعلاً:</div>' +
      '<div class="fh-opts" style="margin-top:14px">' + (ce.suggest || []).map(function (sg) {
        return '<button type="button" class="fh-opt" data-city="' + esc(sg.key) + '">' + esc(sg.label) + '<span>' + fmt(sg.n) + '</span></button>';
      }).join('') + '</div>' +
      '<div style="margin-top:14px"><button type="button" class="btn" data-clear-city="1">شوف كل الوظايف</button></div></div>';
  }
  function bindCityEmpty() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-city]'), function (b) {
      b.onclick = function () { setChip('city', b.dataset.city); };
    });
    var c = document.querySelector('[data-clear-city]');
    if (c) c.onclick = function () { ST.city = ''; PAGE = 1; render(); };
  }
  function emptyPanel() {
    var l = jobs(), counts = {};
    for (var i = 0; i < l.length; i++) if (l[i].track) counts[l[i].track] = (counts[l[i].track] || 0) + 1;
    var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 4);
    return '<div class="fh-empty"><b>مفيش وظايف مطابقة للفلاتر دي دلوقتي.</b>' +
      '<div class="small muted" style="margin-top:8px">الفهرس بيتحدّث ٤ مرات في اليوم، فجرّب بكرة أو وسّع البحث:</div>' +
      '<div class="fh-opts" style="margin-top:14px">' + top.map(function (t) {
        return '<button type="button" class="fh-opt" data-track="' + t + '">' + esc(TRACK_AR[t] || t) + '<span>' + fmt(counts[t]) + '</span></button>';
      }).join('') + '</div>' +
      '<div style="margin-top:14px"><a class="btn" href="jobs.html">شوف كل الوظايف</a></div></div>';
  }
  function bindEmpty() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-track]'), function (b) {
      b.onclick = function () { ST = emptyState(); ST.track = b.dataset.track; PAGE = 1; render(); };
    });
  }
  function restore(k) {
    var p = NL.parse(TEXT);
    if (k === 'terms') { ST.terms = (p.terms || []).slice(); }
    else if (k === 'country') { ST.country = (p.slots.country || []).slice(); }
    else if (k === 'pay') { ST.pay = p.pay; }
    else if (p.slots[k]) ST[k] = p.slots[k];
    PAGE = 1; render();
  }

  /* ---------- التشغيل ---------- */
  function run(text) {
    TEXT = String(text || '').trim();
    AI_NOTE = '';
    if (!TEXT) { ST = null; $('#fh-out').hidden = true; return; }
    var p = NL.parse(TEXT);
    ST = NL.stateFrom(p);
    PAGE = 1; EDIT = null;
    try { history.replaceState(null, '', '?t=' + encodeURIComponent(TEXT)); } catch (e) { }
    render();
    if (!ST.track && !ST.city && !(ST.country && ST.country.length) && !ST.level && !ST.kind && !ST.remote && !ST.travel && !ST.days && !ST.pay && !(ST.terms && ST.terms.length)) {
      if (AI_URL) callAI(TEXT);
    }
  }

  function callAI(text) {
    if (!AI_URL || !text) return;
    var note = $('#fh-note');
    if (note) note.innerHTML = '<div class="fh-note ai"><span>بحاول أفهمها بطريقة تانية…</span></div>';
    fetch(AI_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text }) })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        var f = d && d.filters;
        if (!f) throw new Error('no filters');
        var st = emptyState(), any = false;
        ['city', 'track', 'level', 'kind', 'remote', 'travel', 'days'].forEach(function (k) { if (f[k]) { st[k] = f[k]; any = true; } });
        if (f.country && f.country.length) { st.country = f.country.slice(); any = true; }
        if (f.terms && f.terms.length) { st.terms = f.terms.slice(0, 8); any = true; }
        if (f.payMin) { st.pay = { min: f.payMin }; any = true; }
        if (!any) { AI_NOTE = 'حتى المساعد الذكي مش لاقي فلتر واضح في الجملة دي. اكتب المجال والبلد.'; render(); return; }
        ST = st; AI_NOTE = 'الفهم ده جاي من مساعد ذكي لأن البارسر المحلي ماعرفش يحدد فلتر. راجعه قبل ما تعتمد عليه.';
        render();
      })
      .catch(function () {
        AI_NOTE = 'الفهم الذكي مش شغال دلوقتي — اكتب المجال والبلد وأنا أفهمها محلياً.';
        render();
      });
  }

  function examples() {
    var el = $('#fh-ex');
    el.innerHTML = '<span class="small muted">جرّب:</span>' + EXAMPLES.map(function (e) {
      return '<button type="button" class="fh-ex-btn" data-ex="' + esc(e) + '">' + esc(e) + '</button>';
    }).join('');
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-ex]');
      if (!b) return;
      $('#fh-in').value = b.dataset.ex;
      run(b.dataset.ex);
      $('#fh-out').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function bindOnce() {
    var inp = $('#fh-in');
    var go = function () { run(inp.value); if (TEXT) $('#fh-out').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    $('#fh-go').onclick = go;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
    document.addEventListener('click', function (e) {
      var chip = e.target.closest('.fh-chip');
      if (chip) {
        var k = chip.dataset.k;
        if (chip.dataset.rm) { setChip(k, ''); return; }
        // ضغطة على الشريحة = تعديل، ضغطة على الـ× = شيل
        if (e.target.tagName === 'I') { setChip(k, ''); return; }
        EDIT = (EDIT === k) ? null : k; render(); return;
      }
      var opt = e.target.closest('.fh-opt');
      if (opt && opt.dataset.k) { setChip(opt.dataset.k, opt.dataset.v); return; }
      var rm = e.target.closest('[data-rm]');
      if (rm) { setChip(rm.dataset.rm, ''); return; }
    });
  }

  function start() {
    bindOnce();
    examples();
    var t = new URLSearchParams(location.search).get('t');
    if (t) { $('#fh-in').value = t; run(t); }
    else { $('#fh-in').focus(); }
  }

  // نستنى داتا app.js كاملة (٣ شاردات) قبل ما نرسم — مش أول شارد بس
  var tries = 0, started = false;
  function startOnce() { if (started) return; started = true; start(); }
  document.addEventListener('sekka:ready', startOnce);
  (function wait() {
    var n = (window.SEKKA && window.SEKKA.S && window.SEKKA.S.jobs) ? window.SEKKA.S.jobs.length : 0;
    if (n > 1000) { startOnce(); return; }
    if (++tries > 150) { startOnce(); return; }
    setTimeout(wait, 100);
  })();
})();
