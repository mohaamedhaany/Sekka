// Egypt + Gulf jobs straight from Workable's public jobs API (jobs.workable.com).
// Employer-hosted postings with full descriptions, requirements and benefits.
// Merges into data/jobs.json (same merge rules as discover.mjs). Safe to re-run.
import fs from 'node:fs';
import { makeWbFetch, pageIsOld, cutoffIso } from './wb-fetch.mjs';
import { resolve } from './countries.mjs';

const DATA = 'data/jobs.json';
const DESC_DIR = 'data/desc';
const NOW = new Date();
const PAGES_CAP = Number(process.env.PAGES_CAP || 999);
// سحب مصر العميق بقى في refresh-workable-board؛ هنا بس نظرة خفيفة على الخليج.
// المزوّد بيرفض بعد ~١٠-١٤ طلب من IP السيرفر، فالدول بتتناوب بين النوبات بدل ما كل نوبة
// تلف على الـ٨ كلهم وتضرب cooldown في النص.
// ميزانية الـIP في النوبة ~١٠ طلبات، وسحب مصر بياخد ٦ منها. فالدول بتاخد ٢ بس،
// وبتتناوب على ٤ نوبات في اليوم عشان كل دولة تتغطى مرة كل يوم.
const SLOT = Math.floor(new Date().getUTCHours() / 6) % 4;
const PLANS = [
  [['Saudi Arabia', 2], ['United Arab Emirates', 2]],
  [['Qatar', 1], ['Kuwait', 1], ['Bahrain', 1], ['Oman', 1]],
  [['Saudi Arabia', 2], ['Qatar', 1], ['Kuwait', 1]],
  [['United Arab Emirates', 2], ['Jordan', 1], ['Oman', 1]]
];
const COUNTRIES = PLANS[SLOT];
const AGE_DAYS = Number(process.env.WB_MAX_AGE || 45), AGE_SLACK = Number(process.env.WB_AGE_SLACK || 2);
const CUT = cutoffIso(AGE_DAYS);
const wb = makeWbFetch();

const SK = [['React',/\breact(\.js|js)?\b/i],['Next.js',/next\.?js/i],['TypeScript',/typescript/i],['JavaScript',/javascript/i],['Node.js',/node\.?js/i],['Vue',/\bvue\b/i],['Angular',/angular/i],['.NET',/\.net\b/i],['C#',/c#/i],['Java',/\bjava\b/i],['Spring',/spring/i],['Python',/\bpython\b/i],['Django',/django/i],['PHP',/\bphp\b/i],['Laravel',/laravel/i],['Golang',/\bgolang\b/i],['Kotlin',/kotlin/i],['Swift',/\bswift\b/i],['Flutter',/flutter/i],['React Native',/react native/i],['Android',/android/i],['iOS',/\bios\b/i],['SQL',/\bsql\b/i],['PostgreSQL',/postgres/i],['MongoDB',/mongo/i],['Redis',/redis/i],['Docker',/docker/i],['Kubernetes',/kubernetes|k8s/i],['AWS',/\baws\b/i],['Azure',/\bazure\b/i],['GCP',/\bgcp\b|google cloud/i],['CI/CD',/ci\/cd|jenkins|github actions/i],['Git',/\bgit\b/i],['Linux',/linux/i],['Terraform',/terraform/i],['REST APIs',/rest(ful)? api/i],['GraphQL',/graphql/i],['Microservices',/microservice/i],['Kafka',/kafka/i],['HTML/CSS',/html|css/i],['Tailwind',/tailwind/i],['Figma',/figma/i],['UI/UX',/ui\/ux|\bux\b/i],['SEO',/\bseo\b/i],['Google Ads',/google ads|adwords|google analytics/i],['Meta Ads',/facebook ads|meta ads/i],['Content Marketing',/content marketing|copywrit/i],['Social Media',/social media/i],['CRM',/\bcrm\b|salesforce|hubspot/i],['Excel',/excel/i],['Power BI',/power bi/i],['Tableau',/tableau/i],['Data Analysis',/data analy|analytics/i],['Machine Learning',/machine learning/i],['NLP',/\bnlp\b/i],['Jira',/jira/i],['Agile/Scrum',/agile|scrum/i],['Testing',/unit test|automation|selenium|cypress|jest|\bqa\b/i],['Security',/security|infosec/i],['Accounting',/accounting|bookkeep|payable|receivable/i],['Audit',/audit/i],['Financial Reporting',/financial report|financial statement/i],['SAP',/\bsap\b/i],['Odoo',/odoo/i],['Recruitment',/recruit|talent acquisition/i],['Payroll',/payroll/i],['Sales',/\bsales\b|business development|account manager/i],['Customer Service',/customer service|customer support|call center/i],['Operations',/operations|logistics|supply chain|warehouse|procurement/i],['Project Management',/project manage/i],['AutoCAD',/autocad/i],['Civil/Structural',/civil|structural/i],['Mechanical',/mechanical/i],['Electrical',/electrical/i],['Fintech',/fintech|banking|payments?/i]];
const TW = {software:/developer|software|engineer|programmer|frontend|backend|full ?stack|devops|\bsre\b|mobile|android|\bios\b|flutter|\bqa\b|tester|\.net|java\b|php|python|react|node|golang|api|cloud|platform|infrastructure|security/i,data:/data analyst|data scien|business intelligence|analytics|machine learning|\bai\b|database/i,design:/designer|design\b|ui\/ux|graphic|motion|visual/i,marketing:/marketing|seo|social media|content|digital|brand|growth|media buyer/i,sales:/sales|business development|account manager|telesales|partnerships/i,support:/customer service|customer support|call center|technical support|customer success/i,finance:/accountant|finance|financial|audit|\btax\b|treasury|payroll|fp&a/i,hr:/human resources|\bhr\b|recruit|talent|people/i,operations:/operations|logistics|supply chain|warehouse|procurement|production|planner/i,engineering:/civil|mechanical|electrical|structural|architect|site engineer|hvac|maintenance/i};
const TAR = {software:'هندسة البرمجيات',data:'البيانات والذكاء الاصطناعي',design:'التصميم',marketing:'التسويق',sales:'المبيعات',support:'دعم العملاء',finance:'المالية والمحاسبة',hr:'الموارد البشرية',operations:'التشغيل واللوجستيات',engineering:'الهندسة',other:'وظائف أخرى'};
const trackOf = t => { let best='other',bs=0; for(const k of Object.keys(TW)){ if(TW[k].test(t)){ const s=(t.match(new RegExp(TW[k].source,'gi'))||[]).length; if(s>bs){bs=s;best=k;} } } return best; };
const skillsOf = t => SK.filter(([,re])=>re.test(t)).map(([n])=>n);
const levelOf = t => { const s=t.toLowerCase(); if(/\b(principal|head of|director|vp|chief|cto|lead|staff)\b/.test(s)) return 'lead'; if(/\b(senior|sr\.?)\b/.test(s)) return 'senior'; if(/\b(junior|jr\.?|intern|trainee|fresh|graduate|entry)\b/.test(s)) return 'entry'; return 'mid'; };
const text = h => String(h||'').replace(/<\/(p|div|li|h[1-6]|tr)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#0?39;|&apos;/gi,"'").replace(/&[a-zA-Z]+;/g,' ').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();

async function get(url) {
  return wb.getJson(url);
}

const found = [];
for (const [country, maxPages] of COUNTRIES) {
  if (wb.tripped()) break;
  let token = null, page = 0, got = 0, oldStreak = 0;
  while (page < Math.min(maxPages, PAGES_CAP)) {
    const url = 'https://jobs.workable.com/api/v1/jobs?limit=20&location=' + encodeURIComponent(country) + (token ? '&pageToken=' + encodeURIComponent(token) : '');
    const d = await get(url);
    if (!d || !Array.isArray(d.jobs) || !d.jobs.length) break;
    page++;
    for (const j of d.jobs) {
      const loc = j.location || {};
      const place = [loc.city, loc.subregion, loc.countryName].filter(Boolean).join(', ');
      const c = resolve(place) || resolve(loc.countryName || '');
      if (!c) continue;
      const desc = text([j.description, j.requirementsSection, j.benefitsSection].filter(Boolean).join('\n'));
      const title = (j.title || '').trim();
      if (!title || !j.url) continue;
      const co = (j.company && j.company.title) || '';
      if (!co) continue;
      const pd = j.created ? new Date(j.created) : null;
      const days = pd ? Math.max(0, Math.round((NOW - pd) / 86400000)) : null;
      found.push({
        id: 'workable-' + j.id, source: 'workable', sourceLabel: 'Workable', company: co, title,
        city: (loc.city || '').trim().slice(0, 40) || (loc.countryName || 'Remote'),
        country: c.code, countryCode: c.code, countryLabel: c.label, flag: c.flag,
        remote: j.workplace === 'remote' ? 'remote' : (j.workplace === 'hybrid' ? 'hybrid' : 'onsite'),
        employment: j.employmentType || '', level: levelOf(title),
        postedAt: pd ? pd.toISOString().slice(0, 10) : null, postedDays: days,
        status: days === null ? 'unknown' : days <= 21 ? 'open' : 'old',
        url: j.url, tags: [j.department].filter(Boolean),
        track: trackOf(title + ' ' + desc.slice(0, 1500)), trackLabel: '', skills: skillsOf(title + ' ' + desc.slice(0, 3000)),
        salary: null, snippet: desc.slice(0, 200), desc: desc.slice(0, 6000),
        relocation: /visa sponsorship|we sponsor|work permit|relocation (package|support|assistance|bonus)/i.test(desc),
        contract: /contract|temporary|freelance|part.?time/i.test(j.employmentType || '')
      });
      got++;
    }
    token = d.nextPageToken || null;
    if (pageIsOld(d.jobs.map(x => x.created), CUT)) oldStreak++; else oldStreak = 0;
    if (oldStreak >= AGE_SLACK) break;
    if (!token) break;
  }
  console.log(country, 'pages', page, 'jobs', got);
}

const jobs = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const byId = new Map(jobs.map(j => [j.id, j]));
const byUrl = new Map(jobs.map(j => [(j.url || '').split('?')[0], j.id]));
const key = j => (j.title + '|' + j.company + '|' + (j.city || '')).toLowerCase().replace(/\s+/g, ' ');
const byKey = new Map(jobs.map(j => [key(j), j.id]));
let added = 0, updated = 0;
for (const rec of found) {
  rec.trackLabel = TAR[rec.track] || TAR.other;
  if (!rec.title || !rec.url) continue;
  const u = rec.url.split('?')[0];
  if (byUrl.has(u)) { byId.set(byUrl.get(u), { ...byId.get(byUrl.get(u)), ...rec, id: byUrl.get(u) }); updated++; continue; }
  const k = key(rec);
  if (byKey.has(k)) { updated++; continue; }
  if (byId.has(rec.id)) { byId.set(rec.id, rec); updated++; }
  else { byId.set(rec.id, rec); byUrl.set(u, rec.id); byKey.set(k, rec.id); added++; }
}
const final = [...byId.values()];
// move long descriptions into the 16 desc shards; keep the listing light
const shardOf = id => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 16; };
const shards = Array.from({ length: 16 }, () => ({}));
fs.mkdirSync(DESC_DIR, { recursive: true });
for (let i = 0; i < 16; i++) { try { shards[i] = JSON.parse(fs.readFileSync(`${DESC_DIR}/${i}.json`, 'utf8')); } catch {} }
for (const j of final) {
  if (j.desc) {
    shards[shardOf(j.id)][j.id] = String(j.desc).slice(0, 6000);
    j.hasDesc = true; j.descLen = String(j.desc).length;
    if (!j.snippet) j.snippet = String(j.desc).slice(0, 200);
  }
  delete j.desc;
}
shards.forEach((s, i) => fs.writeFileSync(`${DESC_DIR}/${i}.json`, JSON.stringify(s)));
wb.flush();
fs.writeFileSync(DATA, JSON.stringify(final));
const eg = final.filter(j => j.countryCode === 'EG').length;
const gulf = final.filter(j => ['SA','AE','QA','KW','BH','OM'].includes(j.countryCode)).length;
console.log(JSON.stringify({ requests: wb.count(), limitHits: wb.limits(), fetched: found.length, added, updated, total: final.length, egypt: eg, gulf }));
