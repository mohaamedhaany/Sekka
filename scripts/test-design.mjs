// حماية التصميم: أي حاجة تكسر الخطوط المحلية أو بريلود الوزن الأساسي أو صور الأعلام توقف النشر قبل الكوميت.
// بيشتغل بعد stamp.mjs (اللي بيحط البريلود) وقبل خطوة الكوميت، فلو فشل مفيش حاجة بتتنشر.
import fs from 'node:fs';
import path from 'node:path';

const FONTS = [
  'assets/fonts/plex-ar-400.woff2',
  'assets/fonts/plex-ar-600.woff2',
  'assets/fonts/plex-ar-700.woff2',
  'assets/fonts/inter-400.woff2',
  'assets/fonts/inter-500.woff2',
  'assets/fonts/inter-600.woff2',
  'assets/fonts/inter-700.woff2',
  'assets/fonts/marhey-400.woff2',
  'assets/fonts/marhey-700.woff2',
];
const FLAGS = ['eg', 'sa', 'ae', 'de', 'gb', 'fr', 'jo', 'nl', 'bh', 'us', 'ch', 'om', 'qa', 'kw', 'ca', 'pl', 'es', 'br', 'ph', 'in', 'ar', 'au', 'dz', 'ma', 'ie', 'za'];
const PRELOADS = ['plex-ar-400.woff2', 'inter-400.woff2'];

let pass = 0;
const fails = [];
const check = (ok, name, detail = '') => {
  if (ok) { pass++; console.log('PASS  ' + name); }
  else { fails.push(name + (detail ? ' — ' + detail : '')); console.log('FAIL  ' + name + (detail ? ' — ' + detail : '')); }
};

// 1) ملفات الخطوط موجودة وبحجم معقول
for (const f of FONTS) {
  const size = fs.existsSync(f) ? fs.statSync(f).size : 0;
  check(size > 8000, 'font present: ' + path.basename(f), size ? size + ' bytes' : 'missing');
}

// 2) صور الأعلام محلية
const missingFlags = FLAGS.filter(c => !fs.existsSync('assets/flags/' + c + '.png') || fs.statSync('assets/flags/' + c + '.png').size < 60);
check(missingFlags.length === 0, 'flags are local (' + FLAGS.length + ')', missingFlags.join(',') || '');

// 3) CSS: خطوط محلية، swap، ومدى عربي، ومفيش أي لينك خارجي
const css = fs.readFileSync('assets/style.css', 'utf8');
check(/@font-face\{font-family:'PlexArabic'/.test(css), 'PlexArabic faces declared');
check(/font-display:swap/.test(css), 'font-display:swap set');
check(/font-family:'PlexArabic'[^}]*unicode-range:U\+0600-06FF/.test(css), 'arabic unicode-range set');
check(!/url\(\s*['"]?https?:\/\//.test(css), 'no remote url() in css');
check(!/fonts\.googleapis|fonts\.gstatic/.test(css), 'no google fonts');

// 4) app.js: مفيش أعلام من CDN
const app = fs.readFileSync('assets/app.js', 'utf8');
check(!/flagcdn\.com/.test(app), 'no flagcdn in app.js');
check(/assets\/flags\//.test(app), 'flags served from repo');

// 5) كل صفحة: بريلود الوزن الأساسي + نسخة الأصول + مفيش مصادر خارجية للخطوط
const pages = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.html')) pages.push(p);
  }
})('.');

const noPreload = [], noStamp = [], remote = [];
// 404.html مقصود إنه صفحة تحويل خفيفة بأنماط inline، فمش داخل اختبارات البريلود/الختم
const skip = new Set(['404.html']);
for (const f of pages) {
  const s = fs.readFileSync(f, 'utf8');
  if (skip.has(f)) { if (/fonts\.googleapis|fonts\.gstatic|flagcdn\.com/.test(s)) remote.push(f); continue; }
  if (!PRELOADS.every(x => s.includes('rel="preload"') && s.includes(x))) noPreload.push(f);
  if (!/assets\/style\.css\?v=[0-9a-f]{8}/.test(s)) noStamp.push(f);
  if (/fonts\.googleapis|fonts\.gstatic|flagcdn\.com/.test(s)) remote.push(f);
}
check(pages.length > 0, 'html pages found (' + pages.length + ')');
check(noPreload.length === 0, 'every page preloads the primary weights', noPreload.slice(0, 5).join(', '));
check(noStamp.length === 0, 'every page has a stamped stylesheet', noStamp.slice(0, 5).join(', '));
check(remote.length === 0, 'no external font/flag sources in html', remote.slice(0, 5).join(', '));

console.log(JSON.stringify({ passed: pass, failed: fails.length }));
if (fails.length) { for (const f of fails) console.error('  - ' + f); process.exit(1); }
