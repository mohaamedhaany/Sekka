// مصدر Workable العام (jobs.workable.com/api/v1/jobs): بيدّي الوصف الكامل في نفس الرد، مسموح في robots.txt.
// بنجيب وظايف مصر أولاً بالترقيم pageToken، وبنحتفظ بالوصف والمتطلبات والمزايا.
import fs from 'node:fs';
import { recordPull } from './pulls.mjs';
import { makeWbFetch, pageIsOld, cutoffIso } from './wb-fetch.mjs';
const DATA='data/jobs.json';
const LIMIT=Number(process.env.WB_LIMIT||20), MAX_PAGES=Number(process.env.WB_PAGES||40);
const LOC=process.env.WB_LOCATION||'Egypt';
// وقفة بعد كام صفحة قديمة ورا بعض: ١١٣ صفحة مصرية، أغلبها أقدم من ٤٥ يوم ومش بتعدّي البوابة
const AGE_DAYS=Number(process.env.WB_MAX_AGE||45), AGE_SLACK=Number(process.env.WB_AGE_SLACK||3);
const CUT=cutoffIso(AGE_DAYS);
const wb=makeWbFetch();
const clean=s=>String(s||'')
  .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<br\s*\/?>/gi,'\n')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"').replace(/&#0?39;|&apos;/gi,"'").replace(/&[a-zA-Z]+;/g,' ')
  .replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const byId=new Map(jobs.map(j=>[j.id,j]));
const now=Date.now();
const pullStart=new Date().toISOString();
let pullComplete=false, pullReason=null, oldStreak=0;
let added=0, updated=0, pages=0, seen=0;
// المزوّد بيرفض بعد ~١٠-١٤ طلب من IP السيرفر (retry-after: 0 يعني "شيل إيدك").
// عشان كده السحب مقسوم: كل نوبة بتجيب أول كام صفحة (الجديد) وبعدين تكمّل من مكان ما وقفت
// في النوبة اللي قبلها، والمكان محفوظ في data/pullstate.json.
const HEAD_PAGES=Number(process.env.WB_HEAD||3), DEEP_PAGES=Number(process.env.WB_DEEP||3);
const STATE='data/pullstate.json';
let st={}; try{ st=JSON.parse(fs.readFileSync(STATE,'utf8')); }catch{}
const savedDeep=st.workable&&st.workable.deepToken||null;

async function walk(startToken, maxPages, {ageStop=false}={}){
  let token=startToken, n=0;
  while(n<maxPages){
    const u=new URL('https://jobs.workable.com/api/v1/jobs');
    u.searchParams.set('limit',String(LIMIT)); u.searchParams.set('location',LOC);
    if(token) u.searchParams.set('pageToken',token);
    const d=await wb.getJson(u.toString());
    if(!d||!Array.isArray(d.jobs)) return {token, ended:false, stopped:true};
    n++; pages++; token=d.nextPageToken||null;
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
    if(!token) return {token:null, ended:true, stopped:false};
    if(ageStop){
      if(pageIsOld((d.jobs||[]).map(x=>x.created),CUT)) oldStreak++; else oldStreak=0;
      if(oldStreak>=AGE_SLACK) return {token:null, ended:true, stopped:false, aged:true};
    }
    if(wb.tripped()) return {token, ended:false, stopped:true};
  }
  return {token, ended:false, stopped:false};
}

// ١) الجديد دايماً: أول كام صفحة من الأول
const head=await walk(null, HEAD_PAGES);
if(head.stopped) pullReason='المزوّد رفض الطلبات (cooldown)';
// ٢) بعدين نكمّل من مكان ما وقفنا آخر نوبة، ونحفظ المكان الجديد
let deep={token:null,ended:true,stopped:false};
if(!wb.tripped()) deep=await walk(savedDeep, DEEP_PAGES, {ageStop:true});
if(deep.stopped) pullReason=pullReason||'المزوّد رفض الطلبات (cooldown)';
if(deep.aged) pullReason='وقفة: صفحات أقدم من '+AGE_DAYS+' يوم';
// «كامل» معناها إننا شفنا القائمة كلها في النوبة دي. النوبة بتشوف ٣ صفحات من الأول + ٣ من
// مكان ما وقفنا، فمش كاملة إلا لو القائمة نفسها خلصت في سحب الأول (head.ended).
// (لما كانت بتتسجّل كاملة مع وقفة العمر، البوابة شالت ٦٦٩ وظيفة مصرية ظهرت «مختفية».)
pullComplete = !head.stopped && head.ended;
st.workable={...(st.workable||{}), deepToken: deep.ended?null:deep.token, at:new Date().toISOString()};
fs.writeFileSync(STATE,JSON.stringify(st));
fs.writeFileSync(DATA,JSON.stringify([...byId.values()]));
wb.flush();
recordPull('workable',{startedAt:pullStart,complete:pullComplete,reason:pullReason,count:seen,requests:wb.count(),limitHits:wb.limits()});
console.log(JSON.stringify({pages,seen,added,updated,total:byId.size,requests:wb.count(),limitHits:wb.limits(),complete:pullComplete,reason:pullReason,headPages:head.pages??null,deepEnded:deep.ended,savedDeep:!!savedDeep,nextDeep:deep.ended?null:!!deep.token}));
