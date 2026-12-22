// تشغيل البوابة: بتقرأ jobs.json + data/pulls.json، تطبّق gate.mjs، وتكتب النتيجة والأرقام.
import fs from 'node:fs';
import { applyGate } from './gate.mjs';
const DATA='data/jobs.json', PENDING='data/pending.json', STATUS='data/status.json', PULLS='data/pulls.json';
const MAX=Number(process.env.MAX_AGE_DAYS||45), MIN=Number(process.env.MIN_DESC||600);
const BLOCKED=(process.env.BLOCKED_SOURCES||'smartrecruiters').split(',').filter(Boolean);
// مصادر مقفولة في الباك لوج بس: المنشور منها بيفضل لحد ما يخلص عمره، والمعلّق بيتشال.
const PEND_BLOCKED=(process.env.PENDING_BLOCKED_SOURCES||'').split(',').filter(Boolean);
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
let pending=[]; try{ pending=JSON.parse(fs.readFileSync(PENDING,'utf8')); }catch{}
let pulls={}; try{ pulls=JSON.parse(fs.readFileSync(PULLS,'utf8')); }catch{}
const {keep,undated,dropped}=applyGate(jobs,{maxAge:MAX,minDesc:MIN,blocked:BLOCKED,pulls});
const byId=new Map(pending.map(j=>[j.id,j]));
for(const j of dropped.thin) byId.set(j.id,j);
for(const j of dropped.title||[]) byId.set(j.id,j);
for(const j of keep) byId.delete(j.id);
for(const j of dropped.old) byId.delete(j.id);
for(const j of dropped.gone) byId.delete(j.id);
for(const j of dropped.blocked) byId.delete(j.id);
const pend=[...byId.values()].filter(j=>!BLOCKED.includes(j.source)&&!PEND_BLOCKED.includes(j.source)&&(j.postedDays??0)<=MAX);
fs.writeFileSync(DATA,JSON.stringify(keep));
fs.writeFileSync(PENDING,JSON.stringify(pend.slice(0,8000)));
const cnt=list=>list.reduce((a,j)=>(a[j.source]=(a[j.source]||0)+1,a),{});
let st={updatedAt:null,events:[],requests:{}}; try{ st=JSON.parse(fs.readFileSync(STATUS,'utf8')); }catch{}
const day=new Date().toISOString().slice(0,10);
const prev=(st.gate&&st.gate.date===day)?st.gate:null;
const addMaps=(a,b)=>{ const o={...(a||{})}; for(const [k,v] of Object.entries(b||{})) o[k]=(o[k]||0)+v; return o; };
const incomplete=Object.entries(pulls).filter(([,p])=>!p.complete).map(([s,p])=>({source:s,at:p.at,reason:p.reason||'incomplete'}));
st.gate={date:day,minDesc:MIN,maxAgeDays:MAX,published:keep.length,
  droppedOld:(prev?prev.droppedOld:0)+dropped.old.length,
  droppedThin:(prev?prev.droppedThin:0)+dropped.thin.length,
  droppedGone:(prev?prev.droppedGone:0)+dropped.gone.length,
  droppedBlocked:(prev?prev.droppedBlocked:0)+dropped.blocked.length,
  droppedTitle:(prev?prev.droppedTitle:0)+(dropped.title||[]).length,
  pending:pend.length, undated:undated.length,
  droppedOldBySource:addMaps(prev&&prev.droppedOldBySource,cnt(dropped.old)),
  droppedThinBySource:addMaps(prev&&prev.droppedThinBySource,cnt(dropped.thin)),
  droppedGoneBySource:addMaps(prev&&prev.droppedGoneBySource,cnt(dropped.gone)),
  droppedBlockedBySource:addMaps(prev&&prev.droppedBlockedBySource,cnt(dropped.blocked)),
  droppedTitleBySource:addMaps(prev&&prev.droppedTitleBySource,cnt(dropped.title||[])),
  suspectGone:(dropped.suspectGone||[]),
  incompletePulls:incomplete};
st.updatedAt=new Date().toISOString();
fs.writeFileSync(STATUS,JSON.stringify(st));
console.log(JSON.stringify({published:keep.length,old:dropped.old.length,thin:dropped.thin.length,gone:dropped.gone.length,blocked:dropped.blocked.length,undated:undated.length,pending:pend.length,incompletePulls:incomplete.length}));
