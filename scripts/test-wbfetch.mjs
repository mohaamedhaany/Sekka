// اختبارات تنظيم معدل الطلبات: الفاصل بين الطلبات، احترام retry-after، والاستسلام بعد المحاولات،
// ووقفة الصفحات القديمة. مفيش شبكة هنا — كل الطلبات بfetcher مزيّف.
import { makeWbFetch, pageIsOld, cutoffIso } from './wb-fetch.mjs';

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
    gapMs: 100, jitterMs: 0, maxTries: 1, log: () => {},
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
    gapMs: 0, jitterMs: 0, maxTries: 4, log: () => {},
    wait: async ms => { waits.push(ms); },
    fetchImpl: async () => { calls++; return calls === 1 ? fakeRes(429, { headers: { 'retry-after': '3' } }) : fakeRes(200, { body: { jobs: [1] } }); }
  });
  const d = await f.getJson('https://x/a');
  ok('429 بعدين نجاح بيرجّع الداتا', d && Array.isArray(d.jobs) && d.jobs.length === 1);
  ok('استنى retry-after (٣ ثواني)', waits.includes(3000), 'waits=' + waits.join(','));
  ok('الحد اتسجل مرة واحدة مش مع كل محاولة', f.limits() === 1, 'limits=' + f.limits());
}

// ٣) 429 على طول: بيستسلم بعد المحاولات وبيرجّع null
{
  const f = makeWbFetch({
    gapMs: 0, jitterMs: 0, maxTries: 3, log: () => {},
    wait: async () => {},
    fetchImpl: async () => fakeRes(429)
  });
  const d = await f.getJson('https://x/b');
  ok('429 دايمًا بيرجّع null بعد المحاولات', d === null);
  ok('عدد المحاولات = maxTries', f.count() === 3, 'count=' + f.count());
}

// ٤) الانتظار المتزايد لما مفيش retry-after: ٥s ثم ١٠s
{
  const waits = [];
  const f = makeWbFetch({
    gapMs: 0, jitterMs: 0, maxTries: 3, log: () => {},
    wait: async ms => { waits.push(ms); },
    fetchImpl: async () => fakeRes(429)
  });
  await f.getJson('https://x/c');
  ok('الانتظار المتزايد ٥s بعدين ١٠s', waits[0] === 5000 && waits[1] === 10000, 'waits=' + waits.join(','));
}

// ٥) 404/400 مش بيعيد المحاولة
{
  let calls = 0;
  const f = makeWbFetch({ gapMs: 0, jitterMs: 0, maxTries: 4, log: () => {}, wait: async () => {}, fetchImpl: async () => { calls++; return fakeRes(404); } });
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

// ٧) ميزانية الطلبات في التشغيل الواحد (سحب مصر + الخليج) تحت السقف المعلن
{
  const { readFileSync } = await import('node:fs');
  const board = readFileSync(new URL('./refresh-workable-board.mjs', import.meta.url), 'utf8');
  const sweep = readFileSync(new URL('./refresh-workable.mjs', import.meta.url), 'utf8');
  const capBoard = Number((board.match(/WB_PAGES\|\|(\d+)/) || [])[1] || 0);
  const caps = [...sweep.matchAll(/\['([A-Za-z ]+)', (\d+)\]/g)].map(m => Number(m[2]));
  const capSweep = caps.reduce((a, b) => a + b, 0);
  ok('سقف سحب مصر في التشغيل ≤ ٤٠ صفحة', capBoard > 0 && capBoard <= 40, 'cap=' + capBoard);
  ok('سقف سحب الدول في التشغيل ≤ ٣٠ صفحة', capSweep > 0 && capSweep <= 30, 'cap=' + capSweep);
  ok('مجموع طلبات التشغيل ≤ ٧٠', capBoard + capSweep <= 70, 'total=' + (capBoard + capSweep));
}

await sleep(0);
console.log('\nنتيجة اختبارات معدل الطلبات: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
