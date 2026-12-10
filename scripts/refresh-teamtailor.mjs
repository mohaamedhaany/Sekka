// Teamtailor: jobs.json عبارة عن JSON Feed قياسي (items[].content_html). طلب واحد لكل بورد.
import fs from 'node:fs';
const DATA='data/jobs.json', BOARDS='data/teamtailor-boards.json';
const UA={'user-agent':'sekka-index/1.0','accept':'application/json'};
const clean=s=>String(s||'')
  .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<br\s*\/?>/gi,'\n')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"').replace(/&#0?39;|&apos;/gi,"'").replace(/&[a-zA-Z]+;/g,' ')
  .replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
let boards=[]; try{ boards=JSON.parse(fs.readFileSync(BOARDS,'utf8')); }catch{}
if(process.env.TEAMTAILOR_BOARDS) boards=process.env.TEAMTAILOR_BOARDS.split(',').map(s=>s.trim()).filter(Boolean);
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const byId=new Map(jobs.map(j=>[j.id,j]));
const now=Date.now();
let added=0, updated=0, skipped=0, items=0; const perBoard={};
for(const slug of boards){
  let d; try{ const r=await fetch(`https://${slug}.teamtailor.com/jobs.json`,{headers:UA}); if(!r.ok){ perBoard[slug]='http '+r.status; continue; } d=await r.json(); }
  catch(e){ perBoard[slug]='err'; continue; }
  const list=(d&&d.items)||[]; perBoard[slug]=list.length; items+=list.length;
  for(const it of list){
    const body=clean(it.content_html||it.summary||'');
    const blob=(it.title||'')+' '+body.slice(0,400)+' '+(it._jobposting?.jobLocation?.address?.addressLocality||'');
    const eg=/egypt|cairo|giza|alexandria|maadi|new cairo|6th of october|smart village/i.test(blob);
    if(!eg){ skipped++; continue; }
    const city=(it._jobposting&&it._jobposting.jobLocation&&it._jobposting.jobLocation.address&&(it._jobposting.jobLocation.address.addressLocality||it._jobposting.jobLocation.address.addressRegion))||'';
    const pub=it.date_published?new Date(it.date_published):null;
    const rec={id:'teamtailor-'+slug+'-'+it.id, source:'teamtailor', sourceLabel:'Teamtailor',
      company:(d.title||slug), title:it.title||'', city, country:'Egypt', countryCode:'EG', countryLabel:'مصر',
      remote:/remote|anywhere/i.test(blob.slice(0,200))?'remote':'', employment:'', level:null,
      postedAt:pub?pub.toISOString().slice(0,10):null, postedDays:pub?Math.max(0,Math.floor((now-pub.getTime())/86400000)):null,
      status:'open', url:it.url||'', tags:[], track:null, trackLabel:null, skills:[],
      salary:null, salaryNum:null, salaryCur:null, salaryPer:null,
      snippet:body.slice(0,200), desc:body, descLen:body.length, hasDesc:body.length>=600, kind:null, relocation:false};
    if(!rec.title||!rec.url) continue;
    const prev=byId.get(rec.id);
    if(prev){ byId.set(rec.id,{...prev,...rec,level:prev.level||null,arTitle:prev.arTitle,reqs:prev.reqs}); updated++; }
    else { byId.set(rec.id,rec); added++; }
  }
}
fs.writeFileSync(DATA,JSON.stringify([...byId.values()]));
console.log(JSON.stringify({boards:boards.length,items,added,updated,skippedNonEG:skipped,perBoard,total:byId.size}));
