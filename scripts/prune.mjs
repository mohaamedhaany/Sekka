// قطع صريح: أي وظيفة أقدم من 45 يوم بتتشال من الفهرس نهائياً، والعدد بيتسجل في data/status.json.
import fs from 'node:fs';
const DATA='data/jobs.json', STATUS='data/status.json';
const MAX=Number(process.env.MAX_AGE_DAYS||45);
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const keep=[], dropped={}, bySrc={};
for(const j of jobs){
  const d=j.postedDays;
  if(d!==null&&d!==undefined&&d>MAX){ dropped[j.source]=(dropped[j.source]||0)+1; continue; }
  keep.push(j);
}
fs.writeFileSync(DATA,JSON.stringify(keep));
let st={updatedAt:null,events:[],requests:{}};
try{ st=JSON.parse(fs.readFileSync(STATUS,'utf8')); }catch{}
st.drops=st.drops||{};
const day=new Date().toISOString().slice(0,10);
st.drops[day]={maxAgeDays:MAX,age:Object.values(dropped).reduce((a,b)=>a+b,0),bySource:dropped,before:jobs.length,after:keep.length};
st.updatedAt=new Date().toISOString();
fs.writeFileSync(STATUS,JSON.stringify(st));
console.log(JSON.stringify({maxAgeDays:MAX,before:jobs.length,after:keep.length,dropped:st.drops[day].age,bySource:dropped}));
