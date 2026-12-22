// اختبارات تنظيم معدل الطلبات: الفاصل بين الطلبات، احترام retry-after، قاطع الـcooldown،
// ووقفة الصفحات القديمة. مفيش شبكة هنا — كل الطلبات بfetcher مزيّف.
import { makeWbFetch, pageIsOld, cutoffIso } from './wb-fetch.mjs';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('PASS ', name, extra ? '(' + extra + ')' : ''); } else { fail++; console.log('FAIL ', name, extra); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function fakeRes(status, { body = { jobs: [] }, headers = {} } = {}) {
  return { ok: status >= 200 && status < 300, status, headers: { get: k => headers[k.toLowerCase()] ?? null }, json: async () => body };
}

// ١) الفاصل الزمني بين الطلبات المتتالية
{
  let clock = 1000; const waits = [];
  const f = makeWbFetch({
    gapMs: 100, jitterMs: 0, maxTries: 1, log: () => {}, onLimit: () => {},
    now: () => clock,
    wait: async ms => { waits.push(ms); clock += ms; },
    fetchImpl: async () => fakeRes(200)
  });
  await f.getJson('https://x/1'); await f.getJson('https://x/2'); await f.getJson('https://x/3');
  ok('تلات طلبات ورا بعض بينهم فاصل مش صفر', waits.length >= 2 && waits.every(w => w >= 100), 'waits=' + waits.join(','));
  ok('عدّاد الطلبات صح', f.count() === 3, 'count=' + f.count());
}

// ٢) 429 مرة وبعدين نجاح: بيستنى retry-after وبيكمّل، وبيسجّل الحد مرة واحدة
{
  let calls = 0; const waits = [];
  const f = makeWbFetch({
    gapMs: 0, jitterMs: 0, maxTries: 4, log: () => {}, onLimit: () => {},
    wait: async ms => { waits.push(ms); },
    fetchImpl: async () => { calls++; return calls === 1 ? fakeRes(429, { headers: { 'retry-after': '3' } }) : fakeRes(200, { body: { jobs: [1] } }); }
  });
  const d = await f.getJson('https://x/a');
  ok('429 بعدين نجاح بيرجّع الداتا', d && Array.isArray(d.jobs) && d.jobs.length === 1);
  ok('استنى retry-after (٣ ثواني)', waits.includes(3000), 'waits=' + waits.join(','));
  ok('الحد اتسجل مرة واحدة مش مع كل محاولة', f.limits() === 1, 'limits=' + f.limits());
}

// ٣) retry-after: 0 معناها "شيل إيدك" — لازم نستنى backoff حقيقي مش صفر
{
  const waits = [];
  const f = makeWbFetch({
    gapMs: 0, jitterMs: 0, maxTries: 2, log: () => {}, onLimit: () => {},
    wait: async ms => { waits.push(ms); },
    fetchImpl: async () => fakeRes(429, { headers: { 'retry-after': '0' } })
  });
  await f.getJson('https://x/z');
  ok('retry-after صفر بيتحوّل لانتظار ١٥ ثانية', waits[0] === 15000, 'waits=' + waits.join(','));
}

// ٤) قاطع الـcooldown: بعد ٣ رفض ورا بعض بيقفل ومبعتش طلبات تانية
{
  let calls = 0;
  const f = makeWbFetch({
    gapMs: 0, jitterMs: 0, maxTries: 6, log: () => {}, onLimit: () => {},
    wait: async () => {},
    fetchImpl: async () => { calls++; return fakeRes(429); }
  });
  await f.getJson('https://x/b1');
  const before = calls;
  const d2 = await f.getJson('https://x/b2');
  ok('القاطع اتفتح بعد الرفض المتكرر', f.tripped() === true);
  ok('بعد القاطع مفيش طلبات جديدة', d2 === null && calls === before, 'calls=' + calls + ' before=' + before);
}

// ٥) 404/400 مش بيعيد المحاولة
{
  let calls = 0;
  const f = makeWbFetch({ gapMs: 0, jitterMs: 0, maxTries: 4, log: () => {}, onLimit: () => {}, wait: async () => {}, fetchImpl: async () => { calls++; return fakeRes(404); } });
  const d = await f.getJson('https://x/d');
  ok('404 بيرجّع null من غير محاولات زيادة', d === null && calls === 1, 'calls=' + calls);
}

// ٦) وقفة الصفحات القديمة
{
  const cut = cutoffIso(45, Date.parse('2026-12-22T00:00:00Z'));
  ok('القطع ٤٥ يوم من ٢٢ ديسمبر = ٧ نوفمبر', cut === '2026-11-07', cut);
  ok('صفحة كلها أقدم من القطع = قديمة', pageIsOld(['2026-09-01', '2026-10-02'], cut) === true);
  ok('صفحة فيها وظيفة جوه النافذة = مش قديمة', pageIsOld(['2026-09-01', '2026-12-01'], cut) === false);
  ok('صفحة فاضية مش قديمة', pageIsOld([], cut) === false);
}

// ٧) ميزانية الطلبات في التشغيل الواحد تحت سقف الـcooldown
{
  const board = readFileSync(new URL('./refresh-workable-board.mjs', import.meta.url), 'utf8');
  const sweep = readFileSync(new URL('./refresh-workable.mjs', import.meta.url), 'utf8');
  const head = Number((board.match(/WB_HEAD\|\|(\d+)/) || [])[1] || 0);
  const deep = Number((board.match(/WB_DEEP\|\|(\d+)/) || [])[1] || 0);
  const block = (sweep.match(/const PLANS = \[([\s\S]*?)\n\];/) || [, ''])[1];
  const plans = [...block.matchAll(/\[\[[^\]]*\](?:, \[[^\]]*\])*\]/g)]
    .map(m => [...m[0].matchAll(/'[A-Za-z ]+', (\d+)\]/g)].map(x => Number(x[1])).reduce((a, b) => a + b, 0));
  const sweepCap = Math.max(...plans);
  ok('سحب مصر في النوبة = أول الصفحات + الكمّل من المكان ≤ ٨', head > 0 && deep > 0 && head + deep <= 8, 'head=' + head + ' deep=' + deep);
  ok('سحب الدول في النوبة ≤ ٢', sweepCap > 0 && sweepCap <= 2, 'cap=' + sweepCap);
  ok('مجموع طلبات النوبة ≤ ١٠ (ميزانية الـIP)', head + deep + sweepCap <= 10, 'total=' + (head + deep + sweepCap));
}

await sleep(0);
console.log('\nنتيجة اختبارات معدل الطلبات: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
