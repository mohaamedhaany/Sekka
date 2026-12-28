// مصادر feeds عامة: بترجّع الوصف الكامل في نفس الرد، مفيش مفتاح ولا حساب.
// كل مصدر بياخد طلبات قليلة ومتباعدة (GAP)، والـpull بيتسجّل «ناقص» عشان مفيش
// شيل تلقائي للوظايف القديمة — العمر هو اللي بيشيلها.
import fs from 'node:fs';
import { recordPull } from './pulls.mjs';
import { noteRequests, noteLimit } from './limits.mjs';
import { resolve } from './countries.mjs';

const DATA = 'data/jobs.json', DESC_DIR = 'data/desc';
const GAP = Number(process.env.FEED_GAP_MS || 1500);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => String(s || '')
  .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;/gi, "'").replace(/&[a-zA-Z]+;/g, ' ')
  .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();

import { relevantForEgypt } from './feeds-filter.mjs';

const levelOf = t => {
  const s = String(t || '').toLowerCase();
  if (/\b(principal|head of|director|vp|chief|cto|lead|staff)\b/.test(s)) return 'lead';
  if (/\b(senior|sr\.?)\b/.test(s)) return 'senior';
  if (/\b(junior|jr\.?|intern|trainee|fresh|graduate|entry)\b/.test(s)) return 'entry';
  return 'mid';
};

const jobs = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const byId = new Map(jobs.map(j => [j.id, j]));
const byUrl = new Map(jobs.map(j => [(j.url || '').split('?')[0], j.id]));
const key = j => (j.title + '|' + j.company + '|' + (j.city || '')).toLowerCase().replace(/\s+/g, ' ');
const byKey = new Map(jobs.map(j => [key(j), j.id]));
const shardOf = id => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 16; };
const shards = Array.from({ length: 16 }, () => ({}));
fs.mkdirSync(DESC_DIR, { recursive: true });
for (let i = 0; i < 16; i++) { try { shards[i] = JSON.parse(fs.readFileSync(`${DESC_DIR}/${i}.json`, 'utf8')); } catch {} }

const now = Date.now();
let requests = 0, added = 0, updated = 0;
const report = {};

async function getJson(url, source) {
  for (let i = 0; i < 3; i++) {
    await sleep(GAP);
    requests++;
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'sekka-index/1.0', accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.json();
      if (r.status === 429) { noteLimit(source, { http: 429, message: 'rate limited', stopped: false }); await sleep(5000 * (i + 1)); continue; }
      return null;
    } catch { await sleep(1500 * (i + 1)); }
  }
  return null;
}

// سجل موحّد: نفس شكل بقية المصادر عشان البوابة والفهرس يشتغلوا عليه
function record({ source, id, company, title, url, city, place, remote, postedAt, desc, tags = [], employment = '' }) {
  const c = resolve(place || city || '') || null;
  const pd = postedAt ? new Date(postedAt) : null;
  const days = pd && !isNaN(pd) ? Math.max(0, Math.floor((now - pd.getTime()) / 86400000)) : null;
  const text = clean(desc);
  return {
    id, source, sourceLabel: null,
    company: String(company || '').trim(), title: String(title || '').trim(),
    city: String(city || '').trim().slice(0, 40) || (c ? c.label : 'عن بعد'),
    country: c ? c.code : 'WW', countryCode: c ? c.code : 'WW', countryLabel: c ? c.label : 'عن بعد',
    flag: c ? c.flag : '',
    remote: remote === true ? 'remote' : (remote === false ? 'onsite' : (/remote|anywhere|worldwide/i.test(String(place || '')) ? 'remote' : '')),
    employment, level: levelOf(title),
    postedAt: pd && !isNaN(pd) ? pd.toISOString().slice(0, 10) : null, postedDays: days,
    status: days === null ? 'unknown' : days <= 21 ? 'open' : 'old',
    url, tags: tags.slice(0, 4), track: null, trackLabel: null, skills: [],
    salary: null, snippet: text.slice(0, 200), desc: text.slice(0, 6000), descLen: text.length,
    hasDesc: text.length >= 600, kind: null, relocation: false, lastSeenAt: new Date().toISOString()
  };
}

function merge(rec) {
  if (!rec.id || !rec.title || !rec.company || !rec.url) return;
  if (!relevantForEgypt(rec)) { report.dropped_irrelevant = (report.dropped_irrelevant || 0) + 1; return; }
  const u = rec.url.split('?')[0];
  const hitId = byUrl.get(u) || byKey.get(key(rec));
  if (hitId) { byId.set(hitId, { ...byId.get(hitId), ...rec, id: hitId }); updated++; return; }
  if (byId.has(rec.id)) { byId.set(rec.id, { ...byId.get(rec.id), ...rec }); updated++; return; }
  byId.set(rec.id, rec); byUrl.set(u, rec.id); byKey.set(key(rec), rec.id); added++;
}

// ---- Arbeitnow: بورد ألماني عام، ٣٠٠ وظيفة في الصفحة، الوصف كامل ----
async function arbeitnow() {
  const pages = Number(process.env.AN_PAGES || 6);
  let n = 0;
  for (let p = 1; p <= pages; p++) {
    const d = await getJson(`https://www.arbeitnow.com/api/job-board-api?page=${p}`, 'arbeitnow');
    const arr = (d && d.data) || [];
    if (!arr.length) break;
    for (const x of arr) {
      n++;
      merge(record({
        source: 'arbeitnow', id: 'arbeitnow-' + (x.slug || String(x.url || '').split('/').pop()),
        company: x.company_name, title: x.title, url: x.url, city: x.location,
        place: x.location, remote: x.remote === true,
        postedAt: x.created_at ? new Date(x.created_at * 1000).toISOString() : null,
        desc: x.description, tags: x.tags || [], employment: (x.job_types || []).join(', ')
      }));
    }
  }
  report.arbeitnow = n;
}

// ---- Jobicy: ١٠٠ وظيفة في الطلب، وصف كامل ----
async function jobicy() {
  const d = await getJson('https://jobicy.com/api/v2/remote-jobs?count=100', 'jobicy');
  const arr = (d && d.jobs) || [];
  for (const x of arr) {
    merge(record({
      source: 'jobicy', id: 'jobicy-' + x.id, company: x.companyName, title: x.jobTitle, url: x.url,
      city: x.jobGeo, place: x.jobGeo, remote: true, postedAt: x.pubDate,
      desc: x.jobDescription || x.jobExcerpt, tags: [x.jobIndustry].filter(Boolean), employment: x.jobType || ''
    }));
  }
  report.jobicy = arr.length;
}

// ---- Working Nomads: قائمة واحدة (~٣٥ وظيفة) ----
async function workingnomads() {
  const arr = (await getJson('https://www.workingnomads.com/api/exposed_jobs/', 'workingnomads')) || [];
  if (!Array.isArray(arr)) return;
  for (const x of arr) {
    merge(record({
      source: 'workingnomads', id: 'wn-' + String(x.url || '').split('/').pop(), company: x.company_name,
      title: x.title, url: x.url, city: x.location, place: x.location, remote: true,
      postedAt: x.pub_date, desc: x.description, tags: [x.category_name].filter(Boolean)
    }));
  }
  report.workingnomads = arr.length;
}

// ---- Remotive: قائمة صغيرة بس الوصف كامل ----
async function remotive() {
  const d = await getJson('https://remotive.com/api/remote-jobs', 'remotive');
  const arr = (d && d.jobs) || [];
  for (const x of arr) {
    merge(record({
      source: 'remotive', id: 'remotive-' + x.id, company: x.company_name, title: x.title, url: x.url,
      city: x.candidate_required_location, place: x.candidate_required_location, remote: true,
      postedAt: x.publication_date, desc: x.description, tags: [x.category].filter(Boolean), employment: x.job_type || ''
    }));
  }
  report.remotive = arr.length;
}

// ---- RemoteOK: ١٠٠ وظيفة ----
async function remoteok() {
  const arr = (await getJson('https://remoteok.com/api', 'remoteok')) || [];
  if (!Array.isArray(arr)) return;
  for (const x of arr) {
    if (!x || !x.id || !x.position) continue;
    merge(record({
      source: 'remoteok', id: 'remoteok-' + x.id, company: x.company, title: x.position, url: x.url || ('https://remoteok.com/remote-jobs/' + x.id),
      city: x.location || 'Remote', place: x.location, remote: true, postedAt: x.date,
      desc: x.description, tags: x.tags || []
    }));
  }
  report.remoteok = arr.length - 1;
}

const startedAt = new Date().toISOString();
const plan = [['arbeitnow', arbeitnow], ['jobicy', jobicy], ['workingnomads', workingnomads], ['remotive', remotive], ['remoteok', remoteok]];
const only = (process.env.FEED_ONLY || '').split(',').filter(Boolean);
for (const [name, fn] of plan) {
  if (only.length && !only.includes(name)) continue;
  try { await fn(); } catch (e) { report[name + '_err'] = String(e.message || e).slice(0, 80); }
}

// تنظيف الفهرس: أي وظيفة من المصادر العامة مش مطابقة للفلتر (أونسايت في بلد تاني بدون
// تأشيرة/نقل) بتتشال من الفهرس نفسه، مش بس من السحب الجديد.
const FEED_SOURCES = new Set(['arbeitnow', 'jobicy', 'remoteok', 'workingnomads', 'remotive', 'himalayas']);
let cleaned = 0;
for (const [id, j] of [...byId]) {
  if (!FEED_SOURCES.has(j.source)) continue;
  const stored = shards[shardOf(id)][id] || '';
  if (!relevantForEgypt({ ...j, desc: stored, snippet: j.snippet || '' })) { byId.delete(id); cleaned++; }
}
report.cleaned = cleaned;

// الوصف بيتخزن في الشاردات زي بقية المصادر
const final = [...byId.values()];
for (const j of final) {
  if (j.desc) {
    shards[shardOf(j.id)][j.id] = String(j.desc).slice(0, 6000);
    j.hasDesc = true; j.descLen = String(j.desc).length;
    if (!j.snippet) j.snippet = String(j.desc).slice(0, 200);
    delete j.desc;
  }
}
shards.forEach((s, i) => fs.writeFileSync(`${DESC_DIR}/${i}.json`, JSON.stringify(s)));
fs.writeFileSync(DATA, JSON.stringify(final));
noteRequests('feeds', requests);
recordPull('feeds', { startedAt, complete: false, reason: 'feed محدود: مفيش شيل تلقائي', count: added + updated, requests });
const eg = final.filter(j => j.countryCode === 'EG').length;
const gulf = final.filter(j => ['SA', 'AE', 'QA', 'KW', 'BH', 'OM'].includes(j.countryCode)).length;
console.log(JSON.stringify({ requests, added, updated, total: final.length, egypt: eg, gulf, ...report }));
