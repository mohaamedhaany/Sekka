const LV={entry:'مبتدئ',mid:'متوسط',senior:'خبير',lead:'خبير'};
const LVO={entry:0,mid:1,senior:2,lead:2};
const SRC={greenhouse:'Greenhouse',lever:'Lever',workable:'Workable',ashby:'Ashby',smartrecruiters:'SmartRecruiters',amazon:'Amazon Jobs',jooble:'Jooble',himalayas:'Himalayas',remoteok:'RemoteOK',jobicy:'Jobicy',arbeitnow:'Arbeitnow'};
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
const flagImg=j=>j.countryCode?`<img class="fl" src="https://flagcdn.com/w20/${String(j.countryCode).toLowerCase()}.png" alt="" loading="lazy" width="18" height="13">`:' ';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=n=>new Intl.NumberFormat('en-US').format(n);
function ago(d){ if(d===null||d===undefined) return ''; if(d<=0) return 'النهاردة'; if(d===1) return 'منذ يوم'; if(d<7) return `منذ ${d} أيام`; if(d<30) return `منذ ${Math.round(d/7)} أسابيع`; return `منذ ${Math.round(d/30)} شهر`; }
function header(active){
  const items=[['index.html','الرئيسية','home'],['jobs.html','الوظايف','jobs'],['paths.html','المسارات','paths'],['sources.html','المصادر','sources']];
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
  <div class="small">الوظايف مفتوحة ومجانية للباحث عن شغل. من غير تسجيل.</div>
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
        <a class="open" href="${esc(j.url)}" target="_blank" rel="noopener">افتح الوظيفة في المصدر ↗</a>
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
  const r=await fetch('data/jobs.json'); S.jobs=await r.json();
  try{ const p=await fetch('data/paths.json'); S.paths=await p.json(); }catch(e){}
  const page=document.body.dataset.page;
  const h=document.getElementById('site-header'); if(h) h.innerHTML=header(page);
  const f=document.getElementById('site-footer'); if(f) f.innerHTML=footer();
  if(page==='home') renderHome();
  if(page==='jobs') renderJobs();
  if(page==='paths') renderPaths();
  if(page==='path') renderPath();
  if(page==='job') renderJob();
  if(page==='sources') renderSources();
}

/* ---------- home ---------- */
function renderHome(){
  const eg=S.jobs.filter(j=>j.countryCode==='EG').length;
  const gulf=S.jobs.filter(j=>['SA','AE','KW','QA','BH','OM'].includes(j.countryCode)).length;
  const srcs=new Set(S.jobs.map(j=>j.source)).size;
  $('#stat-jobs').textContent=fmt(S.jobs.length);
  $('#stat-eg').textContent=fmt(eg);
  if($('#stat-gulf')) $('#stat-gulf').textContent=fmt(gulf);
  if($('#stat-travel')) $('#stat-travel').textContent=fmt(S.jobs.filter(j=>j.relocation).length);
  if($('#travel')){ const t=S.jobs.filter(j=>j.relocation).sort((a,b)=>(a.postedDays??999)-(b.postedDays??999)).slice(0,4); $('#travel').innerHTML=t.map(j=>jobCard(j)).join(''); }
  $('#stat-src').textContent=fmt(srcs);
  const latest=S.jobs.slice().sort((a,b)=>(a.postedDays??999)-(b.postedDays??999)).slice(0,6);
  const hq=$('#hero-q');
  if(hq&&!hq.dataset.bound){ hq.dataset.bound='1';
    hq.addEventListener('keydown',e=>{ if(e.key==='Enter'&&hq.value.trim()) location.href='jobs.html?q='+encodeURIComponent(hq.value.trim()); }); }
  $('#latest').innerHTML=latest.map(j=>jobCard(j)).join('');
  if(S.paths) $('#tracks-preview').innerHTML=S.paths.tracks.slice(0,4).map(t=>trackCard(t)).join('');
  const topSkills=Object.entries(S.jobs.flatMap(j=>j.skills).reduce((a,s)=>{a[s]=(a[s]||0)+1;return a;},{})).sort((a,b)=>b[1]-a[1]).slice(0,14).map(x=>x[0]);
  const box=$('#skillpick');
  if(box) box.innerHTML=topSkills.map(s=>`<button data-skill="${esc(s)}" class="${(S.profile.skills||[]).includes(s)?'on':''}">${esc(s)}</button>`).join('');
  const pf=$('#profile-form');
  if(pf){
    const tracks=[...new Map(S.jobs.map(j=>[j.track,j.trackLabel]))];
    $('#p-track').innerHTML='<option value="">اختار المسار</option>'+tracks.map(([k,v])=>`<option value="${k}" ${S.profile.track===k?'selected':''}>${v}</option>`).join('');
    $('#p-level').innerHTML='<option value="">اختار المستوى</option>'+['entry','mid','senior'].map(l=>`<option value="${l}" ${S.profile.level===l?'selected':''}>${LV[l]}</option>`).join('');
    $('#p-city').value=S.profile.city||'';
    $('#p-remote').checked=!!S.profile.remote;
    pf.addEventListener('input',()=>{ S.profile.track=$('#p-track').value; S.profile.level=$('#p-level').value; S.profile.city=$('#p-city').value; S.profile.remote=$('#p-remote').checked; save(); renderMatch(); });
    box.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b)return; const s=b.dataset.skill; const arr=S.profile.skills||[];
      const i=arr.indexOf(s); i>=0?arr.splice(i,1):arr.push(s); S.profile.skills=arr; b.classList.toggle('on'); save(); renderMatch(); });
  }
  renderMatch();
  const q=$('#hero-q');
  if(q) q.addEventListener('keydown',e=>{ if(e.key==='Enter'){ location.href='jobs.html?q='+encodeURIComponent(q.value); } });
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
function renderJobs(){
  const fbox=document.getElementById('fbox'); if(fbox&&window.matchMedia('(max-width:980px)').matches) fbox.open=false;
  const params=new URLSearchParams(location.search);
  const f={q:params.get('q')||'',track:params.get('track')||'',level:'',city:'',source:'',country:'',kind:'',remote:false,salaryMin:0};
  let page=1;
  if(params.get('kind')) f.kind=params.get('kind');
  { const nl0=parseNL(f.q); if(nl0.track||nl0.level||nl0.city||nl0.country||nl0.remote||nl0.salaryMin){ f.track=nl0.track||''; f.level=nl0.level||''; f.city=nl0.city||''; f.country=nl0.country||''; f.remote=!!nl0.remote; f.salaryMin=nl0.salaryMin||0; f.q=stripNL(f.q); } }
  const tracks=[...new Map(S.jobs.map(j=>[j.track,j.trackLabel]))];
  const cities=[...new Set(S.jobs.map(j=>j.city).filter(Boolean))].sort();
  const sources=[...new Map(S.jobs.map(j=>[j.source,j.sourceLabel]))];
  const countryList=[...new Map(S.jobs.map(j=>[j.countryCode,{label:j.countryLabel,flag:j.flag}]))].sort((a,b)=>a[1].label.localeCompare(b[1].label,'ar'));
  const lc=s=>String(s||'').toLowerCase();
  let salaryIgnored=false, remoteIgnored=false;
  const anySalary=S.jobs.some(j=>parseInt(String(j.salary||'').replace(/[^\d]/g,''),10)>0);
  const CITY_LABEL={}; for(const [w,c] of CITY_WORDS){ if(!CITY_LABEL[c]) CITY_LABEL[c]=w; }
  const cityOk=(j,c)=>!c||lc(j.city).includes(lc(c))||lc(c).includes(lc(j.city));
  const levelOk=(j,l)=>!l||j.level===l||(l==='senior'&&j.level==='lead');
  const pass=(j,skip)=>{
    if(skip!=='track'&&f.track&&j.track!==f.track) return false;
    if(skip!=='level'&&!levelOk(j,f.level)) return false;
    if(skip!=='city'&&!cityOk(j,f.city)) return false;
    if(skip!=='source'&&f.source&&j.source!==f.source) return false;
    if(skip!=='country'&&f.country&&j.countryCode!==f.country) return false;
    if(skip!=='kind'&&f.kind==='travel'&&!j.relocation) return false;
    if(skip!=='kind'&&f.kind==='contract'&&!j.contract) return false;
    if(skip!=='remote'&&f.remote&&!remoteIgnored&&j.remote!=='remote') return false;
    if(f.salaryMin&&anySalary&&!salaryIgnored){ const n=parseInt(String(j.salary||'').replace(/[^\d]/g,''),10); if(!n||n<f.salaryMin) return false; }
    if(f.q){ const words=lc(f.q).split(/\s+/).filter(w=>w.length>1); const hay=lc([j.title,j.company,j.city,j.skills.join(' '),j.snippet].join(' ')); if(!words.every(w=>hay.includes(w))) return false; }
    return true;
  };
  const count=(skip,fn)=>S.jobs.filter(j=>pass(j,skip)&&(!fn||fn(j))).length;
  $('#f-q').value=f.q;
  $('#f-track').innerHTML='<option value="">كل المسارات</option>'+tracks.map(([k,v])=>`<option value="${k}">${v} (${fmt(count('track',j=>j.track===k))})</option>`).join('');
  $('#f-level').innerHTML='<option value="">كل المستويات</option>'+['entry','mid','senior'].map(l=>`<option value="${l}">${LV[l]} (${fmt(count('level',j=>levelOk(j,l)))})</option>`).join('');
  $('#f-city').innerHTML='<option value="">كل المدن</option>'+cities.map(c=>`<option value="${esc(c)}">${esc(c)} (${fmt(count('city',j=>cityOk(j,c)))})</option>`).join('');
  if($('#f-kind')) $('#f-kind').innerHTML='<option value="">كل الفرص</option><option value="travel">فرص سفر بالخارج ('+fmt(count('kind',j=>j.relocation))+')</option><option value="contract">عقود ومؤقت ('+fmt(count('kind',j=>j.contract))+')</option>';
  if($('#f-country')) $('#f-country').innerHTML='<option value="">كل البلدان</option>'+countryList.map(([k,v])=>`<option value="${k}">${v.label} (${fmt(count('country',j=>j.countryCode===k))})</option>`).join('');
  $('#f-source').innerHTML='<option value="">كل المصادر</option>'+sources.map(([k,v])=>`<option value="${k}">${esc(v)} (${fmt(count('source',j=>j.source===k))})</option>`).join('');
  const chips=()=>{
    const parts=[];
    if(f.track) parts.push(['المسار',(tracks.find(t=>t[0]===f.track)||['',''])[1]||f.track]);
    if(f.level) parts.push(['المستوى',LV[f.level]||f.level]);
    if(f.city) parts.push(['المدينة',CITY_LABEL[f.city]||f.city]);
    if(f.remote) parts.push(remoteIgnored?['عن بعد','مفيش نتايج مطابقة، معروض بدون الشرط ده']:['عن بعد','أيوه']);
    if(f.kind) parts.push(['نوع الفرصة',f.kind==='travel'?'فرص سفر':'عقود']);
    if(f.country) parts.push(['البلد',(countryList.find(c=>c[0]===f.country)||['',{label:f.country}])[1].label]);
    if(f.salaryMin) parts.push((anySalary&&!salaryIgnored)?['راتب','فوق '+fmt(f.salaryMin)]:['راتب','مش معلن في معظم الوظايف، فمش بنفلتر بيه']);
    const el=$('#understood');
    el.style.display=parts.length?'flex':'none';
    el.innerHTML=parts.map(([k,v])=>`<span class="u">${esc(k)}: <b>${esc(v)}</b></span>`).join('');
  };
  const draw=()=>{
    let list=S.jobs.filter(j=>pass(j));
    if(!list.length && f.remote && !remoteIgnored){ remoteIgnored=true; list=S.jobs.filter(j=>pass(j)); }
    if(!list.length && f.salaryMin && anySalary && !salaryIgnored){ salaryIgnored=true; list=S.jobs.filter(j=>pass(j)); }
    const useMatch=hasProfile();
    list=list.map(j=>({j,m:useMatch?profileMatch(j):null}));
    list.sort((a,b)=> useMatch? b.m.score-a.m.score : (relevance(b.j,f.q)-relevance(a.j,f.q)) || ((a.j.postedDays??999)-(b.j.postedDays??999)));
    const total=list.length, pages=Math.max(1,Math.ceil(total/PAGE_SIZE));
    if(page>pages) page=pages;
    const from=total?((page-1)*PAGE_SIZE)+1:0, to=Math.min(total,page*PAGE_SIZE);
    $('#res-count').textContent=`${fmt(total)} وظيفة`;
    const sug=(f.q&&total===0)?suggest(f.q):null;
    $('#suggest').innerHTML=sug?`مفيش نتايج لـ«${esc(f.q)}». قصدك <a href="#" data-sug="${esc(sug)}">${esc(sug)}</a>؟`:'';
    $('#list').innerHTML=list.length?list.slice(from-1,to).map(x=>jobCard(x.j,{match:x.m})).join(''):'<div class="empty">مفيش وظايف مطابقة. جرّب تشيل فلتر أو تدوّر بكلمة أوسع.</div>';
    $('#pg-info').textContent=total?`${fmt(from)}–${fmt(to)} من ${fmt(total)}`:'مفيش نتايج';
    const prev=$('#pg-prev'), next=$('#pg-next');
    prev.disabled=page<=1; next.disabled=page>=pages;
    chips();
    const s=$('#suggest a'); if(s) s.onclick=e=>{e.preventDefault(); f.q=s.dataset.sug; $('#f-q').value=f.q; page=1; draw();};
  };
  $('#pg-prev').onclick=()=>{ if(page>1){ page--; draw(); window.scrollTo({top:0,behavior:'smooth'}); } };
  $('#pg-next').onclick=()=>{ page++; draw(); window.scrollTo({top:0,behavior:'smooth'}); };
  $('#f-q').addEventListener('input',e=>{
    const raw=e.target.value;
    const nl=parseNL(raw);
    f.track=nl.track||''; f.level=nl.level||''; f.city=nl.city||''; f.country=nl.country||''; f.remote=!!nl.remote; f.salaryMin=nl.salaryMin||0;
    $('#f-track').value=f.track; $('#f-level').value=f.level;
    const opts=[...$('#f-city').options].map(o=>o.value).filter(Boolean);
    $('#f-city').value=opts.find(v=>cityOk({city:v},f.city))||'';
    $('#f-remote').checked=f.remote; if($('#f-country')) $('#f-country').value=f.country;
    f.kind=nl.kind||f.kind; if($('#f-kind')) $('#f-kind').value=f.kind;
    const understood=!!(nl.track||nl.level||nl.city||nl.country||nl.kind||nl.remote||nl.salaryMin);
    f.q = understood ? stripNL(raw) : raw;
    page=1; draw();
  });
  $('#f-track').addEventListener('change',e=>{ f.track=e.target.value; page=1; draw(); });
  $('#f-level').addEventListener('change',e=>{ f.level=e.target.value; page=1; draw(); });
  $('#f-city').addEventListener('change',e=>{ f.city=e.target.value; page=1; draw(); });
  $('#f-source').addEventListener('change',e=>{ f.source=e.target.value; page=1; draw(); });
  $('#f-remote').addEventListener('change',e=>{ f.remote=e.target.checked; page=1; draw(); });
  if($('#f-country')) $('#f-country').addEventListener('change',e=>{ f.country=e.target.value; page=1; draw(); });
  if($('#f-kind')) $('#f-kind').addEventListener('change',e=>{ f.kind=e.target.value; page=1; draw(); });
  draw();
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
       <div class="meta" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
         <span class="chip flag">${flagImg(j)}${esc(j.countryLabel||'')}</span>
         ${ago(j.postedDays)?`<span class="chip">${ago(j.postedDays)}</span>`:''}
         <span class="chip">${esc(kindLabel)}</span>
         ${j.remote==='remote'?'<span class="chip blue">عن بعد</span>':'<span class="chip">من المكتب</span>'}
         ${j.relocation?'<span class="chip warm">فرصة سفر</span>':''}
         <span class="chip">${esc(j.sourceLabel)}</span>
       </div>
       <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:22px">
         <a class="btn primary" href="${esc(j.url)}" target="_blank" rel="noopener">قدّم على المصدر الأصلي ↗</a>
         <a class="btn" href="${esc(j.url)}" target="_blank" rel="noopener">صفحة الوظيفة عند ${esc(j.sourceLabel)}</a>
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
         <div><span class="muted">الراتب</span><b>${j.salary?esc(j.salary):'غير معلن في المصدر'}</b></div>
         <div><span class="muted">تاريخ النشر</span><b>${posted}</b></div>
         <div><span class="muted">المصدر</span><b>${esc(j.sourceLabel)}</b></div>
       </div>
       ${m?`<div style="margin-top:16px"><div class="score">${m.score}<small>نسبة المطابقة لبروفايلك</small></div></div>`:''}
     </div>
     <div class="panel" style="margin-top:14px">
       <div class="small muted">مهارات اتقرأت من نص الوظيفة</div>
       <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${j.skills.map(s=>`<span class="chip warm">${esc(s)}</span>`).join('')||'<span class="muted small">مفيش مهارات واضحة في نص الوظيفة.</span>'}</div>
     </div>
   </aside>`;
  const rest=$('#job-body').innerHTML;
  const idx=rest.indexOf('</aside>');
  if(idx>0) $('#job-body').innerHTML=rest;
  descFor(j.id).then(txt=>{
    const box=document.getElementById('job-desc'); if(!box) return;
    const t=(txt||'').trim();
    if(t.length>80){
      box.innerHTML=`<div class="small muted" style="margin-bottom:10px">الوصف والمتطلبات زي ما المصدر كتبها</div><div class="prose" dir="auto">${esc(t)}</div>`;
    } else {
      box.innerHTML=`<div class="note">المصدر بعت وصف مختصر للوظيفة دي. التفاصيل والمتطلبات الكاملة على صفحة المصدر — الزرار فوق بيوّدك عليها مباشرة.</div>`;
    }
  });
}

function renderSources(){
  const by={}; for(const j of S.jobs){ by[j.source]=by[j.source]||{n:0,eg:0,gulf:0}; by[j.source].n++; j.countryCode==='EG'?by[j.source].eg++:by[j.source].gulf++; }
  const rows=Object.entries(by).sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>`<tr><td>${esc(SRC[k]||k)}</td><td>${fmt(v.n)}</td><td>${fmt(v.eg)}</td><td>${fmt(v.gulf)}</td></tr>`).join('');
  $('#src-table').innerHTML=rows;
  $('#src-total').textContent=fmt(S.jobs.length);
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
    if(fb) fb.textContent=new Date(CD.target).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit'});
  };
  tick(); if(!window.__cdTimer) window.__cdTimer=setInterval(tick,1000);
}

/* ---------- freshness ---------- */
async function freshness(){
  let meta=null;
  try{ const r=await fetch('data/meta.json?t='+Date.now(),{cache:'no-store'}); meta=await r.json(); }catch(e){ startCountdown(null); return; }
  if(!meta||!meta.generatedAt){ startCountdown(null); return; }
  const bar=document.createElement('div'); bar.id='freshbar'; bar.className='freshbar';
  document.body.prepend(bar);
  const gen=new Date(meta.generatedAt);
  const T=d=>d.toLocaleString('ar-EG',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'long'});
  bar.innerHTML='<span class="fb-i">آخر تحديث: <b>'+T(gen)+'</b></span><span class="fb-d">·</span><span class="fb-i">التحديث الجاي <b id="fb-next">—</b></span>';
  startCountdown(meta);
  const poll=async()=>{ try{ const r=await fetch('data/meta.json?t='+Date.now(),{cache:'no-store'}); const m=await r.json();
    if(m.generatedAt!==meta.generatedAt){ location.reload(); } }catch(e){} };
  setInterval(poll,10*60000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) poll(); });
}
boot().then(freshness);
