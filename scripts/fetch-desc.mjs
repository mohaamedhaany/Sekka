// يجيب الوصف الكامل من API المصدر نفسه (مش سكرابينج HTML) ويخزنه في data/desc/*.json
// الأولوية: مصر → فرص السفر → الخليج → الباقي. حد أقصى لكل تشغيل عن طريق LIMIT.
import fs from 'node:fs';
const DATA='data/jobs.json', DESC_DIR='data/desc';
const LIMIT=Number(process.env.DESC_LIMIT||300);
const UA={'user-agent':'sekka-index/1.0'};
const GULF=['SA','AE','QA','KW','BH','OM'];
let jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
let pending=[]; try{ pending=JSON.parse(fs.readFileSync('data/pending.json','utf8')); }catch{}
const inIndex=new Set(jobs.map(j=>j.id));
jobs=jobs.concat(pending.filter(j=>!inIndex.has(j.id)));
fs.mkdirSync(DESC_DIR,{recursive:true});
const shards={};
const shardOf=id=>{ let h=0; for(let i=0;i<id.length;i++) h=(h*31+id.charCodeAt(i))>>>0; return h%16; };
const shard=n=>{ if(!shards[n]){ try{ shards[n]=JSON.parse(fs.readFileSync(`${DESC_DIR}/${n}.json`,'utf8')); }catch{ shards[n]={}; } } return shards[n]; };
const clean=s=>String(s||'')
  .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<br\s*\/?>/gi,'\n')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"').replace(/&#0?39;|&apos;/gi,"'").replace(/&[a-zA-Z]+;/g,' ')
  .replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const has=id=>{ const d=shard(shardOf(id))[id]; return d&&d.length>250; };
const rank=j=>j.countryCode==='EG'?0:(j.relocation?1:(GULF.includes(j.countryCode)?2:3));
const need=jobs.filter(j=>!has(j.id)).sort((a,b)=>rank(a)-rank(b)||((a.postedDays??999)-(b.postedDays??999)));
const bySrc={}; for(const j of need) (bySrc[j.source]=bySrc[j.source]||[]).push(j);
const save=(id,txt)=>{ if(!txt||txt.length<150) return 0; shard(shardOf(id))[id]=txt.slice(0,6000); return 1; };
const get=async(u)=>{ const r=await fetch(u,{headers:UA}); if(!r.ok) throw new Error('http '+r.status); return r.json(); };
let filled=0; const report={};

// ---- bulk feeds (one request fills many jobs) ----
const norm=u=>String(u||'').split('?')[0].replace(/\/$/,'').toLowerCase();
const needSet=src=>new Set((bySrc[src]||[]).map(j=>norm(j.url)));
async function bulkArbeitnow(){
  const mine=needSet('arbeitnow'); let n=0;
  for(let page=1;page<=10;page++){
    let d; try{ d=await get(`https://www.arbeitnow.com/api/job-board-api?page=${page}`); }catch{ break; }
    const arr=d.data||[]; if(!arr.length) break;
    for(const x of arr){ const u=norm(x.url); const hit=(bySrc.arbeitnow||[]).find(j=>norm(j.url)===u); if(hit) n+=save(hit.id,clean(x.description)); }
    if(arr.length<100) break;
  }
  report.arbeitnow=n; filled+=n;
}
async function bulkRemoteOK(){
  let n=0; try{
    const d=await get('https://remoteok.com/api');
    for(const x of d){ if(!x||!x.id) continue; const hit=(bySrc.remoteok||[]).find(j=>norm(j.url).includes(String(x.id))); if(hit) n+=save(hit.id,clean(x.description)); }
  }catch(e){ report.remoteok_err=String(e.message||e); }
  report.remoteok=n; filled+=n;
}
async function bulkJobicy(){
  let n=0;
  for(const count of [50,100]){
    try{
      const d=await get(`https://jobicy.com/api/v2/remote-jobs?count=${count}`);
      for(const x of (d.jobs||[])){ const hit=(bySrc.jobicy||[]).find(j=>norm(j.url).includes(String(x.id))); if(hit) n+=save(hit.id,clean(x.jobDescription)); }
      if(n) break;
    }catch(e){ report.jobicy_err=String(e.message||e); }
  }
  report.jobicy=n; filled+=n;
}
// ⛔ Himalayas مقفول بقرار محمد (١١ ديسمبر ٢٠٢٦): صفحات الوظايف بترجع 403 لأي طلب مش من متصفح،
// والـAPI مابيدعّمش فلترة (أي باراميتر بيرجع نفس الـfeed: ١٢٠ ألف وظيفة، ٢٠ في الصفحة)،
// فمفيش طريقة نوصّل الوصف لوظيفة محددة. اللي كان بيعدّي كان صدفة من أول كل صفحة.
// يرجع إمتى: لو Himalayas فتحت قراءة الصفحات أو ضافت بحث/فلترة في الـAPI.
async function bulkHimalayas(){
  const mine=new Map((bySrc.himalayas||[]).map(j=>[norm(j.url),j])); let n=0;
  for(let offset=0;offset<2000;offset+=100){
    let d; try{ d=await get(`https://himalayas.app/jobs/api?limit=100&offset=${offset}`); }catch(e){ report.himalayas_err=String(e.message||e); break; }
    const arr=d.jobs||[]; if(!arr.length) break;
    for(const x of arr){ const hit=mine.get(norm(x.guid))||mine.get(norm(x.applicationLink)); if(hit) n+=save(hit.id,clean(x.description)); }
    if(!d.nextCursor&&arr.length<100) break;
    if(offset>=((d.totalCount||2000))) break;
  }
  report.himalayas=n; filled+=n;
}
// ---- per-job APIs ----
async function oneSmartRecruiters(j){
  const m=/jobs\.smartrecruiters\.com\/([^/]+)\/(\d+)/.exec(j.url||''); if(!m) return 0;
  const d=await get(`https://api.smartrecruiters.com/v1/companies/${m[1]}/postings/${m[2]}`);
  const s=d.jobAd&&d.jobAd.sections||{};
  const txt=[s.companyDescription&&s.companyDescription.text,s.jobDescription&&s.jobDescription.text,s.qualifications&&s.qualifications.text,s.additionalInformation&&s.additionalInformation.text].filter(Boolean).join('\n\n');
  return save(j.id,clean(txt));
}
async function oneGreenhouse(j){
  const m=/boards\.greenhouse\.io\/([^/]+)\/jobs\/(\d+)/.exec(j.url||'')||/gh_jid=(\d+)/.exec(j.url||'');
  const tok=/boards\.greenhouse\.io\/([^/]+)\//.exec(j.url||''); if(!tok||!m) return 0;
  const id=/\/(\d+)\?|gh_jid=(\d+)/.exec(j.url||''); const jid=(id&&(id[1]||id[2]))||'';
  if(!jid) return 0;
  const d=await get(`https://boards-api.greenhouse.io/v1/boards/${tok[1]}/jobs/${jid}`);
  const html=decodeURIComponent((d.content||'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'"));
  return save(j.id,clean(html));
}
async function oneLever(j){
  const m=/jobs\.lever\.co\/([^/]+)\/([0-9a-f-]{36})/.exec(j.url||''); if(!m) return 0;
  const d=await get(`https://api.lever.co/v0/postings/${m[1]}/${m[2]}`);
  const txt=[d.descriptionPlain,d.additionalPlain,...(d.lists||[]).map(l=>l.text+' \n '+clean(l.content))].filter(Boolean).join('\n\n');
  return save(j.id,clean(txt));
}
async function oneWorkable(j){
  const m=/apply\.workable\.com\/([^/]+)\/j\/([A-Z0-9]+)/.exec(j.url||'');
  let acct=m&&m[1], code=m&&m[2];
  if(!acct){
    // روابط قصيرة apply.workable.com/j/XXXX ملهاش اسم حساب — الـredirect بيقول اسمه
    const sh=/apply\.workable\.com\/j\/([A-Z0-9]+)/.exec(j.url||''); if(!sh) return 0;
    code=sh[1];
    try{ const r=await fetch('https://apply.workable.com/j/'+code,{headers:UA,redirect:'manual'}); const loc=r.headers.get('location')||''; const mm=/(?:https:\/\/apply\.workable\.com)?\/([^/]+)\/j\//.exec(loc); acct=mm&&mm[1]; }catch(e){ return 0; }
    if(!acct) return 0;
  }
  const d=await get(`https://apply.workable.com/api/v1/accounts/${acct}/jobs/${code}`);
  const txt=[d.description,d.requirements,d.benefits].filter(Boolean).join('\n\n');
  return save(j.id,clean(txt));
}
const HANDLERS={smartrecruiters:oneSmartRecruiters,greenhouse:oneGreenhouse,lever:oneLever,workable:oneWorkable};

let budget=LIMIT;
for(const [src,fn] of [['arbeitnow',bulkArbeitnow],['remoteok',bulkRemoteOK],['jobicy',bulkJobicy],['himalayas',bulkHimalayas]]){
  if(!bySrc[src]||!bySrc[src].length) continue;
  try{ await fn(); }catch(e){ report[src+'_err']=String(e.message).slice(0,60); }
}
for(const [src,h] of Object.entries(HANDLERS)){
  const list=bySrc[src]||[];
  report[src+'_pending']=list.length;
  for(const j of list){
    if(budget<=0) break;
    try{ const n=await h(j); if(n){ filled++; budget--; } }catch(e){ report[src+'_err']=String(e.message).slice(0,60); }
  }
}
for(const n of Object.keys(shards)) fs.writeFileSync(`${DESC_DIR}/${n}.json`,JSON.stringify(shards[n]));
// حدّث hasDesc/descLen في jobs.json
const lens={};
for(const n of Object.keys(shards)) for(const [id,t] of Object.entries(shards[n])) lens[id]=t.length;
for(const j of jobs){ const L=lens[j.id]||0; j.hasDesc=L>=600; j.descLen=L; }
const rich=jobs.filter(j=>inIndex.has(j.id)||((j.descLen||0)>=600&&!(j.postedDays>45)));
const stillPending=jobs.filter(j=>!inIndex.has(j.id)&&!((j.descLen||0)>=600&&!(j.postedDays>45)));
fs.writeFileSync(DATA,JSON.stringify(rich));
try{ fs.writeFileSync('data/pending.json',JSON.stringify(stillPending)); }catch{}
const withDesc=jobs.filter(j=>j.hasDesc).length;
const missing={}; for(const j of jobs) if(!j.hasDesc) missing[j.source]=(missing[j.source]||0)+1;
console.log(JSON.stringify({filled,withDesc,total:jobs.length,missing,report}));
