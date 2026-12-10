// تصنيف الوظايف بموديل جيميني: مستوى الخبرة من الوصف الكامل، عنوان عربي قصير، ونقاط المتطلبات.
// كل نتيجة بتتخزن في data/ai/<shard>.json لكل وظيفة لوحدها، فالحصة المجانية بتتصرف مرة واحدة لكل وظيفة.
// لو الحصة خلصت في نص التشغيل بنوقف بهدوء والباقي يتأجل للتشغيل الجاي، والبيلد ما بيفشلش.
import fs from 'node:fs';
const DATA='data/jobs.json', AI_DIR='data/ai', STATUS='data/status.json';
const LIMIT=Number(process.env.AI_LIMIT||120), BATCH=Number(process.env.AI_BATCH||15);
const KEY=process.env.GEMINI_API_KEY||'';
const MODEL=process.env.GEMINI_MODEL||'gemini-2.0-flash';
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
async function callGemini(text){
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`,{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({contents:[{parts:[{text}]}],generationConfig:{temperature:0.2,responseMimeType:'application/json'}})});
  if(r.status===429) throw new Error('quota');
  if(!r.ok) throw new Error('http '+r.status);
  const d=await r.json();
  const txt=d.candidates?.[0]?.content?.parts?.map(p=>p.text).join('')||'';
  return JSON.parse(txt);
}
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
  }catch(e){ stop=String(e.message||e).slice(0,40); break; }
}
for(const n of Object.keys(cache)) fs.writeFileSync(`${AI_DIR}/${n}.json`,JSON.stringify(cache[n]));
// ادمج النتايج في jobs.json
let lv={}; for(const j of jobs){ const r=shard(shardOf(j.id))[j.id]; if(r){ if(r.level) j.level=r.level; if(r.ar) j.arTitle=r.ar; if(r.reqs&&r.reqs.length) j.reqs=r.reqs; } }
fs.writeFileSync(DATA,JSON.stringify(jobs));
let st={}; try{ st=JSON.parse(fs.readFileSync(STATUS,'utf8')); }catch{}
st.ai={date:new Date().toISOString().slice(0,10),model:MODEL,requests:used,jobsFilled:filled,remaining:todo.length-filled,stopped:stop};
fs.writeFileSync(STATUS,JSON.stringify(st));
console.log(JSON.stringify({requests:used,jobsFilled:filled,remaining:todo.length-filled,stopped:stop}));
