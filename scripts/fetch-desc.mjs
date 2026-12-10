// يجيب الوصف الكامل من API المصدر نفسه (مش سكرابينج HTML) ويخزنه في data/desc/*.json
// الأولوية: مصر → فرص السفر → الخليج → الباقي. حد أقصى لكل تشغيل عن طريق LIMIT.
import fs from 'node:fs';
const DATA='data/jobs.json', DESC_DIR='data/desc';
const LIMIT=Number(process.env.DESC_LIMIT||300);
const UA={'user-agent':'sekka-index/1.0'};
const GULF=['SA','AE','QA','KW','BH','OM'];
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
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
async function bulkArbeitnow(){
  const d=await get('https://www.arbeitnow.com/api/job-board-api');
  let n=0; for(const x of (d.data||[])){ const id='arbeitnow-'+x.slug; if(bySrc.arbeitnow&&bySrc.arbeitnow.some(j=>j.id===id)) n+=save(id,clean(x.description)); }
  report.arbeitnow=n; filled+=n;
}
async function bulkRemoteOK(){
  const d=await get('https://remoteok.com/api');
  let n=0; for(const x of d){ if(!x||!x.id) continue; const id='remoteok-'+x.id; if(bySrc.remoteok&&bySrc.remoteok.some(j=>j.id===id)) n+=save(id,clean(x.description)); }
  report.remoteok=n; filled+=n;
}
async function bulkJobicy(){
  const d=await get('https://jobicy.com/api/v2/remote-jobs?count=50');
  let n=0; for(const x of (d.jobs||[])){ const id='jobicy-'+x.id; if(bySrc.jobicy&&bySrc.jobicy.some(j=>j.id===id)) n+=save(id,clean(x.jobDescription)); }
  report.jobicy=n; filled+=n;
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
  const m=/apply\.workable\.com\/([^/]+)\/j\/([A-Z0-9]+)/.exec(j.url||''); if(!m) return 0;
  const d=await get(`https://apply.workable.com/api/v1/accounts/${m[1]}/jobs/${m[2]}`);
  const txt=[d.description,d.requirements,d.benefits].filter(Boolean).join('\n\n');
  return save(j.id,clean(txt));
}
const HANDLERS={smartrecruiters:oneSmartRecruiters,greenhouse:oneGreenhouse,lever:oneLever,workable:oneWorkable};

let budget=LIMIT;
for(const [src,fn] of [['arbeitnow',bulkArbeitnow],['remoteok',bulkRemoteOK],['jobicy',bulkJobicy]]){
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
for(const j of jobs){ const L=lens[j.id]||0; j.hasDesc=L>250; j.descLen=L; }
fs.writeFileSync(DATA,JSON.stringify(jobs));
const withDesc=jobs.filter(j=>j.hasDesc).length;
const missing={}; for(const j of jobs) if(!j.hasDesc) missing[j.source]=(missing[j.source]||0)+1;
console.log(JSON.stringify({filled,withDesc,total:jobs.length,missing,report}));
