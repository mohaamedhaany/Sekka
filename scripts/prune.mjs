// بوابة النشر: مفيش وظيفة تت نشر من غير وصف كامل (٦٠٠ حرف+) ومفيش حاجة أقدم من ٤٥ يوم.
// اللي بيتشال بيدخل data/pending.json عشان نحاول نجيب وصفه في التشغيل الجاي، ويرجع للفهرس لو بقى كامل.
import fs from 'node:fs';
const DATA='data/jobs.json', PENDING='data/pending.json', STATUS='data/status.json';
const MAX=Number(process.env.MAX_AGE_DAYS||45), MIN=Number(process.env.MIN_DESC||600);
// مصادر اتشالت لأن robots.txt بتاعها بيمنعنا (SmartRecruiters: Disallow: / لكل حد ما عدا LinkedInBot)
const BLOCKED=new Set((process.env.BLOCKED_SOURCES||'smartrecruiters').split(',').filter(Boolean));
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
let pending=[]; try{ pending=JSON.parse(fs.readFileSync(PENDING,'utf8')); }catch{}
const byId=new Map(pending.map(j=>[j.id,j]));
const keep=[]; const bySrc={}, thinBy={};
let droppedOld=0, droppedThin=0, droppedBlocked=0; const blockedBy={};
for(const j of jobs){
  if(BLOCKED.has(j.source)){ droppedBlocked++; blockedBy[j.source]=(blockedBy[j.source]||0)+1; byId.delete(j.id); continue; }
  const d=j.postedDays;
  if(d!==null&&d!==undefined&&d>MAX){ droppedOld++; bySrc[j.source]=(bySrc[j.source]||0)+1; byId.delete(j.id); continue; }
  if(!((j.descLen||0)>=MIN)){ droppedThin++; thinBy[j.source]=(thinBy[j.source]||0)+1; byId.set(j.id,j); continue; }
  byId.delete(j.id); keep.push(j);
}
// الوظايف اللي في الانتظار وبقت قديمة تتشال
const pend=[...byId.values()].filter(j=>!(j.postedDays>MAX));
fs.writeFileSync(DATA,JSON.stringify(keep));
fs.writeFileSync(PENDING,JSON.stringify(pend.slice(0,8000)));
let st={updatedAt:null,events:[],requests:{}}; try{ st=JSON.parse(fs.readFileSync(STATUS,'utf8')); }catch{}
const day=new Date().toISOString().slice(0,10);
const prev=(st.gate&&st.gate.date===day)?st.gate:null;
const addMaps=(a,b)=>{ const o={...(a||{})}; for(const [k,v] of Object.entries(b||{})) o[k]=(o[k]||0)+v; return o; };
st.gate={date:day,minDesc:MIN,maxAgeDays:MAX,published:keep.length,
  droppedOld:(prev?prev.droppedOld:0)+droppedOld,
  droppedBlocked:(prev?prev.droppedBlocked:0)+droppedBlocked,
  droppedBlockedBySource:addMaps(prev&&prev.droppedBlockedBySource,blockedBy),
  droppedThin:(prev?prev.droppedThin:0)+droppedThin,
  pending:pend.length,
  droppedOldBySource:addMaps(prev&&prev.droppedOldBySource,bySrc),
  droppedThinBySource:addMaps(prev&&prev.droppedThinBySource,thinBy)};
st.updatedAt=new Date().toISOString();
fs.writeFileSync(STATUS,JSON.stringify(st));
console.log(JSON.stringify({published:keep.length,droppedOld,droppedThin,droppedBlocked,pending:pend.length,thinBy,blockedBy}));
