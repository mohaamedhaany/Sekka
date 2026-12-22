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
  log = (...a) => console.error(...a)
} = {}) {
  let last = 0, requests = 0, limitHits = 0;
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
      if (Number.isFinite(secs)) return Math.max(0, secs * 1000);
      const at = Date.parse(ra);
      if (Number.isFinite(at)) return Math.max(0, at - now());
    }
    // مفيش retry-after من المزوّد: انتظار متزايد ٥ ثواني لحد دقيقة
    return Math.min(60000, 5000 * 2 ** (attempt - 1));
  }

  async function getJson(url) {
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
        try { return await res.json(); } catch { return null; }
      }
      if (res.status === 429 || res.status === 503) {
        limitHits++;
        // نسجّل الحد مرة واحدة للرابط الواحد، مش مع كل محاولة، عشان السجل يفضل مقروء
        if (!loggedFirst.has(url)) {
          loggedFirst.add(url);
          noteLimit(source, { http: res.status, message: 'rate limited', stopped: false });
        }
        if (attempt === maxTries) {
          noteLimit(source, { http: res.status, message: 'gave up after ' + maxTries + ' tries', stopped: true });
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
