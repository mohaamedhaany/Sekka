// اختبار «فاهمني» محلياً: بياخد جمل عامية، يشغّل البارسر والبحث على داتا الفهرس الحقيقية.
// الاستخدام: node scripts/test-fahemni.mjs ["جملة إضافية"]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const NL = require('../assets/fahemni-parser.js');

const jobs = [];
for (const n of [0, 1, 2]) jobs.push(...JSON.parse(fs.readFileSync(new URL(`../data/list-${n}.json`, import.meta.url), 'utf8')));

const SENTENCES = [
  'عايز شغل كول سنتر في القاهرة بفلوس كويس وبدون خبرة',
  'فيه حاجة ريموت من البيت للبرمجة؟',
  'بدور على شغل محاسب في دبي',
  'شغل داتا انترى في الاسكندريه للمبتدئين',
  'عاوز وظيفة تسويق سوشيال ميديا من البيت',
  'شغل في السعوديه بفيزا وسكن',
  'محتاج شغل جرافيك ديزاين بارت تايم',
  'وظايف هندسه مدنيه في الجيزه جديده',
  'عايز اشتغل كول سنتر انجلش بمرتب 15 الف',
  'فيه شغل موظف استقبال فندق في الغردقه؟'
];
const extra = process.argv.slice(2);
const list = extra.length ? extra : SENTENCES;

let pass = 0;
const rows = [];
for (const s of list) {
  const p = NL.parse(s);
  const st = NL.stateFrom(p);
  const r = NL.search(jobs, st);
  const understood = !!(st.track || st.city || (st.country && st.country.length) || st.level || st.kind || st.remote || st.travel || st.days || st.pay || (st.terms && st.terms.length));
  const ok = understood && r.total > 0 && r.mode === 'ok';
  if (ok) pass++;
  const f = [];
  if (st.city) f.push('city=' + st.city);
  if (st.country && st.country.length) f.push('country=' + st.country.join('+'));
  if (st.track) f.push('track=' + st.track);
  if (st.level) f.push('level=' + st.level);
  if (st.kind) f.push('kind=' + st.kind);
  if (st.remote) f.push('remote=' + st.remote);
  if (st.travel) f.push('travel=' + st.travel);
  if (st.days) f.push('days=' + st.days);
  if (st.pay) f.push('pay=' + JSON.stringify(st.pay));
  if (st.terms && st.terms.length) f.push('terms=' + st.terms.slice(0, 3).join('|'));
  rows.push({ s, f: f.join(' '), total: r.total, mode: r.mode, dropped: r.dropped.join(','), ok, top: (r.items[0] || {}).title || '' });
}
for (const r of rows) {
  console.log((r.ok ? 'PASS' : 'FAIL') + '  ' + r.s);
  console.log('      ' + r.f);
  console.log('      => ' + r.total + ' نتيجة · ' + r.mode + (r.dropped ? ' · شال: ' + r.dropped : '') + (r.top ? ' · أول واحدة: ' + r.top : ''));
}
console.log('\nالنتيجة: ' + pass + '/' + list.length + ' اتفهمت وطلعت نتايج من غير أي API');

/* ---------- اختبارات سلوك البحث نفسها (مش الفهم) ---------- */
let extraPass = 0, extraTotal = 0;
const check = (name, ok, detail) => {
  extraTotal++;
  if (ok) extraPass++;
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  (' + detail + ')' : ''));
};

// ١) كلمة مش موجودة في أي وظيفة لازم ترجّع صفر — قبل كده كان البحث بيتجاهل الكلمات الجديدة
//    اللي بتتضاف في مراحل التوسيع ويرجّع الفهرس كله.
const rNone = NL.search(jobs, { city: '', country: [], track: '', level: '', kind: '', remote: '', travel: '', days: '', pay: null, terms: ['zzzznotaword'], arTerms: [] });
check('كلمة ملهاش وجود بترجّع صفر نتيجة', rNone.total === 0, 'total=' + rNone.total);

// ٢) «مرتب معلن» تفضيل مش فلتر: لو نزّل النتايج لأقل من ٦، بنوسّع ونقول للمستخدم.
const stPay = { city: '', country: [], track: 'support', level: 'entry', kind: '', remote: '', travel: '', days: '', pay: { good: true }, terms: [], arTerms: [] };
const rPay = NL.search(jobs, stPay);
const rNoPay = NL.search(jobs, Object.assign({}, stPay, { pay: null }));
check('فلتر «مرتب معلن» مايقفلش النتايج (بيتوسّع ويقول السبب)', rPay.total > 0, 'pay=' + rPay.total + ' بدون=' + rNoPay.total);
check('لما بنوسّع بسبب قلة النتايج بنقول السبب', !rPay.thin || rPay.dropped.length > 0, 'thin=' + rPay.thin + ' dropped=' + rPay.dropped.join(','));

// ٣) رقم مرتب كتبه المستخدم بنفسه مايتشالش أبداً.
const stMin = { city: '', country: [], track: 'sales', level: '', kind: '', remote: '', travel: '', days: '', pay: { min: 15000, cur: 'EGP' }, terms: [], arTerms: [] };
const rMin = NL.search(jobs, stMin);
check('رقم المرتب الصريح بيتحترم', !(rMin.thin && rMin.dropped.indexOf('pay') !== -1), 'thin=' + rMin.thin + ' dropped=' + rMin.dropped.join(','));

// ٤) مصر الأول في الترتيب.
const rRank = NL.search(jobs, { city: '', country: [], track: 'support', level: '', kind: '', remote: '', travel: '', days: '', pay: null, terms: ['customer'], arTerms: [] });
check('ترتيب النتايج بيبدأ بمصر', !rRank.items.length || rRank.items[0].countryCode === 'EG', 'أول واحدة=' + ((rRank.items[0] || {}).countryCode || '-'));

// ٥) ترتيب: لو مفيش بلد مسمّى، مصر الأول حتى لو وظيفة أجنبية أحدث منها.
//    (الحالة اللي رجعت من قبل: وظيفة ألمانية فوق وظيفة مصرية مطابقة بالكلام.)
const noCountry = { city: '', country: [], track: '', level: '', kind: '', remote: '', travel: '', days: '', pay: null, terms: [], arTerms: [] };
const rEg = NL.search(jobs, Object.assign({}, noCountry, { terms: ['accountant'], arTerms: [] }));
const egCount = rEg.items.filter(j => j.countryCode === 'EG').length;
check('مصر قبل الأحدث لما مفيش بلد مسمّى', !egCount || rEg.items[0].countryCode === 'EG', 'مصر=' + egCount + ' أول=' + ((rEg.items[0] || {}).countryCode || '-'));

// ٦) البلد اللي المستخدم سمّاه بيقود الترتيب.
const rAe = NL.search(jobs, Object.assign({}, noCountry, { country: ['AE'], terms: ['accountant'], arTerms: [] }));
check('البلد المسمّى بيقود (دبي/الإمارات)', !rAe.items.length || rAe.items[0].countryCode === 'AE', 'أول=' + ((rAe.items[0] || {}).countryCode || '-'));

// ٧) جملة عامة من غير بلد ولا مجال: مفيش وظيفة أجنبية من المكتب في أول النتايج.
const rGeneral = NL.search(jobs, Object.assign({}, noCountry, { pay: { good: true } }));
const firstBad = rGeneral.items.findIndex(j => j.countryCode !== 'EG' && j.remote !== 'remote');
check('جملة عامة: مصر وبعدين عن بعد وبعدين الباقي', firstBad === -1 || rGeneral.items.slice(0, firstBad).every(j => j.countryCode === 'EG' || j.remote === 'remote'), 'أول غير مصري/عن بعد في المركز ' + (firstBad + 1));

// ٨) مدينة اتسمّت ومفيش فيها ولا وظيفة: صفر نتايج + اقتراحات، مش الفهرس كله.
const stMans = NL.stateFrom(NL.parse('شغل في المنصورة'));
const rMans = NL.search(jobs, stMans);
check('مدينة فاضية بترجّع صفر مش الفهرس كله', rMans.mode === 'city-empty' && rMans.total === 0, 'mode=' + rMans.mode + ' total=' + rMans.total);
check('مدينة فاضية بتقترح ٢-٣ مدن فيها شغل', !!(rMans.cityEmpty && rMans.cityEmpty.suggest.length >= 2 && rMans.cityEmpty.suggest.length <= 3), 'suggest=' + ((rMans.cityEmpty || {}).suggest || []).map(x => x.label + ':' + x.n).join('|'));
check('اقتراحات المدينة كلها فيها وظايف فعلاً', !!(rMans.cityEmpty && rMans.cityEmpty.suggest.every(x => x.n > 0)), 'ok');

// ٩) مدينة فيها وظايف بتفضل شغالة عادي (الفلتر ما اتشالش).
const stCairo = NL.stateFrom(NL.parse('عايز شغل كول سنتر في القاهرة'));
const rCairo = NL.search(jobs, stCairo);
check('مدينة فيها وظايف بتفضل نتايج عادية', rCairo.mode !== 'city-empty' && rCairo.total > 0 && stCairo.city === 'cairo', 'mode=' + rCairo.mode + ' total=' + rCairo.total);

console.log('\nسلوك البحث: ' + extraPass + '/' + extraTotal);
if (pass < list.length || extraPass < extraTotal) process.exit(1);
