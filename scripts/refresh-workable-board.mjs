// مصدر Workable العام (jobs.workable.com/api/v1/jobs): بيدّي الوصف الكامل في نفس الرد، مسموح في robots.txt.
// بنجيب وظايف مصر أولاً بالترقيم pageToken، وبنحتفظ بالوصف والمتطلبات والمزايا.
import fs from 'node:fs';
import { recordPull } from './pulls.mjs';
const DATA='data/jobs.json';
const LIMIT=Number(process.env.WB_LIMIT||20), MAX_PAGES=Number(process.env.WB_PAGES||25);
const LOC=process.env.WB_LOCATION||'Egypt';
const UA={'user-agent':'sekka-index/1.0','accept':'application/json'};
const clean=s=>String(s||'')
  .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<br\s*\/?>/gi,'\n')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"').replace(/&#0?39;|&apos;/gi,"'").replace(/&[a-zA-Z]+;/g,' ')
  .replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const byId=new Map(jobs.map(j=>[j.id,j]));
const now=Date.now();
const pullStart=new Date().toISOString();
let pullComplete=false, pullReason=null;
let added=0, updated=0, pages=0, seen=0;
let token=null;
do{
  const u=new URL('https://jobs.workable.com/api/v1/jobs');
  u.searchParams.set('limit',String(LIMIT)); u.searchParams.set('location',LOC);
  if(token) u.searchParams.set('pageToken',token);
  const r=await fetch(u,{headers:UA}); if(!r.ok){ console.error('http',r.status); break; }
  const d=await r.json(); pages++; token=d.nextPageToken||null;
  for(const x of (d.jobs||[])){
    seen++;
    const desc=clean([x.description,x.requirementsSection,x.benefitsSection].filter(Boolean).join('\n\n'));
    const id='workable-'+x.id;
    const loc=(x.locations&&x.locations[0])||{};
    const city=loc.city||(x.location&&x.location.city)||'';
    const created=x.created?new Date(x.created):null;
    const postedDays=created?Math.max(0,Math.floor((now-created.getTime())/86400000)):null;
    const rec={
      id, source:'workable', sourceLabel:'Workable',
      company:(x.company&&(x.company.name||x.company.title))||'', title:x.title||'',
      city, country:'Egypt', countryCode:'EG', countryLabel:'مصر',
      remote:x.workplace==='remote'?'remote':(x.workplace||''),
      employment:x.employmentType||'', level:null,
      postedAt:created?created.toISOString().slice(0,10):null, postedDays,
      status:'open', url:x.url||'', tags:(x.department?[x.department]:[]),
      track:null, trackLabel:null, skills:[], salary:null, salaryNum:null, salaryCur:null, salaryPer:null,
      snippet:desc.slice(0,200), desc, descLen:desc.length, hasDesc:desc.length>=600, kind:null, relocation:false,
      lastSeenAt:new Date().toISOString()
    };
    if(!rec.title||!rec.company||!rec.url) continue;
    const prev=byId.get(id);
    if(prev){ byId.set(id,{...prev,...rec,level:prev.level||null,arTitle:prev.arTitle,reqs:prev.reqs}); updated++; }
    else { byId.set(id,rec); added++; }
  }
  if(!token){ pullComplete=true; break; }
  if(pages>=MAX_PAGES){ pullReason='page cap '+MAX_PAGES; break; }
}while(true);
fs.writeFileSync(DATA,JSON.stringify([...byId.values()]));
recordPull('workable',{startedAt:pullStart,complete:pullComplete,reason:pullReason,count:seen});
console.log(JSON.stringify({pages,seen,added,updated,total:byId.size,nextPageToken:token?'yes':'no'}));
