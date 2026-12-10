// تطبيع الرواتب: كل مبلغ بيتسجل بعملته الأصلية، وبعدها بيتحول للجنيه بسعر واحد موثّق في data/status.json.
import fs from 'node:fs';
const DATA='data/jobs.json', STATUS='data/status.json';
const SYM={USD:'USD',EGP:'EGP',EUR:'EUR',GBP:'GBP',SAR:'SAR',AED:'AED',QAR:'QAR',KWD:'KWD',BHD:'BHD',OMR:'OMR',JOD:'JOD'};
function parseCur(s){
  const t=String(s||'');
  const m=t.match(/\b(USD|EGP|EUR|GBP|SAR|AED|QAR|KWD|BHD|OMR|JOD)\b/i) || t.match(/(\$|€|£|ج\.?م|ريال|درهم)/);
  if(!m) return null;
  const raw=m[1].toUpperCase();
  if(SYM[raw]) return raw;
  return ({'$':'USD','€':'EUR','£':'GBP','ريال':'SAR','درهم':'AED'})[raw] || (raw.startsWith('ج')?'EGP':null);
}
let st={updatedAt:null,events:[],requests:{}};
try{ st=JSON.parse(fs.readFileSync(STATUS,'utf8')); }catch{}
let fx=st.fx;
try{
  const r=await fetch('https://open.er-api.com/v6/latest/USD');
  const d=await r.json();
  if(d && d.rates && d.rates.EGP){
    fx={base:'USD',egpPerUsd:d.rates.EGP,date:(d.time_last_update_utc?new Date(d.time_last_update_utc).toISOString().slice(0,10):new Date().toISOString().slice(0,10)),source:'open.er-api.com',fetchedAt:new Date().toISOString()};
  }
}catch(e){ /* نحتفظ بسعر آخر مرة */ }
if(!fx || !fx.egpPerUsd){ console.log(JSON.stringify({error:'no fx rate available'})); process.exit(0); }
const per={USD:1,EUR:1.08,GBP:1.27,SAR:0.2666,AED:0.2723,QAR:0.2747,KWD:3.26,BHD:2.65,OMR:2.6,JOD:1.41};
const rateOf=c=> c==='EGP'?1: (per[c]||1)*fx.egpPerUsd; // سعر السوق التقريبي مقابل الدولار، والجنيه هو الأساس
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
let fixedCur=0, conv=0;
for(const j of jobs){
  if(!(j.salaryNum>0)){ j.salaryEGPLo=j.salaryEGPLo??null; j.salaryEGPHi=j.salaryEGPHi??null; continue; }
  if(!j.salaryCur){ const c=parseCur(j.salary); if(c){ j.salaryCur=c; fixedCur++; } }
  const cur=j.salaryCur||'USD';
  const r=rateOf(cur);
  const nums=String(j.salary||'').match(/[\d,]+(\.\d+)?/g)||[];
  const vals=nums.map(x=>Number(x.replace(/,/g,''))).filter(n=>n>0&&n>=50);
  const lo=vals.length?(vals.length>1?Math.min(vals[0],vals[1]):vals[0]):j.salaryNum;
  const hi=j.salaryNum;
  const perLabel=j.salaryPer||'mo';
  const mult=perLabel==='yr'?1/12:1; // العرض في الجنبيه شهرياً للمقارنة
  j.salaryEGPLo=Math.round(lo*r*mult);
  j.salaryEGPHi=Math.round(hi*r*mult);
  j.salaryEGPPer='mo';
  conv++;
}
st.fx={base:fx.base,egpPerUsd:fx.egpPerUsd,date:fx.date,source:fx.source,fetchedAt:fx.fetchedAt,note:'كل المقارنات والفلترة بالجنيه المصري؛ السعر موثّق هنا بتاريخه'};
st.updatedAt=new Date().toISOString();
fs.writeFileSync(DATA,JSON.stringify(jobs));
fs.writeFileSync(STATUS,JSON.stringify(st));
console.log(JSON.stringify({fx:{egpPerUsd:fx.egpPerUsd,date:fx.date},fixedCur,converted:conv}));
