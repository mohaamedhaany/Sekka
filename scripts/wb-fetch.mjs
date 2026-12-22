// طلب واحد في المرة، بفاصل زمني بين كل طلب والتاني، وانتظار محترم لما المزوّد يرد 429.
// السبب: السحب كان بيرمي ١١٣ طلب ورا بعض في ثانية، فالسيرفر بيرد 429 بعد ~١٠ صفحات والسحب
// بيرجع ناقص (صفر وظايف جديدة). الفاصل + الـbackoff بيرجّعوا السحب كامل.
import { noteRequests, noteLimit } from './limits.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export function makeWbFetch({
  gapMs = Number(process.env.WB_GAP_MS || 900),
  jitterMs = Number(process.env.WB_JITTER_MS || 300),
  maxTries = Number(process.env.WB_MAX_TRIES || 6),
  source = 'workable',
  fetchImpl = (...a) => globalThis.fetch(...a),
  now = () => Date.now(),
  wait = sleep,
  log = (...a) => console.error(...a),
  // الاختبارات بتمرّر onLimit فاضي عشان متكتبش أحداث 429 وهمية في data/status.json
  onLimit = noteLimit
} = {}) {
  let last = 0, requests = 0, limitHits = 0, streak = 0, open = false;
  const tripAfter = Number(process.env.WB_TRIP_AFTER || 3);
  const loggedFirst = new Set();

  async function pace() {
    const gap = gapMs + Math.floor(Math.random() * (jitterMs + 1));
    const since = now() - last;
    if (since < gap) await wait(gap - since);
    last = now();
  }

  function retryDelay(res, attempt) {
    const ra = res && res.headers && typeof res.headers.get === 'function' ? res.headers.get('retry-after') : null;
    if (ra != null && ra !== '') {
      const secs = Number(ra);
      if (Number.isFinite(secs) && secs > 0) return secs * 1000;
      const at = Date.parse(ra);
      if (Number.isFinite(at) && at > now()) return at - now();
    }
    // المزوّد بيرجّع retry-after: 0 مع الـ429 (يعني "شيل إيدك" مش "استنى صفر").
    // لو مشينا على الصفر كنا بنعيد ٦ محاولات في ثانية واحدة ونسيب السحب ناقص.
    return Math.min(60000, 15000 * attempt);
  }

  async function getJson(url) {
    if (open) return null;
    for (let attempt = 1; attempt <= maxTries; attempt++) {
      await pace();
      requests++;
      let res;
      try {
        res = await fetchImpl(url, {
          headers: { 'user-agent': 'sekka-index/1.0', accept: 'application/json' },
          signal: AbortSignal.timeout(20000)
        });
      } catch {
        if (attempt === maxTries) return null;
        await wait(1500 * attempt);
        continue;
      }
      if (res.ok) {
        streak = 0;
        try { return await res.json(); } catch { return null; }
      }
      if (res.status === 429 || res.status === 503) {
        limitHits++;
        streak++;
        // نسجّل الحد مرة واحدة للرابط الواحد، مش مع كل محاولة، عشان السجل يفضل مقروء
        if (!loggedFirst.has(url)) {
          loggedFirst.add(url);
          onLimit(source, { http: res.status, message: 'rate limited', stopped: false });
        }
        // قاطع: لو المزوّد رافض على طول، منضربش باقي المصادر/الدول بطلبات مالهاش فايدة.
        // السحب بيسيب مكانه في data/pullstate.json والنوبة اللي بعدها تكمّل منه.
        if (streak >= tripAfter) {
          open = true;
          onLimit(source, { http: res.status, message: 'cooldown: stopped after ' + streak + ' refusals', stopped: true });
          return null;
        }
        if (attempt === maxTries) {
          onLimit(source, { http: res.status, message: 'gave up after ' + maxTries + ' tries', stopped: true });
          return null;
        }
        const d = retryDelay(res, attempt);
        log('[pace]', res.status, 'wait', d + 'ms', 'try', attempt);
        await wait(d);
        continue;
      }
      if (res.status === 400 || res.status === 404) return null;
      if (res.status >= 500) {
        if (attempt === maxTries) return null;
        await wait(1500 * attempt);
        continue;
      }
      return null;
    }
    return null;
  }

  return {
    getJson,
    count: () => requests,
    limits: () => limitHits,
    tripped: () => open,
    flush: () => { if (requests > 0) noteRequests(source, requests); }
  };
}

// صفحة قديمة = كل وظايفها أقدم من القطع (٤٥ يوم). ترتيب الـAPI بالأحدث تقريباً،
// فالصفحات العميقة كلها برّه النافذة ومش محتاجين نسحبها كل تشغيل.
export function pageIsOld(createdDates, cutoffIso) {
  const ds = (createdDates || []).filter(Boolean).map(d => String(d).slice(0, 10));
  if (!ds.length) return false;
  return ds.every(d => d < cutoffIso);
}

export function cutoffIso(days, from = Date.now()) {
  return new Date(from - days * 86400000).toISOString().slice(0, 10);
}
