// "فهمني الوظيفة" — batch summaries with Gemini (free tier), build time.
// Priority: Egypt -> Gulf -> travel -> remote -> rest. Cached by job id + description hash.
// Env: GEMINI_KEY_FILE (path to key), LIMIT (max per run, default 400), CONC (default 3).
import fs from 'node:fs';
import crypto from 'node:crypto';
import { noteRequests, noteLimit, rebuildLimits } from './limits.mjs';

const DATA = 'data/jobs.json';
const SUM = 'data/sum.json';
const META = 'data/sum-meta.json';
const DESC_DIR = 'data/desc';
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const LIMIT = Number(process.env.LIMIT || 400);
const CONC = Number(process.env.CONC || 3);
const RPM = Number(process.env.MAX_RPM || 13);
const RUNTIME_MS = Number(process.env.RUNTIME_MS || 20*60*1000);
const startedAt = Date.now();
let winStart = Date.now(), winCount = 0;
let __calls=0;
async function pace(){ __calls++; for(;;){ const now=Date.now(); if(now-winStart>=60000){ winStart=now; winCount=0; } if(winCount<RPM){ winCount++; return; } await new Promise(r=>setTimeout(r, Math.max(300, 60000-(now-winStart)))); } }
const GULF = ['SA','AE','QA','KW','BH','OM'];

const keyFile = process.env.GEMINI_KEY_FILE;
const KEY = (process.env.GEMINI_API_KEY || (keyFile && fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8') : '')).trim();
if (!KEY) { console.log('no Gemini key set - skipping summaries (site keeps working)'); process.exit(0); }

const jobs = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const sums = fs.existsSync(SUM) ? JSON.parse(fs.readFileSync(SUM, 'utf8')) : {};
const meta = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, 'utf8')) : {};
const shardCache = {};
const descOf = j => {
  const n = shardOf(j.id);
  if (!shardCache[n]) { try { shardCache[n] = JSON.parse(fs.readFileSync(`${DESC_DIR}/${n}.json`, 'utf8')); } catch { shardCache[n] = {}; } }
  return shardCache[n][j.id] || '';
};
function shardOf(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 16; }
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const rank = j => j.countryCode === 'EG' ? 0 : (GULF.includes(j.countryCode) ? 1 : (j.relocation ? 2 : (j.remote === 'remote' ? 3 : 4)));

const todo = jobs
  .filter(j => j.hasDesc && (j.descLen || 0) > 200)
  .sort((a, b) => rank(a) - rank(b) || ((a.postedDays ?? 999) - (b.postedDays ?? 999)))
  .filter(j => { const d = descOf(j); if (d.length < 200) return false; const h = hash(d); if (sums[j.id] && (!meta[j.id] || meta[j.id] === h)) return false; return true; })
  .slice(0, LIMIT);

console.log('to generate:', todo.length);

const prompt = (j, desc) => `أنت بتشرح وظيفة لمصري بيدور على شغل، بالعامية المصرية.

اكتب ملخص من ٥ لـ٧ سطور بالظبط بالشكل ده:
الوظيفة: سطر واحد يقول بيعمل إيه.
الشركة: سطر واحد تقول بتعمل إيه (لو مكتوب).
المتطلبات: أهم ٢-٣ حاجات مطلوبة.
الخبرة: كام سنة أو أي مستوى مكتوب، ولو مش مكتوب قول "مش محدد في الوصف".

قواعد صارمة:
- ممنوع تخترع أي حاجة مش في النص. لو حاجة مش موجودة اكتب "مش مذكورة".
- ممنوع نصايح أو كلام تحفيزي.
- عربي عامي مصري بسيط، وإنجليزي بس لأسماء التقنيات.
- إجابة واحدة بس، من غير مقدمات ولا ماركداون.

المسمى: ${j.title}
الشركة: ${j.company}
الوصف:
${desc.slice(0, 6000)}`;

async function gen(j, desc, attempt = 0) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`;
  const body = { contents: [{ role: 'user', parts: [{ text: prompt(j, desc) }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 500 } };
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) });
    if (r.status === 429) noteLimit('gemini',{http:429,message:'rate limit / quota',stopped:false});
    if (r.status === 429 || r.status >= 500) { const t = await r.text(); const m = /retry in ([0-9.]+)s/.exec(t); const wait = m ? Math.ceil(parseFloat(m[1])*1000)+500 : 3000*(attempt+1); if (attempt < 5) { await new Promise(x => setTimeout(x, wait)); return gen(j, desc, attempt + 1); } return { err: 'rate' }; }
    if (!r.ok) { const t = await r.text(); return { err: 'http ' + r.status + ' ' + t.slice(0, 120) }; }
    const d = await r.json();
    const t = d?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    if (!t) return { err: 'empty' };
    return { s: t };
  } catch (e) { if (attempt < 2) { await new Promise(x => setTimeout(x, 1500)); return gen(j, desc, attempt + 1); } return { err: String(e.message || e) }; }
}

let done = 0, failed = 0, quota = false;
const queue = todo.slice();
async function worker() {
  while (queue.length && !quota) {
    if (RUNTIME_MS && Date.now() - startedAt > RUNTIME_MS) break;
    await pace();
    const j = queue.shift();
    const desc = descOf(j);
    const r = await gen(j, desc);
    if (r.s) { sums[j.id] = r.s; meta[j.id] = hash(desc); done++; }
    else { failed++; if (/quota|429|rate/i.test(r.err || '')) { quota = true; } if (failed <= 3) console.error('fail', j.id, r.err); }
    if (done % 5 === 0 && done) { flush(); console.log('progress', done); }
  }
}
function flush() {
  fs.writeFileSync(SUM, JSON.stringify(sums));
  fs.writeFileSync(META, JSON.stringify(meta));
}
await Promise.all(Array.from({ length: CONC }, worker));
flush();
const egCovered = jobs.filter(j => j.countryCode === 'EG' && sums[j.id]).length;
const gulfCovered = jobs.filter(j => GULF.includes(j.countryCode) && sums[j.id]).length;
noteRequests('gemini',__calls); rebuildLimits();
console.log(JSON.stringify({ generated: done, failed, quotaHit: quota, totalSummaries: Object.keys(sums).length, jobs: jobs.length, egyptCovered: egCovered, gulfCovered }));
