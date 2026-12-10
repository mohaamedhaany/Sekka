const LV={entry:'مبتدئ',mid:'متوسط',senior:'خبير',lead:'خبير'};
const LVO={entry:0,mid:1,senior:2,lead:2};
const SRC={greenhouse:'Greenhouse',lever:'Lever',workable:'Workable',ashby:'Ashby',smartrecruiters:'SmartRecruiters',amazon:'Amazon Jobs',jooble:'Jooble',himalayas:'Himalayas',remoteok:'RemoteOK',jobicy:'Jobicy',arbeitnow:'Arbeitnow'};
const CFG=(typeof window!=='undefined'&&window.SEKKA_CONFIG)||{};
const FEATURES=CFG.features||{};
function channelUrl(){
  const raw=String(CFG.WHATSAPP_CHANNEL||'').trim();
  if(!raw) return '';
  if(/^https?:\/\//i.test(raw)) return raw;
  return 'https://whatsapp.com/channel/'+raw.replace(/^\/+/,'');
}
function channelBtn(cls){ const u=channelUrl(); if(!u||FEATURES.whatsappChannel===false) return '';
  return '<a class="btn primary chan '+(cls||'')+'" target="_blank" rel="noopener" href="'+u+'">تابع قناة وظايف النهاردة</a>'; }
const S={jobs:[],paths:null,profile:JSON.parse(localStorage.getItem('sekka.profile')||'null')||{track:'',level:'',skills:[],city:'',remote:false}};
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
function clean(s){ let t=String(s??'');
  t=t.replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#0?39;|&#x27;|&apos;/gi,"'").replace(/&#(\d+);/g,(m,d)=>String.fromCharCode(+d)).replace(/&[a-zA-Z]+;/g,' ');
  t=t.replace(/<[^>]*>/g,' ');
  return t.replace(/\s+/g,' ').replace(/^[.\u2026\-\s]+/,'').replace(/[\s.\u2026]+$/,'').trim(); }
function excerpt(j){
  let t=clean(j.desc||j.snippet||'');
  if(!t) return '';
  const m=/[.!?]\s+/.exec(t);
  if(m && m.index<70 && /^[a-z]/.test(t)) t=t.slice(m.index+m[0].length);
  const parts=t.match(/[^.!?]+[.!?]+/g)||[t];
  let out=parts.slice(0,2).join(' ').trim();
  if(out.length>165){ out=out.slice(0,165).replace(/\s+\S*$/,'')+'…'; }
  return out;
}
const flagImg=j=>j.countryCode&&j.countryCode!=='WW'?`<img class="fl" src="https://flagcdn.com/w20/${String(j.countryCode).toLowerCase()}.png" alt="" loading="lazy" width="18" height="13">`:(j.countryCode==='WW'?'<span class="gl">🌍</span>':' ');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=n=>new Intl.NumberFormat('en-US').format(n);
function ago(d){ if(d===null||d===undefined) return ''; if(d<=0) return 'النهاردة'; if(d===1) return 'منذ يوم'; if(d<7) return `منذ ${d} أيام`; if(d<30) return `منذ ${Math.round(d/7)} أسابيع`; return `منذ ${Math.round(d/30)} شهر`; }
function header(active){
  const items=[['index.html','الرئيسية','home'],['jobs.html','الوظايف','jobs'],['fahemni.html','فاهمني','fahemni'],['paths.html','المسارات','paths'],['sources.html','المصادر','sources']];
  return `<header class="site"><div class="wrap nav">
    <a class="brand" href="index.html"><span class="dot"></span>سِكّة</a>
    ${items.map(([h,t,k])=>`<a class="link ${k==='jobs'||k==='sources'?'hide-m':''}" style="${active===k?'color:var(--ink)':''}" href="${h}">${t}</a>`).join('')}
    <span class="spacer"></span>
    <a class="btn primary" href="index.html#match">تناسبك</a>
  </div></header>`;
}
function footer(){return `<footer class="site"><div class="wrap cols">
  <div><div class="brand" style="font-size:19px"><span class="dot"></span>سِكّة</div>
  <div class="small" style="margin-top:8px;max-width:46ch">وظايف مصر والخليج من أنظمة التوظيف الرسمية للشركات. كل وظيفة معاها اسمها ومصدرها ولينكها وحالتها.</div></div>
  <div class="small">الوظايف مفتوحة ومجانية للباحث عن شغل. من غير تسجيل.
  <div class="govlinks">وظايف بالمحافظة: <a href="governorates/cairo/">القاهرة</a> · <a href="governorates/giza/">الجيزة</a> · <a href="governorates/alexandria/">الإسكندرية</a> · <a href="governorates/">كل المحافظات</a></div>
  <div class="govlinks"><a href="plans.html">الخطط</a></div></div>
  ${channelBtn()?'<div class="chanwrap footer-chan">'+channelBtn()+'</div>':''}
</div></footer>`;}

function jobCard(j,opt={}){
  const m=opt.match;
  return `<article class="job" data-href="job.html?id=${encodeURIComponent(j.id)}">
    <div class="top">
      <div style="min-width:0">
        <h3><a href="job.html?id=${encodeURIComponent(j.id)}">${esc(j.title)}</a></h3>
        <div class="co">${esc(j.company)} · ${esc(j.city||'—')} · ${LV[j.level]||'—'}</div>
        <div class="meta">
          <span class="chip flag">${flagImg(j)}${esc(j.countryLabel||'')}</span>
          ${ago(j.postedDays)?`<span class="chip">${ago(j.postedDays)}</span>`:''}
          ${j.relocation?'<span class="chip warm">فرصة سفر</span>':''}
          ${(j.postedDays!=null&&j.postedDays>45)?'<span class="chip rose">ممكن تكون قديمة</span>':''}
          ${j.remote==='remote'?'<span class="chip blue">عن بعد</span>':''}
        </div>
      </div>
      <div class="side">
        ${m?`<div class="score">${m.score}<small>مطابقة</small></div>`:''}
        <span class="src">${esc(SRC[j.source]||j.source)}</span>
      </div>
    </div>
    ${excerpt(j)?`<p class="snip" dir="auto">${esc(excerpt(j))}</p>`:''}
    <div class="foot">
      <div class="reasons">${(m&&m.reasons||[]).map(r=>`<span class="chip green">${esc(r)}</span>`).join('')}</div>
      <div style="display:flex;gap:16px;align-items:center">
        <a class="open" href="${esc(j.url)}" target="_blank" rel="noopener">افتح الوظيفة في المصدر ↖</a>
        <a class="open" href="job.html?id=${encodeURIComponent(j.id)}">التفاصيل</a>
      </div>
    </div>
  </article>`;
}

function profileMatch(j){
  const p=S.profile; let sc=0; const reasons=[];
  if(p.track && p.track===j.track){ sc+=40; reasons.push('نفس المسار'); }
  const overlap=(p.skills||[]).filter(s=>j.skills.includes(s));
  if(overlap.length){ sc+=Math.min(36,overlap.length*7); reasons.push(`${overlap.length} مهارة من مهاراتك`); }
  if(p.level && LV[j.level]){ const d=Math.abs(LVO[p.level]-LVO[j.level]); sc+= d===0?18:d===1?10:d===2?2:0; if(d===0) reasons.push('نفس مستواك'); }
  if(p.city && (j.city||'').toLowerCase().includes(p.city.toLowerCase())){ sc+=12; reasons.push('نفس المدينة'); }
  if(p.remote && j.remote==='remote'){ sc+=8; reasons.push('عن بعد'); }
  if(j.postedDays!==null && j.postedDays<=14) sc+=Math.max(0,10-j.postedDays/2);
  return {score:Math.min(99,Math.round(sc/1.24)), reasons:reasons.slice(0,3)};
}
function hasProfile(){ const p=S.profile; return !!(p.track||p.level||(p.skills||[]).length||p.city||p.remote); }

function relevance(j,q){
  if(!q) return 0;
  const t=(j.title+' '+j.company+' '+j.trackLabel+' '+j.skills.join(' ')).toLowerCase();
  const ql=q.toLowerCase().trim(); let sc=0;
  if(j.title.toLowerCase().includes(ql)) sc+=8;
  for(const w of ql.split(/\s+/).filter(Boolean)){ if(j.title.toLowerCase().includes(w)) sc+=4; if(t.includes(w)) sc+=1; }
  return sc;
}
function lev(a,b){ const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]); for(let j=1;j<=n;j++)d[0][j]=j;
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1)); return d[m][n]; }
function suggest(q){
  const words=new Set(); for(const j of S.jobs) for(const w of (j.title+' '+j.company).toLowerCase().split(/[^a-z0-9+#.]+/)) if(w.length>3) words.add(w);
  let best=null,bd=99;
  for(const w of words){ const d=lev(q.toLowerCase(),w); if(d<bd){bd=d;best=w;} }
  return bd<=2?best:null;
}
function applyFilters(list,f){
  return list.filter(j=>{
    if(f.track&&j.track!==f.track) return false;
    if(f.level&&LVO[j.level]!==LVO[f.level]) return false;
    if(f.city&&!(j.city||'').toLowerCase().includes(f.city.toLowerCase())) return false;
    if(f.source&&j.source!==f.source) return false;
    if(f.remote&&j.remote!=='remote') return false;
    if(f.q && relevance(j,f.q)===0) return false;
    return true;
  });
}
async function boot(){
  const page=document.body.dataset.page;
  const h=document.getElementById('site-header'); if(h) h.innerHTML=header(page);
  const f=document.getElementById('site-footer'); if(f) f.innerHTML=footer();
  const paint=()=>{ if(page==='home'){ renderHome(); renderTreasure(); renderChannelStrip(); } else if(page==='jobs') renderJobs(); else if(page==='paths') renderPaths(); else if(page==='path') renderPath(); else if(page==='job') renderJob(); else if(page==='sources') renderSources(); else if(page==='gov') renderGov(); else if(page==='govindex') renderGovIndex(); else if(page==='plans') renderPlans(); };
  const shard=async n=>{ try{ const r=await fetch('data/list-'+n+'.json'); return await r.json(); }catch(e){ return null; } };
  if(page==='gov'){
    try{ const pr=await fetch('data/paths.json'); S.paths=await pr.json(); }catch(e){}
    paint(); return;
  }
  if(page==='govindex'){
    try{ const pr=await fetch('data/paths.json'); S.paths=await pr.json(); }catch(e){}
    paint(); return;
  }
  if(page==='home'){
    try{ const hr=await fetch('data/home.json?v='+Date.now(),{cache:'no-cache'}); S.home=await hr.json(); }catch(e){ S.home={latest:[],travel:[]}; }
    try{ const pr=await fetch('data/paths.json'); S.paths=await pr.json(); }catch(e){}
    paint(); document.dispatchEvent(new Event('sekka:ready')); return;
  }
  let first=await shard(0);
  if(!first){ await new Promise(r=>setTimeout(r,700)); first=await shard(0); }
  if(!first){ try{ const r=await fetch('data/jobs.json?v='+Date.now(),{cache:'no-cache'}); S.jobs=await r.json(); }catch(e){ S.jobs=[]; } }
  else{
    S.jobs=first; S.partial=true;
    if(page==='home') paint();
    const rest=await Promise.all([shard(1),shard(2)]);
    for(const part of rest) if(part&&part.length) S.jobs=S.jobs.concat(part);
    S.partial=false;
  }
  try{ const pr=await fetch('data/paths.json'); S.paths=await pr.json(); }catch(e){}
  paint();
  document.dispatchEvent(new Event('sekka:ready'));
  if(!S.jobs.length){ const box=document.querySelector('.jobs'); if(box) box.innerHTML='<div class="empty">مش قادرين نحمّل الوظايف دلوقتي — <a href="'+location.pathname+'?t='+Date.now()+'">جرّب تحديث الصفحة</a></div>'; }
}

/* ---------- home ---------- */
function renderHome(){
  const H=S.home||{latest:[],travel:[]};
  const hq=$('#hero-q');
  if(hq&&!hq.dataset.bound){ hq.dataset.bound='1';
    hq.addEventListener('keydown',e=>{ if(e.key==='Enter'&&hq.value.trim()) location.href='jobs.html?q='+encodeURIComponent(hq.value.trim()); }); }
  const elL=$('#latest');
  if(elL){ const l=H.latest||[]; elL.innerHTML=l.length?l.map(j=>jobCard(j)).join(''):''; }
  const elT=$('#travel');
  if(elT){
    const t=H.travel||[];
    elT.innerHTML=t.length?t.map(j=>jobCard(j)).join(''):'<div class="empty">مفيش فرص سفر متاحة دلوقتي — <a href="jobs.html?travel=yes">شوف كل الوظايف</a></div>';
  }
  const elTP=$('#tracks-preview'); if(elTP&&S.paths) elTP.innerHTML=S.paths.tracks.slice(0,4).map(t=>trackCard(t)).join('');
  const box=$('#skillpick');
  if(box&&S.jobs.length){ const top=Object.entries(S.jobs.flatMap(j=>j.skills||[]).reduce((a,x)=>{a[x]=(a[x]||0)+1;return a;},{})).sort((a,b)=>b[1]-a[1]).slice(0,14).map(x=>x[0]);
    box.innerHTML=top.map(x=>`<button data-skill="${esc(x)}" class="${(S.profile.skills||[]).includes(x)?'on':''}">${esc(x)}</button>`).join(''); }
  const pf=$('#profile-form');
  if(pf && !pf.dataset.bound && S.jobs.length){ pf.dataset.bound='1';
    const tracks=[...new Map(S.jobs.map(j=>[j.track,j.trackLabel]))];
    $('#p-track').innerHTML='<option value="">اختار المسار</option>'+tracks.map(([k,v])=>`<option value="${k}" ${S.profile.track===k?'selected':''}>${v}</option>`).join('');
    $('#p-level').innerHTML='<option value="">اختار المستوى</option>'+['entry','mid','senior'].map(l=>`<option value="${l}" ${S.profile.level===l?'selected':''}>${LV[l]}</option>`).join('');
    $('#p-city').value=S.profile.city||'';
    $('#p-remote').checked=!!S.profile.remote;
    pf.addEventListener('input',()=>{ S.profile.track=$('#p-track').value; S.profile.level=$('#p-level').value; S.profile.city=$('#p-city').value; S.profile.remote=$('#p-remote').checked; save(); renderMatch(); });
    if(box) box.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b)return; const sk=b.dataset.skill; const arr=S.profile.skills||[];
      const i=arr.indexOf(sk); i>=0?arr.splice(i,1):arr.push(sk); S.profile.skills=arr; b.classList.toggle('on'); save(); renderMatch(); });
  }
  renderMatch();
  const q=$('#hero-q');
  if(q && !q.dataset.bound2){ q.dataset.bound2='1'; q.addEventListener('keydown',e=>{ if(e.key==='Enter'){ location.href='jobs.html?q='+encodeURIComponent(q.value); } }); }
}
function save(){ localStorage.setItem('sekka.profile',JSON.stringify(S.profile)); }
function renderMatch(){
  const list=S.jobs.map(j=>({j,m:profileMatch(j)})).sort((a,b)=>b.m.score-a.m.score).slice(0,5);
  const el=$('#match-results'); if(!el) return;
  el.innerHTML = hasProfile()? list.map(x=>jobCard(x.j,{match:x.m})).join('') :
    '<div class="empty">اكتب مسارك ومستواك واختار شوية مهارات، وهنرتب الوظايف على أساسهم. مفيش تسجيل ولا حساب.</div>';
  const hint=$('#match-hint');
  if(hint) hint.textContent = hasProfile()? `أقرب ${list.length} وظيفة من ${S.jobs.length}` : 'من غير حساب. بيتحفظ على جهازك بس.';
}
function trackCard(t){
  return `<a class="track" href="path.html?t=${t.key}"><h3>${esc(t.label)}</h3><div class="n">${fmt(t.total)} وظيفة حقيقية</div>
  <p>${esc(t.desc)}</p>
  <div class="levels3">${t.levels.map(l=>`<span><b>${l.count}</b>${l.label}</span>`).join('')}</div></a>`;
}

/* ---------- jobs ---------- */
const PAGE_SIZE=20;
const KIND_LABEL={full:'دوام كامل',contract:'عقد / مؤقت',intern:'تدريب',part:'دوام جزئي',other:'غير محدد'};
const REMOTE_LABEL={remote:'عن بعد',onsite:'من المكتب',hybrid:'هجين'};
const DAY_LABEL={'1':'آخر ٢٤ ساعة','7':'من ٢ لـ ٧ أيام','30':'من ٨ لـ ٣٠ يوم','old':'أقدم من شهر','x':'تاريخ مش معلن'};
const SAL_LABEL={u:'غير معلن',a:'أقل من 10 آلاف',b:'10–30 ألف',c:'30–70 ألف',d:'أكتر من 70 ألف'};
const TRAVEL_LABEL={yes:'فيه فرصة سفر',no:'من غير سفر'};
const LABEL={noexp:'الخبرة',country:'البلد',city:'المدينة',track:'المسار',level:'المستوى',kind:'نوع العقد',remote:'مكان الشغل',days:'تاريخ النشر',salary:'نطاق الراتب',travel:'فرصة سفر',source:'المصدر',company:'الشركة'};
const FK=['noexp','country','city','track','level','kind','remote','days','salary','travel','source','company'];
function salaryBucket(j){ const n=j.salaryNum||0; if(!n) return 'u'; if(n<10000) return 'a'; if(n<30000) return 'b'; if(n<70000) return 'c'; return 'd'; }
function dayBucket(j){ const d=j.postedDays; if(d===null||d===undefined||d>3650) return 'x'; if(d<=1) return '1'; if(d<=7) return '7'; if(d<=30) return '30'; return 'old'; }
function valsOf(j,k){
  switch(k){
    case 'country': return j.countryCode?[j.countryCode]:[];
    case 'city': return j.city?[j.city]:[];
    case 'track': return j.track?[j.track]:[];
    case 'level': return j.level?[j.level]:[];
    case 'noexp': return j.noexp?['yes']:[];
    case 'kind': return j.kind?[j.kind]:[];
    case 'remote': return j.remote?[j.remote]:[];
    case 'days': return [dayBucket(j)];
    case 'salary': return [salaryBucket(j)];
    case 'travel': return [j.relocation?'yes':'no'];
    case 'source': return [j.source];
    case 'company': return [j.company];
  }
  return [];
}
const CITY_WORDS=[['القاهرة','cairo'],['كايرو','cairo'],['cairo','cairo'],['الجيزة','giza'],['giza','giza'],['الإسكندرية','alexandria'],['الاسكندرية','alexandria'],['اسكندريه','alexandria'],['alexandria','alexandria'],['المنصورة','mansoura'],['mansoura','mansoura'],['طنطا','tanta'],['tanta','tanta'],['السويس','suez'],['suez','suez'],['بورسعيد','port said'],['port said','port said'],['أسيوط','asyut'],['اسيوط','asyut'],['asyut','asyut'],['الرياض','riyadh'],['riyadh','riyadh'],['جدة','jeddah'],['jeddah','jeddah'],['دبي','dubai'],['dubai','dubai'],['أبوظبي','abu dhabi'],['ابوظبي','abu dhabi'],['abu dhabi','abu dhabi'],['الدوحة','doha'],['doha','doha'],['الكويت','kuwait'],['kuwait','kuwait'],['المعادي','maadi'],['maadi','maadi'],['مدينة نصر','nasr city'],['nasr city','nasr city'],['التجمع','new cairo'],['الشيخ زايد','sheikh zayed'],['اكتوبر','6th of october'],['أكتوبر','6th of october']];
const TRACK_WORDS=[[/باك ?اند|backend|back[- ]end/i,'software'],[/فرونت|frontend|front[- ]end/i,'software'],[/موبايل|mobile|flutter|android|ios|swift|kotlin/i,'software'],[/ديفوبس|devops|sre|kubernetes|docker/i,'software'],[/سوفتوير|برمج|مبرمج|software|developer|programmer/i,'software'],[/داتا|بيانات|data|analyst|تحليل|machine learning|ذكاء/i,'data'],[/تصميم|design|ui|ux|figma/i,'design'],[/تسويق|ماركتنج|marketing|seo|سوشيال|social/i,'marketing'],[/مبيعات|sales|بيع|account manager/i,'sales'],[/دعم|كول سنتر|support|call center|خدمة عملاء/i,'support'],[/محاسب|مالية|finance|account|audit/i,'finance'],[/موارد بشرية|اتش ار|\bhr\b|recruit|talent/i,'hr'],[/لوجستيك|تشغيل|operations|supply|logistics|warehouse/i,'operations'],[/مدني|ميكانيكا|كهرباء|civil|mechanical|electrical/i,'engineering']];
const LEVEL_WORDS=[[/مبتدئ|جونيور|junior|entry|intern|fresh grad/i,'entry'],[/متوسط|\bmid\b/i,'mid'],[/خبير|سينيور|senior|lead|principal|مدير|manager|head of/i,'senior']];
const REMOTE_RE=/ريمونت|ريموت|عن بعد|من البيت|remote|work from home|wfh/i;
const FRESH_RE=/لسه مفتوح|مفتوح بس|حديث|جديد|اخر اسبوع|آخر اسبوع/i;
const KIND_WORDS=[[/فرص سفر|سفر|هجرة|فيزا|تأشيرة|بالخارج|relocation|visa|abroad|sponsorship/i,'travel'],[/عقود|عقد عمل|كونتراكت|مؤقت|موسمي|contract|temporary|seasonal|freelance/i,'contract']];
const COUNTRY_WORDS=[[/السعودية|سعودي|الرياض|جدة|saudi|riyadh|jeddah/i,'SA'],[/الإمارات|الامارات|اماراتي|دبي|أبوظبي|ابوظبي|uae|dubai|abu dhabi/i,'AE'],[/الكويت|كويتي|kuwait/i,'KW'],[/قطر|الدوحة|qatar|doha/i,'QA'],[/البحرين|المنامة|bahrain|manama/i,'BH'],[/عمان|مسقط|\boman\b|muscat/i,'OM'],[/الأردن|الاردن|jordan|amman/i,'JO'],[/مصر|القاهرة|الجيزة|الاسكندرية|الإسكندرية|egypt|cairo|giza|alexandria/i,'EG']];
const AR2EN={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
const norm=s=>String(s||'').replace(/[٠-٩]/g,d=>AR2EN[d]);
function parseNL(text){
  const t=norm(text).toLowerCase(); const out={};
  for(const [w,c] of CITY_WORDS){ if(t.includes(w)){ out.city=c; break; } }
  if(REMOTE_RE.test(t)) out.remote=true;
  for(const [re,k] of KIND_WORDS){ if(re.test(t)){ out.kind=k; break; } }
  for(const [re,k] of COUNTRY_WORDS){ if(re.test(t)){ out.country=k; break; } }
  for(const [re,k] of TRACK_WORDS){ if(re.test(t)){ out.track=k; break; } }
  for(const [re,k] of LEVEL_WORDS){ if(re.test(t)){ out.level=k; break; } }
  const money=/فوق|اكتر من|أكتر من|more than|above|\+/.test(t);
  if(money){ const m=/(\d[\d.,]*)\s*(ألف|الف|k|جنيه|egp)?/i.exec(t);
    if(m){ let n=parseInt(m[1].replace(/[.,]/g,''),10); if(/ألف|الف|k/i.test(m[2]||'')) n*=1000; if(n>=3000) out.salaryMin=n; } }
  return out;
}
function stripNL(raw){
  let t=norm(raw).toLowerCase();
  for(const [w] of CITY_WORDS) t=t.split(w).join(' ');
  for(const [re] of TRACK_WORDS) t=t.replace(re,' ');
  for(const [re] of LEVEL_WORDS) t=t.replace(re,' ');
  for(const [re] of KIND_WORDS) t=t.replace(re,' ');
  for(const [re] of COUNTRY_WORDS) t=t.replace(re,' ');
  t=t.replace(REMOTE_RE,' ').replace(FRESH_RE,' ');
  t=t.replace(/(فوق|اكتر من|أكتر من|more than|above)/gi,' ').replace(/[\d.,]+/g,' ').replace(/ألف|الف|\bk\b|جنيه|egp/gi,' ');
  const FILL=new Set(['شغل','وظيفة','وظايف','وظائف','جوب','job','jobs','في','من','على','عن','with','in','at','for','the','a','an','and','و']);
  return t.split(/\s+/).filter(w=>w&&!FILL.has(w)).join(' ').trim();
}
document.addEventListener('click',e=>{
  const card=e.target.closest('.job[data-href]');
  if(!card||e.target.closest('a,button')) return;
  location.href=card.dataset.href;
});

const CITY_AR={cairo:'القاهرة','new cairo':'القاهرة الجديدة','new cairo city':'القاهرة الجديدة',giza:'الجيزة',maadi:'المعادي','nasr city':'مدينة نصر',heliopolis:'مصر الجديدة',dokki:'الدقي','6th of october':'٦ أكتوبر','6th of october city':'مدينة ٦ أكتوبر','sheikh zayed':'الشيخ زايد',alexandria:'الإسكندرية',hurghada:'الغردقة','port said':'بورسعيد',suez:'السويس',tanta:'طنطا',mansoura:'المنصورة',asyut:'أسيوط',ismailia:'الإسماعيلية',luxor:'الأقصر',aswan:'أسوان','sharm el sheikh':'شرم الشيخ','el gouna':'الجونة','smart village':'القرية الذكية',riyadh:'الرياض',jeddah:'جدة',makkah:'مكة',mecca:'مكة',madinah:'المدينة المنورة',medina:'المدينة المنورة','al khobar':'الخبر',khobar:'الخبر',dammam:'الدمام',dhahran:'الظهران','al ain':'العين','ras al-khaimah':'رأس الخيمة',fujairah:'الفجيرة','qiddiya city':'القدية',jubail:'الجبيل',yanbu:'ينبع',abha:'أبها',taif:'الطائف',neom:'نيوم',askar:'عسكر',riffa:'الرفاع',lusail:'لوسيل',doha:'الدوحة',dubai:'دبي','abu dhabi':'أبوظبي',sharjah:'الشارقة',ajman:'عجمان','umm al quwain':'أم القيوين',manama:'المنامة',muscat:'مسقط','kuwait city':'مدينة الكويت',amman:'عمّان',irbid:'إربد',zarqa:'الزرقاء',aqaba:'العقبة',london:'لندن',berlin:'برلين',munich:'ميونخ',hamburg:'هامبورج',paris:'باريس',amsterdam:'أمستردام',utrecht:'أوترخت',zurich:'زيورخ','zürich':'زيورخ',lausanne:'لوزان',madrid:'مدريد',barcelona:'برشلونة',lisbon:'لشبونة',rome:'روما',milan:'ميلانو',vienna:'فيينا',brussels:'بروكسل',dublin:'دبلن',stockholm:'ستوكهولم',oslo:'أوسلو',copenhagen:'كوبنهاجن',helsinki:'هلسنكي',warsaw:'وارسو',prague:'براغ',budapest:'بودابست',bucharest:'بوخارست',athens:'أثينا',istanbul:'إسطنبول',kyiv:'كييف',moscow:'موسكو','new york':'نيويورك','san francisco':'سان فرانسيسكو',seattle:'سياتل',austin:'أوستن',boston:'بوسطن',chicago:'شيكاغو','los angeles':'لوس أنجلوس',toronto:'تورونتو',vancouver:'فانكوفر','tel aviv':'تل أبيب',singapore:'سنغافورة',tokyo:'طوكيو',sydney:'سيدني',bangalore:'بنجالور',hyderabad:'حيدر آباد',pune:'بونا',mumbai:'مومباي',delhi:'دلهي',karachi:'كراتشي',lahore:'لاهور',islamabad:'إسلام آباد',nairobi:'نيروبي',lagos:'لاجوس',accra:'أكرا','cape town':'كيب تاون',johannesburg:'جوهانسبرج',casablanca:'الدار البيضاء',tunis:'تونس',algiers:'الجزائر',rabat:'الرباط'};
const NOT_CITY=new Set(['egypt','germany','jordan','united states','usa','us only','worldwide','remote','remote job','homeoffice','work from home','south africa','bahrain','oman','qatar','saudi arabia','united arab emirates','uae','united kingdom','uk','albania','afghanistan','europe','emea','mena','gcc','india','pakistan','netherlands','france','spain','poland','turkey','morocco','tunisia','algeria','libya','sudan','iraq','lebanon','syria','yemen','kuwait','canada','belgium','italy','portugal','sweden','norway','denmark','finland','ireland','switzerland','austria','czech republic','romania','greece','hungary','bulgaria','serbia','croatia','slovakia','slovenia','estonia','latvia','lithuania','ukraine','russia','china','japan','south korea','korea','singapore','malaysia','indonesia','philippines','vietnam','thailand','australia','new zealand','brazil','mexico','argentina','chile','colombia','peru','nigeria','kenya','ghana','ethiopia','tanzania','uganda','rwanda','hong kong','taiwan','israel','palestine','armenia','georgia','azerbaijan','kazakhstan','uzbekistan','anywhere','global','global remote','multiple locations','n/a','-']);
const cityAr=c=>CITY_AR[String(c||'').trim().toLowerCase()]||c;
function renderJobs(){
  const params=new URLSearchParams(location.search);
  const F={q:params.get('q')||''};
  for(const k of FK) F[k]=new Set(String(params.get(k)||'').split(',').map(s=>s.trim()).filter(Boolean));
  // compat: old section links used kind=travel / kind=contract
  for(const legacy of ['travel','contract','relocation']){
    if(F.kind.has(legacy)){ F.kind.delete(legacy); if(legacy==='contract') F.kind.add('contract'); else F.travel.add('yes'); }
  }
  if(F.travel.size){ F.travel=new Set([...F.travel].map(v=>/^(yes|true|1|travel|relocation)$/i.test(v)?'yes':(/^(no|false|0)$/i.test(v)?'no':'yes'))); }
  if(F.remote.size){ F.remote=new Set([...F.remote].map(v=>/remote|عن بعد|ريمونت/i.test(v)?'remote':(/hybrid|هجين/i.test(v)?'hybrid':(/onsite|office|من المكتب/i.test(v)?'onsite':v)))); }
  const LVK='sekka.lastVisit';
  const prevVisit=Number(localStorage.getItem(LVK)||0);
  // "جديد" = وظيفة ظهرت في الفهرس بعد آخر زيارة فعلية، مش تاريخ نشرها عند المصدر
  const isFresh=j=>!!(j.fst && prevVisit && j.fst*1000>prevVisit);
  F.fresh=params.get('fresh')==='1';
  const OPEN=new Set(), SQ={};
  let page=1;
  const lc=s=>String(s||'').toLowerCase();
  const trackLabelOf=new Map(S.jobs.map(j=>[j.track,j.trackLabel]));
  const srcLabelOf=new Map(S.jobs.map(j=>[j.source,j.sourceLabel]));
  const countryOf=new Map();
  for(const j of S.jobs){ if(!j.countryCode||j.countryCode==='WW') continue; const e=countryOf.get(j.countryCode)||{n:0,label:j.countryLabel||j.countryCode}; e.n++; countryOf.set(j.countryCode,e); }
  const countryNames=new Set();
  for(const j of S.jobs){ if(j.countryLabel) countryNames.add(String(j.countryLabel).trim().toLowerCase()); }
  const cityN=new Map();
  for(const j of S.jobs){ if(!j.city) continue; const c=String(j.city).trim(); const l2=c.toLowerCase();
    if(!c||NOT_CITY.has(l2)||countryNames.has(l2)) continue;
    cityN.set(c,(cityN.get(c)||0)+1); }
  const coN=new Map(); for(const j of S.jobs){ if(!j.company) continue; coN.set(j.company,(coN.get(j.company)||0)+1); }
  const OPT={
    country:[...countryOf].sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>[k,v.label]),
    city:[...cityN].sort((a,b)=>b[1]-a[1]).map(([k])=>[k,cityAr(k)]),
    track:[...trackLabelOf].map(([k,v])=>[k,v]),
    noexp:[['yes','بدون خبرة']],
    level:[['entry',LV.entry],['mid',LV.mid],['senior',LV.senior],['lead',LV.lead]],
    kind:[['full',KIND_LABEL.full],['contract',KIND_LABEL.contract],['intern',KIND_LABEL.intern],['part',KIND_LABEL.part],['other',KIND_LABEL.other]],
    remote:[['remote',REMOTE_LABEL.remote],['onsite',REMOTE_LABEL.onsite],['hybrid',REMOTE_LABEL.hybrid]],
    days:[['1',DAY_LABEL['1']],['7',DAY_LABEL['7']],['30',DAY_LABEL['30']],['old',DAY_LABEL.old],['x',DAY_LABEL.x]],
    salary:[['u',SAL_LABEL.u],['a',SAL_LABEL.a],['b',SAL_LABEL.b],['c',SAL_LABEL.c],['d',SAL_LABEL.d]],
    travel:[['yes',TRAVEL_LABEL.yes],['no',TRAVEL_LABEL.no]],
    source:[...srcLabelOf].map(([k,v])=>[k,v]),
    company:[...coN].sort((a,b)=>b[1]-a[1]).map(([k])=>[k,k])
  };
  const SEARCHABLE=new Set(['city','company']);
  const labelOf=(k,v)=>{ if(k==='country'){ const c=countryOf.get(v); return c?c.label:v; } const o=OPT[k].find(x=>x[0]===v); return o?o[1]:v; };
  function pass(j,skip){
    for(const k of FK){
      if(k===skip) continue;
      const sel=F[k]; if(!sel.size) continue;
      const v=valsOf(j,k); let ok=false;
      for(const x of v){ if(sel.has(x)){ ok=true; break; } }
      if(!ok) return false;
    }
    if(F.fresh && prevVisit && !isFresh(j)) return false;
    if(F.q){
      const words=lc(F.q).split(/\s+/).filter(w=>w.length>1);
      const hay=lc([j.title,j.company,j.city,j.countryLabel,j.trackLabel,(j.skills||[]).join(' '),j.snippet].join(' '));
      if(!words.every(w=>hay.includes(w))) return false;
    }
    return true;
  }
  const activeCount=()=>{ let n=0; for(const k of FK) n+=F[k].size; return n; };
  function sync(){
    const p=new URLSearchParams();
    if(F.q) p.set('q',F.q);
    if(F.fresh) p.set('fresh','1');
    for(const k of FK) if(F[k].size) p.set(k,[...F[k]].join(','));
    const s=p.toString();
    history.replaceState(null,'',s?location.pathname+'?'+s:location.pathname);
  }
  function chips(){
    const el=$('#understood'); if(!el) return;
    const parts=[]; for(const k of FK) for(const v of F[k]) parts.push([k,v]);
    el.style.display=parts.length?'flex':'none';
    el.innerHTML=parts.map(([k,v])=>`<button type="button" class="u rm" data-f="${k}" data-v="${esc(v)}">${esc(labelOf(k,v))}<i>×</i></button>`).join('')
      +(parts.length?'<button type="button" class="u clr">امسح الكل</button>':'');
    const sum=$('#f-sum'); if(sum) sum.textContent=parts.length?`${parts.length} فلتر شغال`:'مفيش فلاتر';
    const fn=$('#f-n'); if(fn) fn.textContent=parts.length?`(${parts.length})`:'';
  }
  function facetHTML(k,c){
    const sel=F[k];
    let opts=OPT[k].map(([v,l])=>({v,l,c:c[v]||0})).filter(o=>o.c>0||sel.has(o.v));
    opts.sort((a,b)=>((sel.has(b.v)?1:0)-(sel.has(a.v)?1:0))||(b.c-a.c));
    const shown=OPEN.has(k)?opts:opts.slice(0,8);
    const rows=shown.map(o=>`<label class="fopt"><input type="checkbox" data-f="${k}" value="${esc(o.v)}" ${sel.has(o.v)?'checked':''}><span class="fl-t" data-en="${esc(o.v)}">${k==='country'?flagImg({countryCode:o.v}):''}${esc(o.l)}</span><span class="c">${fmt(o.c)}</span></label>`).join('')
      ||'<div class="small muted" style="padding:4px 0">مفيش خيارات في النتايج الحالية.</div>';
    const more=opts.length>8?`<button type="button" class="more" data-f="${k}">${OPEN.has(k)?'أقل':'عرض الكل'} (${opts.length})</button>`:'';
    return `<details class="facet" data-f="${k}" ${(sel.size||OPEN.has(k))?'open':''}>
      <summary><span>${LABEL[k]}</span>${sel.size?`<b class="badge">${sel.size}</b>`:''}${activeCount()?`<span class="cnt">${fmt(c.__t||0)}</span>`:''}</summary>
      <div class="fbody">${SEARCHABLE.has(k)?`<input class="fin" type="search" data-f="${k}" placeholder="دوّر جوه ${LABEL[k]}" value="${esc(SQ[k]||'')}">`:''}<div class="flist">${rows}</div>${more}</div>
    </details>`;
  }
  function applyFacetSearch(){
    $$('#facets details.facet').forEach(d=>{
      const k=d.dataset.f, q=lc(SQ[k]||'').trim(); if(!q) return;
      $$('.fopt',d).forEach(l=>{ const el=l.querySelector('.fl-t'); const t=lc(el.textContent+' '+(el.dataset.en||'')); l.style.display=t.includes(q)?'':'none'; });
    });
  }
  const GULFCC=['SA','AE','QA','KW','BH','OM'];
  const rankOf=j=> j.countryCode==='EG'?0:(GULFCC.includes(j.countryCode)?1:(j.relocation?2:(j.remote==='remote'?3:4)));
  function draw(){
    const list=S.jobs.filter(j=>pass(j,null));
    const useMatch=hasProfile();
    const arr=list.map(j=>({j,m:useMatch?profileMatch(j):null}));
    arr.sort((a,b)=> useMatch? (b.m.score-a.m.score)||(rankOf(a.j)-rankOf(b.j))||((a.j.postedDays??999)-(b.j.postedDays??999)) : ((relevance(b.j,F.q)-relevance(a.j,F.q))||(rankOf(a.j)-rankOf(b.j))||((a.j.postedDays??999)-(b.j.postedDays??999))));
    const total=arr.length, pages=Math.max(1,Math.ceil(total/PAGE_SIZE));
    if(page>pages) page=pages;
    const from=total?((page-1)*PAGE_SIZE)+1:0, to=Math.min(total,page*PAGE_SIZE);
    $('#res-count').textContent=fmt(total)+' وظيفة';
    $('#list').innerHTML=arr.length?arr.slice(from-1,to).map(x=>jobCard(x.j,{match:x.m})).join(''):'<div class="empty">مفيش وظايف مطابقة للفلاتر دي. جرّب تشيل واحد من الفلاتر اللي فوق، أو تدوّر بكلمة أوسع.</div>';
    $('#pg-info').textContent=total?`${fmt(from)}–${fmt(to)} من ${fmt(total)}`:'مفيش نتايج';
    $('#pg-prev').disabled=page<=1; $('#pg-next').disabled=page>=pages;
    const sug=(F.q&&total===0)?suggest(F.q):null;
    $('#suggest').innerHTML=sug?`مفيش نتايج لـ«${esc(F.q)}». قصدك <a href="#" data-sug="${esc(sug)}">${esc(sug)}</a>؟`:'';
    const counts={};
    for(const k of FK){
      const c={__t:0};
      for(const j of S.jobs){
        if(!pass(j,k)) continue;
        c.__t++;
        for(const v of valsOf(j,k)) c[v]=(c[v]||0)+1;
      }
      counts[k]=c;
    }
    $('#facets').innerHTML=FK.map(k=>facetHTML(k,counts[k])).join('');
    applyFacetSearch();
    chips();
    const nb=$('#newbar');
    if(nb){
      const freshN=prevVisit?S.jobs.filter(isFresh).length:0;
      const dismissed=localStorage.getItem('sekka.freshSeen')===String(prevVisit);
      if(F.fresh){
        nb.style.display='flex';
        nb.innerHTML=`<span>بتراجع الجديد بس · ${fmt(total)} وظيفة</span><button type="button" class="linkbtn" id="nb-clear">شوف الكل</button>`;
        const c=$('#nb-clear'); if(c) c.onclick=()=>{ F.fresh=false; localStorage.setItem('sekka.freshSeen',String(prevVisit)); page=1; sync(); draw(); };
      } else if(!prevVisit){
        nb.style.display='flex';
        nb.innerHTML=`<span>أهلاً بيك — الوظايف بتتحدّث ٤ مرات في اليوم (٨ص · ١م · ٦م · ١١م بتوقيت القاهرة).</span>`;
      } else if(freshN && !dismissed){
        nb.style.display='flex';
        nb.innerHTML=`<span>${fmt(freshN)} وظيفة جديدة من آخر زيارة لك</span><button type="button" class="linkbtn" id="nb-go">ورّيني الجديد</button>`;
        const g=$('#nb-go'); if(g) g.onclick=()=>{ F.fresh=true; page=1; sync(); draw(); };
      } else nb.style.display='none';
    }
  }
  function applyNL(raw){
    const nl=parseNL(raw);
    if(nl.track||nl.level||nl.country||nl.city||nl.kind||nl.remote){
      if(nl.track){ F.track.clear(); F.track.add(nl.track); }
      if(nl.level){ F.level.clear(); F.level.add(nl.level); }
      if(nl.country){ F.country.clear(); F.country.add(nl.country); }
      if(nl.city){ F.city.clear(); const m=OPT.city.find(([v])=>lc(v).includes(lc(nl.city))||lc(nl.city).includes(lc(v))); F.city.add(m?m[0]:nl.city); }
      if(nl.remote){ F.remote.clear(); F.remote.add('remote'); }
      if(/بدون خبرة|من غير خبرة|مفيش خبرة|no experience|fresh/i.test(raw)){ F.noexp.clear(); F.noexp.add('yes'); }
      if(nl.kind==='travel'){ F.travel.clear(); F.travel.add('yes'); }
      else if(nl.kind){ F.kind.clear(); F.kind.add(nl.kind); }
      F.q=stripNL(raw);
    } else { F.q=raw; }
  }
  $('#f-q').value=F.q;
  $('#f-q').oninput=()=>{ clearTimeout(window.__qt); window.__qt=setTimeout(()=>{ applyNL($('#f-q').value); page=1; sync(); draw(); },160); };
  $('#facets').addEventListener('change',e=>{
    const cb=e.target.closest('input[type=checkbox]'); if(!cb) return;
    const k=cb.dataset.f, v=cb.value;
    if(cb.checked) F[k].add(v); else F[k].delete(v);
    page=1; sync(); draw();
  });
  $('#facets').addEventListener('click',e=>{
    const more=e.target.closest('.more'); if(!more) return;
    e.preventDefault(); e.stopPropagation();
    const k=more.dataset.f; OPEN.has(k)?OPEN.delete(k):OPEN.add(k);
    draw();
    const d=document.querySelector('details.facet[data-f="'+k+'"]'); if(d) d.open=true;
  });
  $('#facets').addEventListener('input',e=>{
    const i=e.target.closest('.fin'); if(!i) return;
    const k=i.dataset.f, val=i.value; SQ[k]=val; OPEN.add(k); draw();
    const ni=document.querySelector('.fin[data-f="'+k+'"]');
    if(ni){ ni.focus(); try{ ni.setSelectionRange(val.length,val.length); }catch(err){} }
  });

  const clearAll=()=>{ for(const k of FK) F[k].clear(); F.fresh=false; page=1; sync(); draw(); };
  const clearOne=(k,v)=>{ F[k].delete(v); page=1; sync(); draw(); };
  $('#understood').addEventListener('click',e=>{
    const rm=e.target.closest('.u.rm');
    if(rm){ clearOne(rm.dataset.f,rm.dataset.v); return; }
    if(e.target.closest('.u.clr')) clearAll();
  });
  if($('#f-clear')) $('#f-clear').onclick=clearAll;
  $('#pg-prev').onclick=()=>{ if(page>1){ page--; draw(); window.scrollTo({top:0,behavior:'smooth'}); } };
  $('#pg-next').onclick=()=>{ page++; draw(); window.scrollTo({top:0,behavior:'smooth'}); };
  $('#suggest').addEventListener('click',e=>{
    const a=e.target.closest('[data-sug]'); if(!a) return;
    e.preventDefault(); F.q=a.dataset.sug; $('#f-q').value=F.q; page=1; sync(); draw();
  });
  const isM=()=>window.matchMedia('(max-width:980px)').matches;
  const setSheet=on=>{ document.body.classList.toggle('sheet-open',!!on); };
  if($('#fopen')) $('#fopen').onclick=()=>setSheet(true);
  if($('#fclose')) $('#fclose').onclick=()=>setSheet(false);
  if($('#fback')) $('#fback').onclick=()=>setSheet(false);
  draw();
  try{ localStorage.setItem(LVK,String(Date.now())); }catch(e){}
}

/* ---------- paths ---------- */
function renderPaths(){
  const tracks=S.paths?S.paths.tracks:[];
  $('#tracks').innerHTML=tracks.map(t=>trackCard(t)).join('');
  $('#paths-note').textContent=`المسارات دي متحسبة من ${fmt(S.jobs.length)} وظيفة حقيقية: بنشوف المهارات اللي بتتكرر في كل مستوى ونطلع الفرق بينهم. مش محتوى مكتوب لوحده.`;
}
function renderPath(){
  const key=new URLSearchParams(location.search).get('t');
  const t=(S.paths?.tracks||[]).find(x=>x.key===key)||(S.paths?.tracks||[])[0];
  if(!t){ $('#path-body').innerHTML='<div class="empty">المسار غير موجود</div>'; return; }
  document.title=`${t.label} — سِكّة`;
  $('#path-title').textContent=t.label;
  $('#path-desc').textContent=t.desc;
  $('#path-meta').textContent=`${fmt(t.total)} وظيفة حقيقية · ${t.levels.map(l=>l.label+' '+l.count).join(' · ')}`;
  $('#path-body').innerHTML=t.levels.map((l,i)=>`
    <div class="levelblock">
      <h3><span class="num">${i+1}</span> ${l.label} <span class="muted small" style="font-family:var(--ff);font-weight:400">${fmt(l.count)} وظيفة في المستوى ده</span></h3>
      <div class="small muted" style="margin-top:6px">${i===0?'أكتر المهارات اللي الوظايف بتطلبها في المستوى ده.':'أكتر المهارات المطلوبة في المستوى ده، مقارنة باللي قبله.'}</div>
      <div class="skillbars">${l.skills.map(s=>`<div class="skillbar"><span>${esc(s.name)}${s.grew?' <span style="color:var(--green)" title="بتزيد في المستوى ده">↑</span>':''}</span><span class="bar"><i style="width:${Math.max(6,Math.min(100,s.share))}%"></i></span><span class="muted small">${s.count} وظيفة</span></div>`).join('')||'<div class="muted small">مفيش داتا كافية في المستوى ده لسه.</div>'}</div>
      <div class="minijobs">${l.jobs.map(j=>`<a href="job.html?id=${encodeURIComponent(j.id)}"><span>${esc(j.title)} <span class="muted">· ${esc(j.company)}</span></span><span class="muted small">${esc(j.city)} · ${ago(j.postedDays)}</span></a>`).join('')}</div>
    </div>`).join('');
}

/* ---------- job detail ---------- */
const shardOf=id=>{ let h=0; for(let i=0;i<id.length;i++) h=(h*31+id.charCodeAt(i))>>>0; return h%16; };
const DESC_CACHE={};
async function descFor(id){
  const n=shardOf(id);
  if(!DESC_CACHE[n]){ try{ const r=await fetch('data/desc/'+n+'.json',{cache:'force-cache'}); DESC_CACHE[n]=await r.json(); }catch(e){ DESC_CACHE[n]={}; } }
  return DESC_CACHE[n][id]||'';
}
const DH_RE=/^(about (?:the )?(?:role|job|us|you|the team|this role|the company|position)|who (?:we are|you are)|what you(?:'|’)?ll (?:do|need|bring|get)|what we(?:'|’)?re looking for|what we offer|what you get|responsibilities|key responsibilities|requirements|qualifications|your (?:profile|role|tasks|mission|responsibilities)|the role|nice to have|must have|benefits|perks|why join us|how to apply|tasks|profile|we offer|job description|overview|description|aufgaben|profil|wir bieten|dein profil|das erwartet dich)\s*[:：]?\s*/i;
function renderDesc(raw){
  let t=String(raw||'').replace(/\r/g,'');
  t=t.split('\n').map(s=>s.replace(/[ \t]+/g,' ').trim()).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  t=t.replace(/([.!?])\s+(?=(?:about (?:the )?(?:role|job|us|you)|what you(?:'|’)?ll|what we|responsibilit|requirement|qualification|benefit|perk|your (?:profile|role|tasks)|the role|who we are|who you are|nice to have|must have|why join|how to apply|tasks|profile|we offer)\b)/gi,'$1\n\n');
  const paras=t.split(/\n{2,}/).map(s=>s.trim()).filter(Boolean);
  const out=[];
  for(const p of paras){
    let body=p, head=null;
    const m=DH_RE.exec(p);
    if(m && m[0].length>3){ head=m[1]||m[0]; body=p.slice(m[0].length).trim(); }
    if(head) out.push('<h4 class="dh">'+esc(head.replace(/[:：]\s*$/,'').trim())+'</h4>');
    if(!body) continue;
    if(/^[•\-\u2022]/.test(body)){
      const items=body.split(/\n?(?:•|\u2022)\s*/).map(s=>s.trim()).filter(Boolean);
      out.push('<ul>'+items.map(i=>'<li>'+esc(i.replace(/^[-•\u2022]\s*/,''))+'</li>').join('')+'</ul>');
      continue;
    }
    if(body.length>700){
      const sents=body.match(/[^.!?]+[.!?]+["')\]]?\s*/g)||[body];
      let buf='';
      for(const s of sents){
        buf+=s;
        if(buf.length>420){ out.push('<p>'+esc(buf.trim())+'</p>'); buf=''; }
      }
      if(buf.trim()) out.push('<p>'+esc(buf.trim())+'</p>');
    } else out.push('<p>'+esc(body)+'</p>');
  }
  return out.length?`<div class="prose" dir="auto">${out.join('')}</div>`:'';
}
function skillChips(skills){
  const seen=new Set(); const out=[];
  for(const s0 of (skills||[])){
    let s=String(s0||'').replace(/\s+/g,' ').trim();
    if(!s) continue;
    const key=s.toLowerCase().replace(/[()]/g,'').trim();
    if(seen.has(key)) continue; seen.add(key);
    const m=/^(.+?)\s*\((.+)\)\s*$/.exec(s);
    out.push(m
      ? `<span class="chip warm">${esc(m[1].trim())}<em>${esc(m[2].trim())}</em></span>`
      : `<span class="chip warm">${esc(s)}</span>`);
    if(out.length>=10) break;
  }
  return out.join('')||'<span class="muted small">مفيش مهارات واضحة في نص الوظيفة.</span>';
}

const SUM_API=''; // رابط الـWorker — يتحط هنا أول ما يبقى جاهز
const SUMS={loaded:false,data:{}};
async function sumRemote(j){
  if(!SUM_API) return '';
  try{
    const desc=await descFor(j.id);
    if(!desc||desc.length<80) return '';
    const r=await fetch(SUM_API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:j.id,title:j.title,company:j.company,desc})});
    if(!r.ok) return '';
    const d=await r.json();
    return (d&&d.s)||'';
  }catch(e){ return ''; }
}
async function sumFor(id){
  if(!SUMS.loaded){ try{ const r=await fetch('data/sum.json',{cache:'force-cache'}); SUMS.data=await r.json(); }catch(e){ SUMS.data={}; } SUMS.loaded=true; }
  return SUMS.data[id]||'';
}
function salaryText(j){
  if(!j.salary) return 'غير معلن في المصدر';
  const per=j.salaryPer==='mo'?' في الشهر':(j.salaryPer==='yr'?' في السنة':'');
  if(j.salaryEGPLo&&j.salaryEGPHi){
    const lo=fmt(j.salaryEGPLo), hi=fmt(j.salaryEGPHi);
    const egp=(lo===hi?`~${lo}`:`~${lo}–${hi}`)+' جنيه'+per;
    return `${egp} <span class="muted small">(الأصل: ${esc(j.salary)})</span>`;
  }
  return esc(j.salary);
}
function jobChannelBlock(){
  const btn=channelBtn(); if(!btn) return '';
  return '<div class="chanline job-chan"><div><b>زي دي بينزل على القناة كل يوم — تابع</b><span>٥–٧ وظايف مختارة كل يوم، من غير ما تفتح الموقع.</span></div><div class="chanwrap">'+btn+'</div></div>';
}
function renderJob(){
  const id=new URLSearchParams(location.search).get('id');
  const j=S.jobs.find(x=>x.id===id);
  if(!j){ $('#job-body').innerHTML='<div class="empty">الوظيفة مش موجودة في الفهرس.</div>'; return; }
  document.title=`${j.title} — ${j.company}`;
  const m=hasProfile()?profileMatch(j):null;
  const posted=j.postedAt?new Date(j.postedAt).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'}):'غير معلن';
  const kindLabel=j.contract?'عقد / مؤقت':'دوام كامل';
  $('#job-body').innerHTML=`
   <div>
     <div class="panel">
       <div class="eyebrow">${esc(j.trackLabel)} · ${LV[j.level]||'—'}</div>
       <h1 class="big" style="font-size:30px;margin-top:14px">${esc(j.title)}</h1>
       <div class="co" style="color:var(--mu);margin-top:10px">${esc(j.company)} · ${esc(j.city||'—')} · ${esc(j.countryLabel||'')}</div>
       ${jobChannelBlock()}
       <div class="meta" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
         <span class="chip flag">${flagImg(j)}${esc(j.countryLabel||'')}</span>
         ${ago(j.postedDays)?`<span class="chip">${ago(j.postedDays)}</span>`:''}
         <span class="chip">${esc(kindLabel)}</span>
         ${j.remote==='remote'?'<span class="chip blue">عن بعد</span>':'<span class="chip">من المكتب</span>'}
         ${j.relocation?'<span class="chip warm">فرصة سفر</span>':''}
         ${(j.postedDays!=null&&j.postedDays>45)?`<span class="chip rose">معلنة من ${j.postedDays} يوم — ممكن تكون اتقفلت</span>`:''}
         <span class="chip">${esc(j.sourceLabel)}</span>
       </div>
       <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:22px">
         <a class="btn primary" href="${esc(j.url)}" target="_blank" rel="noopener">قدّم على المصدر الأصلي ↖</a>
         <a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">صفحة الوظيفة عند ${esc(j.sourceLabel)}</a>
       </div>
       <div class="sumbox" id="job-sum">
         <button class="btn" id="sum-btn" type="button">فهمني الوظيفة</button>
         <div class="small muted" style="margin-top:9px">ملخص قصير بالعامية المصرية من نص الوظيفة نفسه — من غير أي حاجة مش مكتوبة فيه.</div>
       </div>
       <div id="job-desc" style="margin-top:24px"><div class="small muted">بنحمّل الوصف الكامل…</div></div>
     </div>
   </div>
   <aside>
     <div class="panel">
       <div class="kv">
         <div><span class="muted">الشركة</span><b>${esc(j.company)}</b></div>
         <div><span class="muted">البلد والمدينة</span><b>${esc(j.countryLabel||'—')} · ${esc(j.city||'—')}</b></div>
         <div><span class="muted">طريقة الشغل</span><b>${j.remote==='remote'?'عن بعد':'من المكتب'}</b></div>
         <div><span class="muted">نوع العقد</span><b>${esc(kindLabel)}</b></div>
         <div><span class="muted">الخبرة</span><b>${LV[j.level]||'—'}</b></div>
         <div><span class="muted">الراتب</span><b>${salaryText(j)}</b></div>
         <div><span class="muted">تاريخ النشر</span><b>${posted}</b></div>
         <div><span class="muted">المصدر</span><b>${esc(j.sourceLabel)}</b></div>
       </div>
       ${m?`<div style="margin-top:16px"><div class="score">${m.score}<small>نسبة المطابقة لبروفايلك</small></div></div>`:''}
     </div>
     <div class="panel" style="margin-top:14px">
       <div class="small muted">مهارات اتقرأت من نص الوظيفة</div>
       <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${skillChips(j.skills)}</div>
     </div>
   </aside>`;
  const rest=$('#job-body').innerHTML;
  const idx=rest.indexOf('</aside>');
  if(idx>0) $('#job-body').innerHTML=rest;
  const sbtn=document.getElementById('sum-btn');
  if(sbtn) sbtn.onclick=async()=>{
    sbtn.disabled=true; sbtn.textContent='بجهّز الملخص…';
    let t=await sumRemote(j);
    if(!t) t=await sumFor(j.id);
    const box=document.getElementById('job-sum');
    if(!box) return;
    box.innerHTML=t
      ? `<div class="sumhead">فهمني الوظيفة</div><div class="sumtext">${esc(t).replace(/\n/g,'<br>')}</div>`
      : `<div class="sumhead">فهمني الوظيفة</div><div class="note">الملخص لسه مش جاهز للوظيفة دي — بنولّده على دفعات وأولوية لمصر والخليج. الوصف الكامل تحت زي ما المصدر كتبه بالظبط.</div>`;
  };
  descFor(j.id).then(txt=>{
    const box=document.getElementById('job-desc'); if(!box) return;
    const t=(txt||'').trim();
    if(t.length>80){
      box.innerHTML=`<div class="small muted" style="margin-bottom:14px">الوصف والمتطلبات زي ما المصدر كتبها</div>`+renderDesc(t);
    } else {
      box.innerHTML=`<div class="note">المصدر بعت وصف مختصر للوظيفة دي. التفاصيل والمتطلبات الكاملة على صفحة المصدر — الزرار فوق بيوّدك عليها مباشرة.</div>`;
    }
  });
}

function renderLimits(){
  const box=$('#limits-box'); if(!box) return;
  fetch('data/meta.json',{cache:'no-cache'}).then(r=>r.json()).then(m=>{
    const L=m.limits&&m.limits.sources; if(!L||!Object.keys(L).length){ box.hidden=true; return; }
    const name={jooble:'Jooble',workable:'Workable',gemini:'Gemini'};
    const rows=Object.entries(L).sort((a,b)=>b[1].requests-a[1].requests).map(([k,v])=>{
      const last=v.lastLimitAt?new Date(v.lastLimitAt).toLocaleString('ar-EG',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Africa/Cairo'}):'—';
      return '<tr><td>'+esc(name[k]||k)+'</td><td>'+fmt(v.requests)+'</td><td>'+fmt(v.limits)+'</td><td>'+esc(last)+'</td></tr>';
    }).join('');
    const hit=Object.entries(L).filter(([,v])=>v.limits>0);
    box.hidden=false;
    box.innerHTML=(hit.length?'<div class="limitwarn">وصلنا حد '+hit.map(([k])=>esc(name[k]||k)).join(' و ')+' في آخر ٧ أيام — البيانات بتتحدث عادي بس ممكن توصل متأخرة شوية.</div>':'')
      +'<div class="small muted">طلبات المزوّدين في آخر ٧ أيام (بنعدّها عشان نعرف قبل ما أي حد يقف):</div>'
      +'<table class="src" style="margin-top:10px"><thead><tr><th>المزوّد</th><th>طلبات</th><th>تجاوز الحد</th><th>آخر مرة</th></tr></thead><tbody>'+rows+'</tbody></table>';
  }).catch(()=>{ box.hidden=true; });
}

function renderSources(){
  const by={}; for(const j of S.jobs){ by[j.source]=by[j.source]||{n:0,eg:0,gulf:0}; by[j.source].n++; j.countryCode==='EG'?by[j.source].eg++:by[j.source].gulf++; }
  const rows=Object.entries(by).sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>`<tr><td>${esc(SRC[k]||k)}</td><td>${fmt(v.n)}</td><td>${fmt(v.eg)}</td><td>${fmt(v.gulf)}</td></tr>`).join('');
  $('#src-table').innerHTML=rows;
  $('#src-total').textContent=fmt(S.jobs.length);
  renderLimits();
  const comps=Object.entries(S.jobs.reduce((a,j)=>{a[j.company]=(a[j.company]||0)+1;return a;},{})).sort((a,b)=>b[1]-a[1]);
  $('#companies').innerHTML=comps.map(([c,n])=>`<span class="chip">${esc(c)} · ${n}</span>`).join('');
}

/* ---------- next-update countdown ---------- */
const SLOT_DEFAULT=[[8,0],[13,0],[18,0],[23,0]];
function cairoParts(d){
  const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).formatToParts(d);
  const g=t=>+p.find(x=>x.type===t).value; return {y:g('year'),m:g('month'),d:g('day'),h:g('hour'),mi:g('minute'),s:g('second')};
}
function wallToUtc(w){ const target=Date.UTC(w.y,w.m-1,w.d,w.h,w.mi||0,0); let T=target;
  for(let i=0;i<3;i++){ const c=cairoParts(new Date(T)); T+=target-Date.UTC(c.y,c.m-1,c.d,c.h,c.mi,c.s); } return T; }
function nextSlot(nowMs,slots){
  const c=cairoParts(new Date(nowMs));
  for(let k=0;k<4;k++){ const d=new Date(Date.UTC(c.y,c.m-1,c.d+k));
    const dd={y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate()};
    for(const [h,mi] of slots){ const T=wallToUtc({...dd,h,mi}); if(T>nowMs+2000) return T; } }
  return nowMs+3600000;
}
function fmtLeft(ms){ const t=Math.max(0,Math.floor(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),x=t%60,pad=n=>String(n).padStart(2,'0');
  return h>0?`${h}:${pad(m)}:${pad(x)}`:`${m}:${pad(x)}`; }
let CD={target:null,slots:SLOT_DEFAULT};
function startCountdown(meta){
  CD.slots=(meta&&meta.slots&&meta.slots.length)?meta.slots:SLOT_DEFAULT;
  const dt=meta&&meta.nextRunAt?new Date(meta.nextRunAt).getTime():0;
  CD.target=(dt&&dt>Date.now())?dt:nextSlot(Date.now(),CD.slots);
  const tick=()=>{ const now=Date.now(); if(now>=CD.target) CD.target=nextSlot(now,CD.slots);
    const el=document.getElementById('stat-next'); if(el) el.textContent=fmtLeft(CD.target-now);
    const fb=document.getElementById('fb-next');
    if(fb){ const t=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit'}).format(new Date(CD.target)); fb.innerHTML='<bdi>'+t+'</bdi>'; }
  };
  tick(); if(!window.__cdTimer) window.__cdTimer=setInterval(tick,1000);
}

/* ---------- count-up (once, calm) ---------- */
function countUp(){
  if(!window.matchMedia||window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const els=[...document.querySelectorAll('.statline b, .entry em')];
  const targets=els.map(el=>{ const n=parseInt(String(el.textContent).replace(/[^\d]/g,''),10); return {el,n,final:el.textContent}; }).filter(t=>t.n>0);
  if(!targets.length) return;
  const t0=performance.now(), D=850;
  const step=now=>{ const p=Math.min(1,(now-t0)/D), e=1-Math.pow(1-p,3);
    for(const t of targets) t.el.textContent=new Intl.NumberFormat('en-US').format(Math.round(t.n*e));
    if(p<1) requestAnimationFrame(step); else for(const t of targets) t.el.textContent=t.final; };
  requestAnimationFrame(step);
}
document.addEventListener('stats:ready',()=>setTimeout(countUp,60));

/* ---------- whatsapp channel strip ---------- */
function renderChannelStrip(){
  const box=$('#chan-home'); if(!box) return;
  const btn=channelBtn(); if(!btn){ box.hidden=true; return; }
  box.hidden=false;
  box.innerHTML='<div class="chanline"><div><b>قناة وظايف النهاردة</b><span>٥–٧ وظايف مختارة كل يوم على واتساب، من غير ما تفتح الموقع.</span></div><div class="chanwrap">'+btn+'</div></div>';
}

/* ---------- treasure ---------- */
function renderTreasure(){
  const sect=$('#treasure-sect'), box=$('#treasure'); if(!sect||!box) return;
  const t=S.home&&S.home.treasure; if(!t){ sect.hidden=true; return; }
  sect.hidden=false;
  box.innerHTML=jobCard(t);
  const d=$('#treasure-day');
  if(d){ const dt=new Date(); d.textContent=new Intl.DateTimeFormat('ar-EG',{weekday:'long',day:'numeric',month:'long'}).format(dt); }
}

/* ---------- plans ---------- */
function renderPlans(){
  const box=$('#plans'); if(!box) return;
  const wa=channelUrl();
  const cta=(t)=> wa? '<a class="btn" target="_blank" rel="noopener" href="'+wa+'">تابع قناة وظايف النهاردة</a>' : '';
  const rows=[
    ['مجاني للأبد','كل حاجة أساسية للباحث عن شغل، من غير حساب ولا كارت.','0 ج',['البحث والفلاتر بكل عداداتها','«فهمني الوظيفة» — ملخص عربي لكل وظيفة','صفحات المحافظات والمسارات','تنبيه واتساب للوظايف الجديدة'],true],
    ['لأصحاب الشغل — قريب','للشركات اللي عايزة توصل لباحثين حقيقيين.','قريب',['نشر وظيفة بمراجعة بشرية','وظايف مميزة في نتايج البحث','صفحة شركة','تقارير مشاهدات وتقديمات'],false],
    ['مساعد شخصي — قريب','مش بس تلاقي وظيفة — تجهّز نفسك ليها.','قريب',['CV عربي/إنجليزي جاهز للتقديم','تحضير مقابلة على الوظيفة نفسها','خطة مسار من مستواك للمستوى اللي بعده'],false]
  ];
  box.innerHTML=rows.map(([t,d,p,f,active])=>`<div class="plan${active?' on':''}"><h3>${esc(t)}</h3><div class="price">${esc(p)}</div><p>${esc(d)}</p><ul>${f.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul>${active?'<div class="muted">مفتوح دلوقتي</div>':cta('علّمني لما يفتح')}</div>`).join('');
}

/* ---------- governorates ---------- */
async function renderGov(){
  const slug=document.body.dataset.gov, name=document.body.dataset.govName||'', count=Number(document.body.dataset.govCount||0);
  let list=[];
  try{ const r=await fetch('data/gov/'+slug+'.json?v='+Date.now(),{cache:'no-cache'}); list=await r.json(); }catch(e){ list=[]; }
  const box=$('#gov-jobs');
  const draw=(arr)=>box?box.innerHTML=(arr.length?arr.map(j=>jobCard(j)).join(''):'<div class="empty">مفيش وظايف مطابقة — <a href="jobs.html">شوف كل الوظايف</a></div>'):'';
  draw(list);
  const q=$('#gov-q');
  if(q) q.addEventListener('input',()=>{ const v=q.value.trim(); draw(v?list.filter(j=>relevance(j,v)>0):list); });
  const alert=$('#gov-alert');
  const btn=channelBtn();
  if(alert && btn && count>0){
    alert.innerHTML='<div class="alertbox"><span>لقيتلك <b>'+fmt(count)+'</b> وظيفة في '+name+' النهاردة — والجديد بينزل على القناة</span><div class="chanwrap">'+btn+'<span class="chansub">٥–٧ وظايف مختارة كل يوم، من غير ما تفتح الموقع</span></div></div>';
  }
}
async function renderGovIndex(){
  const box=$('#gov-list'); if(!box) return;
  let data={index:[]};
  try{ const r=await fetch('data/gov.json?v='+Date.now(),{cache:'no-cache'}); data=await r.json(); }catch(e){}
  const rows=(data.index||[]).slice().sort((a,b)=>b.count-a.count);
  box.innerHTML=rows.map(g=>'<a class="govcard'+(g.count<3?' thin':'')+'" href="governorates/'+g.slug+'/"><b>'+esc(g.name)+'</b><span>'+(g.count>=3?fmt(g.count)+' وظيفة':'لسه قليل — شوف الأقرب')+'</span></a>').join('');
}

/* ---------- freshness ---------- */
async function freshness(){
  let meta=null;
  try{ const r=await fetch('data/meta.json?t='+Date.now(),{cache:'no-store'}); meta=await r.json(); }catch(e){ startCountdown(null); return; }
  if(!meta||!meta.generatedAt){ startCountdown(null); return; }
  let bar=document.getElementById('freshbar');
  if(!bar){ bar=document.createElement('div'); bar.id='freshbar'; bar.className='freshbar'; document.body.prepend(bar); }
  bar.removeAttribute('aria-hidden');
  const gen=new Date(meta.generatedAt);
  const Td=d=>new Intl.DateTimeFormat('ar-EG',{day:'numeric',month:'long',timeZone:'Africa/Cairo'}).format(d);
  const Tt=d=>new Intl.DateTimeFormat('ar-EG',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Cairo'}).format(d);
  bar.innerHTML='<span class="fb-i">آخر تحديث <b><bdi>'+Td(gen)+'</bdi></b><b class="fb-t"><bdi>'+Tt(gen)+'</bdi></b></span>'+
    '<span class="fb-i">التحديث الجاي <b class="fb-t" id="fb-next"><bdi>—</bdi></b></span>';
  startCountdown(meta);
  const poll=async()=>{ try{ const r=await fetch('data/meta.json?t='+Date.now(),{cache:'no-store'}); const m=await r.json();
    if(m.generatedAt!==meta.generatedAt){ location.reload(); } }catch(e){} };
  setInterval(poll,10*60000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) poll(); });
}
function markVisit(){ try{ localStorage.setItem('sekka.lastVisit',String(Date.now())); }catch(e){} }
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') markVisit(); });
window.addEventListener('pagehide', markVisit);
window.SEKKA={S:S,jobCard:jobCard,header:header,footer:footer,LV:LV,ago:ago,esc:esc,fmt:fmt,flagImg:flagImg};
boot().then(freshness);
