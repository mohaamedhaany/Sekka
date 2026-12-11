// Recruitee: طلب واحد لكل بورد بيرجّع الوصف الكامل. البوردات بتتقرأ من data/recruitee-boards.json
// (سلاجات الشركات اللي بنراقبها)، وبنسيب بس الوظايف المصرية لأن دي أولويتنا.
import fs from 'node:fs';
import { recordPull } from './pulls.mjs';
const DATA='data/jobs.json', BOARDS='data/recruitee-boards.json';
const UA={'user-agent':'sekka-index/1.0','accept':'application/json'};
const clean=s=>String(s||'')
  .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<br\s*\/?>/gi,'\n')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"').replace(/&#0?39;|&apos;/gi,"'").replace(/&[a-zA-Z]+;/g,' ')
  .replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
let boards=[]; try{ boards=JSON.parse(fs.readFileSync(BOARDS,'utf8')); }catch{ boards=[]; }
// طابور البوردات اللي لسه ما اتجربتش (بترجع 429): بناخد دفعة كل تشغيل ونحفظ الباقي في الريبو
const PEND='data/recruitee-pending.json';
let pending=[]; try{ pending=JSON.parse(fs.readFileSync(PEND,'utf8')); }catch{}
const PEND_BATCH=Number(process.env.RECRUITEE_PENDING_BATCH||60);
const batchPending=pending.slice(0,PEND_BATCH);
boards=[...new Set([...boards,...batchPending])];
if(process.env.RECRUITEE_BOARDS) boards=process.env.RECRUITEE_BOARDS.split(',').map(s=>s.trim()).filter(Boolean);
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const byId=new Map(jobs.map(j=>[j.id,j]));
const now=Date.now();
const pullStart=new Date().toISOString();
let added=0, updated=0, skipped=0, offers=0; const perBoard={};
const done=new Set(), throttled=new Set();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function grab(slug){
  for(let attempt=0;attempt<2;attempt++){
    try{
      const r=await fetch(`https://${slug}.recruitee.com/api/offers/`,{headers:UA});
      if(r.status===429){ await sleep(900*(attempt+1)); continue; }
      if(!r.ok){ perBoard[slug]='http '+r.status; done.add(slug); return null; }
      done.add(slug); return await r.json();
    }catch(e){ await sleep(400); }
  }
  throttled.add(slug); return null;
}
for(let i=0;i<boards.length;i+=2){
  const pair=boards.slice(i,i+2);
  const res=await Promise.all(pair.map(grab));
  await sleep(400);
  for(let k=0;k<pair.length;k++){ const slug=pair[k]; const d=res[k]; if(!d) continue;
  const list=(d&&d.offers)||[]; perBoard[slug]=list.length; offers+=list.length;
  for(const o of list){
    const cc=String(o.country_code||'').toUpperCase();
    const city=o.city||(o.location||'');
    const eg=cc==='EG'||/egypt|cairo|giza|alexandria|maadi|smart village|6th of october|new cairo/i.test(String(city)+' '+String(o.country||''));
    if(!eg){ skipped++; continue; }
    const desc=clean(o.description);
    const pub=o.published_at?new Date(o.published_at):null;
    const rec={id:'recruitee-'+slug+'-'+(o.id||o.guid||o.sharing_title), source:'recruitee', sourceLabel:'Recruitee',
      company:o.company_name||slug, title:(()=>{const c=[o.title,o.position,o.sharing_title,o.name].map(v=>String(v==null?'':v).trim()).filter(Boolean);return c.find(v=>/[A-Za-z\u0600-\u06FF]/.test(v))||'';})(), city, country:'Egypt', countryCode:'EG', countryLabel:'مصر',
      remote:o.remote?'remote':(o.hybrid?'hybrid':(o.on_site?'on_site':'')), employment:o.employment_type_code||'', level:null,
      postedAt:pub?pub.toISOString().slice(0,10):null, postedDays:pub?Math.max(0,Math.floor((now-pub.getTime())/86400000)):null,
      status:'open', url:o.careers_url||`https://${slug}.recruitee.com/o/${o.slug||''}`, tags:o.department?[o.department]:[],
      track:null, trackLabel:null, skills:[], salary:null, salaryNum:null, salaryCur:null, salaryPer:null,
      snippet:desc.slice(0,200), desc, descLen:desc.length, hasDesc:desc.length>=600, kind:null, relocation:false,
      lastSeenAt:new Date().toISOString()};
    if(!rec.title||!rec.company) continue;
    const prev=byId.get(rec.id);
    if(prev){ byId.set(rec.id,{...prev,...rec,level:prev.level||null,arTitle:prev.arTitle,reqs:prev.reqs}); updated++; }
    else { byId.set(rec.id,rec); added++; }
  }
  }
}
fs.writeFileSync(DATA,JSON.stringify([...byId.values()]));
const stillPending=pending.filter(s=>!done.has(s));
try{ fs.writeFileSync(PEND,JSON.stringify(stillPending)); }catch{}
perBoard.__pending_left=stillPending.length; perBoard.__throttled=throttled.size;
// سحب دفعة بس مش القائمة كلها: مبنعتبرهوش كامل، فالبوابة مش هتشيل وظايف المصدر ده
recordPull('recruitee',{startedAt:pullStart,complete:stillPending.length===0&&throttled.size===0,reason:stillPending.length?('queue '+stillPending.length+' left'):(throttled.size?('throttled '+throttled.size):null),count:offers});
console.log(JSON.stringify({boards:boards.length,offers,added,updated,skippedNonEG:skipped,perBoard,total:byId.size}));
