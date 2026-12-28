// Build slim list shards + stats-rich meta.json for instant first paint.
import fs from 'node:fs';
import { rebuildLimits } from './limits.mjs';
import { cronFromWorkflow, slotsFromCron, nextSlotUtc } from './schedule.mjs';
const SRC='data/jobs.json';
const OUT='data';
const jobs=JSON.parse(fs.readFileSync(SRC,'utf8'));
const GULF=['SA','AE','KW','QA','BH','OM'];
const SEEN=`${OUT}/seen.json`;
let seen={}; try{ seen=JSON.parse(fs.readFileSync(SEEN,'utf8')); }catch{}
const meta0=(()=>{ try{ return JSON.parse(fs.readFileSync(`${OUT}/meta.json`,'utf8')); }catch{ return {}; } })();
const seedSec=Math.floor(new Date(meta0.generatedAt||Date.now()).getTime()/1000);
const liveIds=new Set(jobs.map(j=>j.id));
for(const id of Object.keys(seen)) if(!liveIds.has(id)) delete seen[id];
let brandNew=0;
for(const j of jobs){ if(!seen[j.id]){ seen[j.id]=seedSec; brandNew++; } }
fs.writeFileSync(SEEN, JSON.stringify(seen));
const KEEP=['id','source','sourceLabel','company','title','city','country','countryCode','countryLabel','remote','employment','level','postedAt','postedDays','status','url','tags','track','trackLabel','skills','salary','salaryNum','salaryEGPLo','salaryEGPHi','salaryCur','salaryPer','snippet','hasDesc','descLen','kind','relocation','arTitle','reqs','levelSrc'];
const rank=j=>j.countryCode==='EG'?0:(GULF.includes(j.countryCode)?1:(j.relocation?2:(j.remote==='remote'?3:4)));
const NOEXP_RE=/no experience|بدون خبرة|لا يشترط الخبرة|fresh grad|0-1 year|0–1 year|no prior experience|training provided|internship|تدريب/i;
const SENIOR_RE=/\b(senior|sr\.?|lead|principal|head of|director|manager)\b/i;
// لو فيه تصنيف من الموديل بنعتمد عليه، والكلمات بتبقى احتياطي بس
const isNoExp=j=>{
  if(j.level&&j.levelSrc==='ai') return String(j.level).toLowerCase()==='entry';
  const lv=String(j.level||'').toLowerCase();
  if(lv==='senior'||lv==='lead') return false;
  if(SENIOR_RE.test(String(j.title||''))) return false;
  if(['entry','junior','intern','fresh'].includes(lv)) return true;
  return NOEXP_RE.test((j.title||'')+' '+(j.snippet||'')+' '+((j.tags||[]).join(' ')));
};
// اسم المزوّد ممنوع يظهر للمستخدم: الشاردات بتحمل نوع المصدر بس.
const SRC_KIND={workable:'بورد الشركة',greenhouse:'بورد الشركة',lever:'بورد الشركة',ashby:'بورد الشركة',smartrecruiters:'بورد الشركة',teamtailor:'بورد الشركة',recruitee:'بورد الشركة',workday:'بورد الشركة',amazon:'بورد الشركة',jooble:'موقع وظايف',arbeitnow:'موقع وظايف',remoteok:'موقع وظايف',jobicy:'موقع وظايف',himalayas:'موقع وظايف',remotive:'موقع وظايف',workingnomads:'موقع وظايف'};
const slim=j=>{const o={fst:seen[j.id]};for(const k of KEEP){if(j[k]!==undefined&&j[k]!==null&&j[k]!=='')o[k]=k==='snippet'?String(j[k]).slice(0,260):j[k];}o.sourceLabel=SRC_KIND[j.source]||'مصدر تاني';if(isNoExp(j))o.noexp=1;return o;};
const idHash=s=>{ let h=2166136261; const x=String(s||''); for(let i=0;i<x.length;i++){ h^=x.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h; };
// الأحدث الأول، وبعدين فاصل محايد ثابت — مش طول الوصف ولا البلد
const sorted=jobs.slice().sort((a,b)=>((a.postedDays??9999)-(b.postedDays??9999))||(idHash(a.id)-idHash(b.id)));
const s0=sorted.slice(0,400).map(slim);
const s1=sorted.slice(400,3000).map(slim);
const s2=sorted.slice(3000).map(slim);
fs.writeFileSync(`${OUT}/list-0.json`,JSON.stringify(s0));
fs.writeFileSync(`${OUT}/list-1.json`,JSON.stringify(s1));
fs.writeFileSync(`${OUT}/list-2.json`,JSON.stringify(s2));
// small payload for the home page so its sections never wait on the full catalog
const pick = (list, n) => list.slice(0, n).map(slim);
const byNew = jobs.slice().sort((a,b)=>((a.postedDays??999)-(b.postedDays??999))||(idHash(a.id)-idHash(b.id)));
const home = {
  latest: pick(byNew, 6),
  travel: pick(jobs.filter(j=>j.relocation).sort((a,b)=>((a.postedDays??999)-(b.postedDays??999))||((b.descLen||0)-(a.descLen||0))), 4),
  egypt: pick(jobs.filter(j=>j.countryCode==='EG').sort((a,b)=>((a.postedDays??999)-(b.postedDays??999))||((b.descLen||0)-(a.descLen||0))), 4),
  gulf: pick(jobs.filter(j=>['SA','AE','QA','KW','BH','OM'].includes(j.countryCode)).sort((a,b)=>((a.postedDays??999)-(b.postedDays??999))||((b.descLen||0)-(a.descLen||0))), 4)
};
// «كنز النهاردة»: وظيفة واحدة مختارة باليوم — مرتب مُعلن + خبرة قليلة + حديثة + في مصر
const hash=(str)=>{let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0);};
const dateKey=new Date().toISOString().slice(0,10);
const goodCo=j=>j.company&&!/^(somewhere|confidential|unknown|n\/a|n\.a\.?|company|hiring company)$/i.test(String(j.company).trim())&&String(j.title||'').length>5;
const lowExp=j=>!j.level||['entry','junior','intern','mid','fresh'].includes(String(j.level).toLowerCase());
const tiers=[
  j=>goodCo(j)&&j.countryCode==='EG'&&j.salaryNum>0&&lowExp(j)&&(j.postedDays??99)<=2,
  j=>goodCo(j)&&j.countryCode==='EG'&&j.salaryNum>0&&lowExp(j)&&(j.postedDays??99)<=7,
  j=>goodCo(j)&&j.countryCode==='EG'&&lowExp(j)&&(j.postedDays??99)<=2,
  j=>goodCo(j)&&j.countryCode==='EG'&&(j.postedDays??99)<=7
];
let treasure=null;
for(const t of tiers){
  const c=jobs.filter(t);
  if(c.length){ c.sort((a,b)=>hash(dateKey+a.id)-hash(dateKey+b.id)); treasure=slim(c[0]); break; }
}
if(treasure) home.treasure=treasure;
fs.writeFileSync(`${OUT}/home.json`, JSON.stringify(home));
const old=JSON.parse(fs.readFileSync(`${OUT}/meta.json`,'utf8'));
const meta={...old,
  jobs:jobs.length,
  egypt:jobs.filter(j=>j.countryCode==='EG').length,
  gulf:jobs.filter(j=>GULF.includes(j.countryCode)).length,
  travel:jobs.filter(j=>j.relocation).length,
  sources:new Set(jobs.map(j=>j.source)).size,
  postedToday:jobs.filter(j=>j.postedDays!=null&&j.postedDays<=0).length,
  noexpEG:jobs.filter(j=>j.countryCode==='EG'&&isNoExp(j)).length,
  noexpAll:jobs.filter(isNoExp).length,
  shards:3};
// مواعيد التحديث من نفس الـcron اللي بيشغّل الـworkflow، والعدّاد في الصفحة بيقراها من هنا.
// ختم وقت بناء الفهرس هنا، مش عند سحب مصدر واحد: لو مصدر اتوقف أو خد rate limit
// الشريط ما يفضلش يقول وقت قديم والفهرس متحدّث.
meta.generatedAt=new Date().toISOString();
const slotsUtc=slotsFromCron(cronFromWorkflow());
meta.slotsUtc=slotsUtc;
meta.nextRunAt=nextSlotUtc(new Date(meta.generatedAt||Date.now()),slotsUtc).toISOString();
delete meta.slots;
fs.writeFileSync(`${OUT}/meta.json`,JSON.stringify(meta,null,1));
const kb=p=>Math.round(fs.statSync(`${OUT}/${p}`).size/1024);
console.log(JSON.stringify({brandNew,meta,sizes:{s0:kb('list-0.json'),s1:kb('list-1.json'),s2:kb('list-2.json'),jobs:kb('jobs.json')}}));
// «الباقي» في التصنيف بيتحسب على اللي اتنشر فعلاً بعد الفلترة، مش على jobs.json اللي قبل prune.
try{
  const aiShard=id=>{ let h=0; for(let i=0;i<id.length;i++) h=(h*31+id.charCodeAt(i))>>>0; return h%16; };
  const aCache={};
  const aRead=n=>{ if(!aCache[n]){ try{ aCache[n]=JSON.parse(fs.readFileSync(`${OUT}/ai/${n}.json`,'utf8')); }catch{ aCache[n]={}; } } return aCache[n]; };
  const remaining=jobs.filter(j=>(j.descLen||0)>=600&&!aRead(aiShard(j.id))[j.id]).length;
  const st=JSON.parse(fs.readFileSync(`${OUT}/status.json`,'utf8'));
  st.ai={...(st.ai||{}),remaining,computedAt:new Date().toISOString()};
  fs.writeFileSync(`${OUT}/status.json`,JSON.stringify(st));
}catch(e){}
rebuildLimits();
