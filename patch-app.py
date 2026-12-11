import re
p='assets/app.js'
s=open(p,encoding='utf-8').read()
orig=s

old_src="const SRC={greenhouse:'Greenhouse',lever:'Lever',workable:'Workable',ashby:'Ashby',smartrecruiters:'SmartRecruiters',amazon:'Amazon Jobs',jooble:'Jooble',himalayas:'Himalayas',remoteok:'RemoteOK',jobicy:'Jobicy',arbeitnow:'Arbeitnow'};\n"
if old_src in s:
    s=s.replace(old_src,"")
    print('step1 ok')
else:
    print('step1 MISS')

anchor="const FEATURES=CFG.features||{};"
kinds = """
// المصدر بيتعرض بنوعه مش باسمه: اسم أي مزوّد أو API ممنوع يظهر للمستخدم في الموقع.
const SOURCE_KIND_KEY={workable:'board',greenhouse:'board',lever:'board',ashby:'board',smartrecruiters:'board',teamtailor:'board',recruitee:'board',workday:'board',amazon:'board',jooble:'site',arbeitnow:'site',remoteok:'site',jobicy:'site',himalayas:'site'};
const SOURCE_KIND_LABEL={board:'بورد الشركة',site:'موقع وظايف',other:'مصدر تاني'};
const srcKindOf=j=>SOURCE_KIND_KEY[j.source]||'other';
"""
if anchor in s and 'SOURCE_KIND_KEY' not in s:
    s=s.replace(anchor,anchor+kinds,1); print('step2 ok')
else:
    print('step2 MISS')

old_vals="    case 'source': return [j.source];"
if old_vals in s:
    s=s.replace(old_vals,"    case 'source': return [srcKindOf(j)];"); print('step3 ok')
else: print('step3 MISS')

old_map="  const srcLabelOf=new Map(S.jobs.map(j=>[j.source,j.sourceLabel]));"
if old_map in s:
    s=s.replace(old_map,"  const srcCount=new Map();\n  for(const j of S.jobs){ const k=srcKindOf(j); srcCount.set(k,(srcCount.get(k)||0)+1); }"); print('step4 ok')
else: print('step4 MISS')

old_opt="    source:[...srcLabelOf].map(([k,v])=>[k,v]),"
if old_opt in s:
    s=s.replace(old_opt,"    source:[...srcCount].sort((a,b)=>b[1]-a[1]).map(([k])=>[k,SOURCE_KIND_LABEL[k]||SOURCE_KIND_LABEL.other]),"); print('step5 ok')
else: print('step5 MISS')

old_leg="  if(F.travel.size){"
if old_leg in s:
    s=s.replace(old_leg,"  if(F.source.size){ F.source=new Set([...F.source].map(v=>SOURCE_KIND_KEY[v]||v)); }\n"+old_leg,1); print('step6 ok')
else: print('step6 MISS')

start=s.find("/* ---------- next-update countdown ---------- */")
end=s.find("/* ---------- count-up")
print('markers',start,end)
if start>0 and end>start:
    new_block = """/* ---------- next-update countdown ---------- */
// المواعيد بتيجي من نفس الـcron اللي بيشغّل التحديث (meta.slotsUtc بالـUTC) وبتتعرض بتوقيت القاهرة.
// مفيش قايمة مواعيد مكتوبة بإيد هنا، عشان ما تتناقضش مع الجدول الحقيقي.
function nextSlotUtc(nowMs,slots){
  const d=new Date(nowMs), base=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
  for(let k=0;k<8;k++) for(const sl of slots){ const h=Number(sl[0]),mi=Number(sl[1])||0; const T=base+k*86400000+h*3600000+mi*60000; if(T>nowMs+2000) return T; }
  return nowMs+3600000;
}
function fmtLeft(ms){ const t=Math.max(0,Math.floor(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),x=t%60,pad=n=>String(n).padStart(2,'0');
  return h>0?`${h}:${pad(m)}:${pad(x)}`:`${m}:${pad(x)}`; }
let CD={target:null,slots:null};
function startCountdown(meta){
  CD.slots=(meta&&Array.isArray(meta.slotsUtc)&&meta.slotsUtc.length)?meta.slotsUtc:null;
  CD.target=CD.slots?nextSlotUtc(Date.now(),CD.slots):null;
  const tick=()=>{ const now=Date.now();
    const el=document.getElementById('stat-next');
    const fb=document.getElementById('fb-next');
    if(!CD.slots){ if(el) el.textContent='—'; if(fb) fb.innerHTML='<bdi>—</bdi>'; return; }
    if(!CD.target||now>=CD.target) CD.target=nextSlotUtc(now,CD.slots);
    if(el) el.textContent=fmtLeft(CD.target-now);
    if(fb){ const t=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit'}).format(new Date(CD.target)); fb.innerHTML='<bdi>'+t+'</bdi>'; }
  };
  tick(); if(!window.__cdTimer) window.__cdTimer=setInterval(tick,1000);
}

"""
    s=s[:start]+new_block+s[end:]
    print('step7 ok')
else: print('step7 MISS')

if s!=orig:
    open(p,'w',encoding='utf-8').write(s)
    print('written',len(s))
