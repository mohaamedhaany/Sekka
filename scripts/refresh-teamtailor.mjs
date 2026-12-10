// Teamtailor: jobs.json عبارة عن JSON Feed قياسي (items[].content_html). طلب واحد لكل بورد.
import fs from 'node:fs';
import { recordPull } from './pulls.mjs';
const DATA='data/jobs.json', BOARDS='data/teamtailor-boards.json';
const UA={'user-agent':'sekka-index/1.0','accept':'application/json'};
const clean=s=>String(s||'')
  .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<br\s*\/?>/gi,'\n')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"').replace(/&#0?39;|&apos;/gi,"'").replace(/&[a-zA-Z]+;/g,' ')
  .replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
let boards=[]; try{ boards=JSON.parse(fs.readFileSync(BOARDS,'utf8')); }catch{}
// طابور البوردات: بناخد دفعة كل تشغيل ونسيب الباقي، فالمراقبة بتتوسع لوحدها مع كل تشغيل
const QUEUE='data/teamtailor-queue.json';
let queue=[]; try{ queue=JSON.parse(fs.readFileSync(QUEUE,'utf8')); }catch{}
const BATCH=Number(process.env.TT_BATCH||150);
const chunk=queue.slice(0,BATCH);
if(process.env.TEAMTAILOR_BOARDS) boards=process.env.TEAMTAILOR_BOARDS.split(',').map(s=>s.trim()).filter(Boolean);
else boards=[...new Set([...boards,...chunk])];
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const byId=new Map(jobs.map(j=>[j.id,j]));
const now=Date.now();
const pullStart=new Date().toISOString();
let added=0, updated=0, skipped=0, items=0; const perBoard={};
for(const slug of boards){
  let d; try{ const r=await fetch(`https://${slug}.teamtailor.com/jobs.json`,{headers:UA}); if(!r.ok){ perBoard[slug]='http '+r.status; continue; } d=await r.json(); }
  catch(e){ perBoard[slug]='err'; continue; }
  let list=(d&&d.items)||[]; let pages=1; let next=d&&d.next_url;
  while(next&&pages<6){
    let nd; try{ const rr=await fetch(next,{headers:UA}); if(!rr.ok) break; nd=await rr.json(); }catch{ break; }
    list=list.concat(nd.items||[]); next=nd.next_url; pages++;
  }
  perBoard[slug]=list.length; items+=list.length;
  for(const it of list){
    const body=clean(it.content_html||it.summary||'');
    const locs=(it._jobposting&&it._jobposting.jobLocation)||[];
    const locArr=Array.isArray(locs)?locs:[locs];
    const egLoc=locArr.find(l=>l&&l.address&&String(l.address.addressCountry||'').toUpperCase()==='EG');
    if(!egLoc){ skipped++; continue; }
    const city=(egLoc.address.addressLocality||'')||'';
    const pub=it.date_published?new Date(it.date_published):null;
    const rec={id:'teamtailor-'+slug+'-'+it.id, source:'teamtailor', sourceLabel:'Teamtailor',
      company:(d.title||slug), title:it.title||'', city, country:'Egypt', countryCode:'EG', countryLabel:'مصر',
      remote:/remote|anywhere/i.test((it.title||'')+' '+body.slice(0,200))?'remote':'', employment:'', level:null,
      postedAt:pub?pub.toISOString().slice(0,10):null, postedDays:pub?Math.max(0,Math.floor((now-pub.getTime())/86400000)):null,
      status:'open', url:it.url||'', tags:[], track:null, trackLabel:null, skills:[],
      salary:null, salaryNum:null, salaryCur:null, salaryPer:null,
      snippet:body.slice(0,200), desc:body, descLen:body.length, hasDesc:body.length>=600, kind:null, relocation:false,
      lastSeenAt:new Date().toISOString()};
    if(!rec.title||!rec.url) continue;
    const prev=byId.get(rec.id);
    if(prev){ byId.set(rec.id,{...prev,...rec,level:prev.level||null,arTitle:prev.arTitle,reqs:prev.reqs}); updated++; }
    else { byId.set(rec.id,rec); added++; }
  }
}
fs.writeFileSync(DATA,JSON.stringify([...byId.values()]));
const stillQueue=queue.filter(s=>!boards.includes(s));
try{ fs.writeFileSync(QUEUE,JSON.stringify(stillQueue)); }catch{}
perBoard.__queue_left=stillQueue.length;
recordPull('teamtailor',{startedAt:pullStart,complete:stillQueue.length===0,reason:stillQueue.length?('queue '+stillQueue.length+' left'):null,count:items});
console.log(JSON.stringify({boards:boards.length,items,added,updated,skippedNonEG:skipped,perBoard,total:byId.size}));
