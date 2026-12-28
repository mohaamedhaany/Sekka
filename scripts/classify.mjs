// تصنيف الوظايف بموديل جيميني: مستوى الخبرة من الوصف الكامل، عنوان عربي قصير، ونقاط المتطلبات.
// كل نتيجة بتتخزن في data/ai/<shard>.json لكل وظيفة لوحدها، فالحصة المجانية بتتصرف مرة واحدة لكل وظيفة.
// لو الحصة خلصت في نص التشغيل بنوقف بهدوء والباقي يتأجل للتشغيل الجاي، والبيلد ما بيفشلش.
import fs from 'node:fs';
const DATA='data/jobs.json', AI_DIR='data/ai', STATUS='data/status.json';
const LIMIT=Number(process.env.AI_LIMIT||120), BATCH=Number(process.env.AI_BATCH||15);
const KEY=process.env.GEMINI_API_KEY||'';
const MODELS=(process.env.GEMINI_MODEL?[process.env.GEMINI_MODEL]:['gemini-3.1-flash-lite','gemini-3.5-flash-lite','gemini-3-flash-preview']);
let MODEL=MODELS[0];
if(!KEY){ console.log(JSON.stringify({skipped:'no GEMINI_API_KEY'})); process.exit(0); }
fs.mkdirSync(AI_DIR,{recursive:true});
const shardOf=id=>{ let h=0; for(let i=0;i<id.length;i++) h=(h*31+id.charCodeAt(i))>>>0; return h%16; };
const cache={};
const shard=n=>{ if(!cache[n]){ try{ cache[n]=JSON.parse(fs.readFileSync(`${AI_DIR}/${n}.json`,'utf8')); }catch{ cache[n]={}; } } return cache[n]; };
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const done=id=>{ const r=shard(shardOf(id))[id]; return r&&r.level; };
const todo=jobs.filter(j=>(j.descLen||0)>=600&&!done(j.id))
  .sort((a,b)=>(a.countryCode==='EG'?0:1)-(b.countryCode==='EG'?0:1)||((a.postedDays??999)-(b.postedDays??999)));
const take=todo.slice(0,LIMIT);
const prompt=batch=>`أنت تصنّف وظائف لموقع توظيف مصري. لكل وظيفة في القائمة أرجع JSON فقط بالشكل:
{"results":[{"i":<رقم الوظيفة>,"level":"entry|mid|senior","ar":"عنوان عربي قصير (٣-٧ كلمات)","reqs":["متطلب قصير","..."]}]}
- level من الوصف نفسه: entry لو مبتدئ أو تدريب أو أقل من سنتين خبرة، senior لو ٥ سنين+ أو قيادي، وإلا mid.
- ar: عنوان عربي واضح للمسمى الوظيفي، مش ترجمة حرفية.
- reqs: من ٣ لـ ٦ نقاط قصيرة بالعربي لأهم المتطلبات، من غير أي كلام من عندك.
الوظائف:
`+batch.map((j,i)=>`[${i}] ${j.title} — ${j.company}\n${(j.descText||'').slice(0,1200)}`).join('\n---\n');
let goodModel=null;
async function callGemini(text){
  const body=JSON.stringify({contents:[{parts:[{text}]}],generationConfig:{temperature:0.2,responseMimeType:'application/json'}});
  // لو الموديل اللي اشتغل قبل كده وقع (503 مثلاً) نجرّب باقي السلسلة بدل ما نقفل الشغل كله
  const order=goodModel?[goodModel,...MODELS.filter(m=>m!==goodModel)]:MODELS;
  let last='no model';
  for(const m of order){
    // أخطاء الشبكة («fetch failed») بتحصل من وقت للتاني من السيرفر، وكانت بتقفل الدفعة كلها.
    // بنعيد المحاولة مرتين بهدوء قبل ما نستسلم.
    let r=null;
    for(let attempt=1;attempt<=3;attempt++){
      try{
        r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${KEY}`,{
          method:'POST',headers:{'content-type':'application/json'},body});
        break;
      }catch(e){
        if(attempt===3) throw new Error('network: '+String(e.message||e).slice(0,30));
        await new Promise(x=>setTimeout(x,attempt*3000));
      }
    }
    if(r.status===429) throw new Error('quota');
    if(!r.ok){ last='http '+r.status+' '+m; if(goodModel===m) goodModel=null; if(r.status>=500) await new Promise(x=>setTimeout(x,1500)); continue; }
    const d=await r.json();
    const txt=d.candidates?.[0]?.content?.parts?.map(p=>p.text).join('')||'';
    // رد الموديل ممكن ييجي JSON مقطوع أو مش سليم — منقفلش الشغل كله عشانه، بنجرّب اللي بعده
    let parsed=null;
    try{ parsed=JSON.parse(txt); }catch(e){ last='bad json '+m; if(goodModel===m) goodModel=null; continue; }
    goodModel=m; MODEL=m;
    return parsed;
  }
  throw new Error(last);
}

const flush=()=>{
  for(const n of Object.keys(cache)) fs.writeFileSync(`${AI_DIR}/${n}.json`,JSON.stringify(cache[n]));
  for(const j of jobs){ const r=shard(shardOf(j.id))[j.id]; if(r){ if(r.level){ j.level=r.level; j.levelSrc='ai'; } if(r.ar) j.arTitle=r.ar; if(r.reqs&&r.reqs.length) j.reqs=r.reqs; } else if(j.level){ j.levelSrc=j.levelSrc||'heuristic'; } }
  fs.writeFileSync(DATA,JSON.stringify(jobs));
};
let used=0, filled=0, stop=null;
for(let i=0;i<take.length;i+=BATCH){
  const batch=take.slice(i,i+BATCH);
  // نجيب نص الوصف من شاردات الوصف
  for(const j of batch){ const s=shard(shardOf(j.id)); const t=s[j.id]; if(t) j.descText=t; }
  try{
    const out=await callGemini(prompt(batch)); used++;
    for(const row of (out.results||[])){
      const j=batch[row.i]; if(!j) continue;
      const lvl=['entry','mid','senior'].includes(row.level)?row.level:null;
      const rec={level:lvl,ar:String(row.ar||'').slice(0,90),reqs:(row.reqs||[]).slice(0,6).map(x=>String(x).slice(0,140)),at:new Date().toISOString().slice(0,10)};
      if(!rec.level&&!rec.ar) continue;
      shard(shardOf(j.id))[j.id]=rec; filled++;
    }
  }catch(e){ stop=String(e.message||e).slice(0,40); flush(); break; }
  flush();
}
for(const n of Object.keys(cache)) fs.writeFileSync(`${AI_DIR}/${n}.json`,JSON.stringify(cache[n]));
// ادمج النتايج في jobs.json
let lv={}; for(const j of jobs){ const r=shard(shardOf(j.id))[j.id]; if(r){ if(r.level){ j.level=r.level; j.levelSrc='ai'; } if(r.ar) j.arTitle=r.ar; if(r.reqs&&r.reqs.length) j.reqs=r.reqs; } else if(j.level){ j.levelSrc=j.levelSrc||'heuristic'; } }
fs.writeFileSync(DATA,JSON.stringify(jobs));
let st={}; try{ st=JSON.parse(fs.readFileSync(STATUS,'utf8')); }catch{}
// الباقي بيتحسب من الملف اللي في إيدنا دلوقتي، مش من todo اللي اتقرا قبل الفلترة.
const stillTodo=jobs.filter(j=>(j.descLen||0)>=600&&!shard(shardOf(j.id))[j.id]).length;
st.ai={date:new Date().toISOString().slice(0,10),model:MODEL,requests:used,jobsFilled:filled,remaining:stillTodo,stopped:stop};
fs.writeFileSync(STATUS,JSON.stringify(st));
console.log(JSON.stringify({requests:used,jobsFilled:filled,remaining:todo.length-filled,stopped:stop}));
