const LV={entry:'مبتدئ',mid:'متوسط',senior:'خبير',lead:'خبير'};
const LVO={entry:0,mid:1,senior:2,lead:2};
const SRC={greenhouse:'Greenhouse',lever:'Lever',workable:'Workable',ashby:'Ashby',smartrecruiters:'SmartRecruiters',amazon:'Amazon Jobs',jooble:'Jooble'};
const S={jobs:[],paths:null,profile:JSON.parse(localStorage.getItem('sekka.profile')||'null')||{track:'',level:'',skills:[],city:'',remote:false}};
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=n=>new Intl.NumberFormat('en-US').format(n);
function ago(d){ if(d===null||d===undefined) return 'تاريخ غير معلن'; if(d<=0) return 'النهاردة'; if(d===1) return 'منذ يوم'; if(d<7) return `منذ ${d} أيام`; if(d<30) return `منذ ${Math.round(d/7)} أسابيع`; return `منذ ${Math.round(d/30)} شهر`; }
function statusChip(j){ if(j.status==='open') return '<span class="chip green">لسه مفتوحة</span>'; if(j.status==='old') return '<span class="chip rose">أقدم من 3 أسابيع</span>'; return '<span class="chip">حالة غير معلنة</span>'; }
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
  return `<article class="job">
    <div class="top">
      <div style="min-width:0">
        <h3><a href="job.html?id=${encodeURIComponent(j.id)}">${esc(j.title)}</a></h3>
        <div class="co">${esc(j.company)} · ${esc(j.city||'—')}${j.country==='GULF'?' · الخليج':''}</div>
        <div class="meta">
          <span class="chip warm">${esc(j.trackLabel)}</span>
          <span class="chip">${LV[j.level]||'—'}</span>
          ${j.remote==='remote'?'<span class="chip blue">عن بعد</span>':''}
          ${statusChip(j)}
          <span class="chip">${esc(j.sourceLabel)}</span>
          <span class="chip">${ago(j.postedDays)}</span>
        </div>
      </div>
      <div class="side">
        ${m?`<div class="score">${m.score}<small>مطابقة</small></div>`:''}
        <span class="src">${esc(SRC[j.source]||j.source)}</span>
      </div>
    </div>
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
    if(f.fresh&&j.status!=='open') return false;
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
  const open=S.jobs.filter(j=>j.status==='open').length;
  const eg=S.jobs.filter(j=>j.country==='EG').length;
  const srcs=new Set(S.jobs.map(j=>j.source)).size;
  $('#stat-jobs').textContent=fmt(S.jobs.length);
  $('#stat-eg').textContent=fmt(eg);
  $('#stat-open').textContent=fmt(open);
  $('#stat-src').textContent=fmt(srcs);
  const latest=S.jobs.slice().sort((a,b)=>(a.postedDays??999)-(b.postedDays??999)).slice(0,6);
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
function renderJobs(){
  const params=new URLSearchParams(location.search);
  const f={q:params.get('q')||'',track:params.get('track')||'',level:'',city:'',source:'',remote:false,fresh:false};
  const tracks=[...new Map(S.jobs.map(j=>[j.track,j.trackLabel]))];
  const cities=[...new Set(S.jobs.map(j=>j.city).filter(Boolean))].sort();
  const sources=[...new Map(S.jobs.map(j=>[j.source,j.sourceLabel]))];
  $('#f-q').value=f.q;
  $('#f-track').innerHTML='<option value="">كل المسارات</option>'+tracks.map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  $('#f-level').innerHTML='<option value="">كل المستويات</option>'+['entry','mid','senior'].map(l=>`<option value="${l}">${LV[l]}</option>`).join('');
  $('#f-city').innerHTML='<option value="">كل المدن</option>'+cities.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
  $('#f-source').innerHTML='<option value="">كل المصادر</option>'+sources.map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('');
  const draw=()=>{
    let list=applyFilters(S.jobs,f);
    const useMatch=hasProfile();
    list=list.map(j=>({j,m:useMatch?profileMatch(j):null}));
    list.sort((a,b)=> useMatch? b.m.score-a.m.score : (relevance(b.j,f.q)-relevance(a.j,f.q)) || ((a.j.postedDays??999)-(b.j.postedDays??999)));
    $('#res-count').textContent=`${fmt(list.length)} وظيفة`;
    const sug = (f.q && list.length===0)? suggest(f.q):null;
    $('#suggest').innerHTML = sug? `مفيش نتايج لـ«${esc(f.q)}». قصدك <a href="#" data-sug="${esc(sug)}">${esc(sug)}</a>؟`:'';
    $('#list').innerHTML = list.length? list.map(x=>jobCard(x.j,{match:x.m})).join('') : '<div class="empty">مفيش وظايف مطابقة. جرّب تشيل فلتر أو تدوّر بكلمة أوسع.</div>';
    const s=$('#suggest a'); if(s) s.onclick=e=>{e.preventDefault(); f.q=s.dataset.sug; $('#f-q').value=f.q; draw();};
  };
  $('#f-q').addEventListener('input',e=>{ f.q=e.target.value; draw(); });
  $('#f-track').addEventListener('change',e=>{ f.track=e.target.value; draw(); });
  $('#f-level').addEventListener('change',e=>{ f.level=e.target.value; draw(); });
  $('#f-city').addEventListener('change',e=>{ f.city=e.target.value; draw(); });
  $('#f-source').addEventListener('change',e=>{ f.source=e.target.value; draw(); });
  $('#f-remote').addEventListener('change',e=>{ f.remote=e.target.checked; draw(); });
  $('#f-fresh').addEventListener('change',e=>{ f.fresh=e.target.checked; draw(); });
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
function renderJob(){
  const id=new URLSearchParams(location.search).get('id');
  const j=S.jobs.find(x=>x.id===id);
  if(!j){ $('#job-body').innerHTML='<div class="empty">الوظيفة مش موجودة في الفهرس.</div>'; return; }
  document.title=`${j.title} — ${j.company}`;
  const m=hasProfile()?profileMatch(j):null;
  $('#job-body').innerHTML=`
   <div>
     <div class="panel">
       <div class="eyebrow">${esc(j.trackLabel)} · ${LV[j.level]||'—'}</div>
       <h1 class="big" style="font-size:32px;margin-top:14px">${esc(j.title)}</h1>
       <div class="co" style="color:var(--mu);margin-top:6px">${esc(j.company)} · ${esc(j.city)}${j.country==='GULF'?' · الخليج':''}</div>
       <div class="meta" style="display:flex;gap:7px;flex-wrap:wrap;margin-top:14px">${statusChip(j)}<span class="chip">${ago(j.postedDays)}</span>${j.remote==='remote'?'<span class="chip blue">عن بعد</span>':''}<span class="chip">${esc(j.sourceLabel)}</span></div>
       ${j.desc?`<div class="prose">${esc(j.desc)}</div>`:'<div class="note">الوصف الكامل موجود على صفحة الشركة. الوظيفة متجمعة من فيد رسمي، واللينك الأصلي تحت.</div>'}
     </div>
   </div>
   <aside>
     <div class="panel">
       <div class="kv">
         <div><span class="muted">الشركة</span><b>${esc(j.company)}</b></div>
         <div><span class="muted">المدينة</span><b>${esc(j.city||'—')}</b></div>
         <div><span class="muted">المستوى</span><b>${LV[j.level]||'—'}</b></div>
         <div><span class="muted">الراتب</span><b>${j.salary?esc(j.salary):'غير معلن'}</b></div>
         <div><span class="muted">نوع الشغل</span><b>${j.remote==='remote'?'عن بعد':'من المكتب'}</b></div>
         <div><span class="muted">المصدر</span><b>${esc(j.sourceLabel)}</b></div>
       </div>
       ${m?`<div style="margin-top:16px"><div class="score">${m.score}<small>نسبة المطابقة لبروفايلك</small></div></div>`:''}
       <a class="btn primary" style="width:100%;justify-content:center;margin-top:16px" href="${esc(j.url)}" target="_blank" rel="noopener">افتح الوظيفة في المصدر ↗</a>
       <div class="small muted" style="margin-top:10px">اللينك ده بيوّدي لصفحة الوظيفة عند المصدر (الشركة أو Jooble).</div>
     </div>
     <div class="panel" style="margin-top:14px">
       <div class="small muted">المهارات اللي اتقرأت من الوظيفة</div>
       <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${j.skills.map(s=>`<span class="chip warm">${esc(s)}</span>`).join('')||'<span class="muted small">مفيش مهارات واضحة في نص الوظيفة.</span>'}</div>
     </div>
   </aside>`;
}

/* ---------- sources ---------- */
function renderSources(){
  const by={}; for(const j of S.jobs){ by[j.source]=by[j.source]||{n:0,eg:0,gulf:0,open:0}; by[j.source].n++; j.country==='EG'?by[j.source].eg++:by[j.source].gulf++; if(j.status==='open')by[j.source].open++; }
  const rows=Object.entries(by).sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>`<tr><td>${esc(SRC[k]||k)}</td><td>${fmt(v.n)}</td><td>${fmt(v.eg)}</td><td>${fmt(v.gulf)}</td><td>${fmt(v.open)}</td></tr>`).join('');
  $('#src-table').innerHTML=rows;
  $('#src-total').textContent=fmt(S.jobs.length);
  const comps=Object.entries(S.jobs.reduce((a,j)=>{a[j.company]=(a[j.company]||0)+1;return a;},{})).sort((a,b)=>b[1]-a[1]);
  $('#companies').innerHTML=comps.map(([c,n])=>`<span class="chip">${esc(c)} · ${n}</span>`).join('');
}

/* ---------- freshness (honest timer tied to the real rebuild schedule) ---------- */
async function freshness(){
  let meta=null;
  try{ const r=await fetch('data/meta.json?t='+Date.now(),{cache:'no-store'}); meta=await r.json(); }catch(e){ return; }
  if(!meta||!meta.slots) return;
  const bar=document.createElement('div'); bar.id='freshbar'; bar.className='freshbar';
  document.body.prepend(bar);
  const gen=new Date(meta.generatedAt);
  const T=d=>d.toLocaleString('ar-EG',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'});
  const nextRun=()=>{ const now=new Date();
    for(let i=0;i<10;i++){ for(const [h,m] of meta.slots){ const c=new Date(now); c.setDate(now.getDate()+i); c.setHours(h,m,0,0); if(c>now) return c; } }
    return null; };
  function paint(){
    const nr=nextRun(); const diff=nr?Math.max(0,nr-Date.now()):0;
    const N=v=>v.toLocaleString('ar-EG',{useGrouping:false});
    const hh=N(Math.floor(diff/3600000)), mm=N(Math.floor((diff%3600000)/60000));
    bar.innerHTML='<span class="fb-i">آخر تحديث للفهرس: <b>'+T(gen)+'</b></span>'
      +'<span class="fb-d">·</span>'
      +'<span class="fb-i">التحديث القادم: <b>'+(nr?T(nr):'—')+'</b> بعد '+hh+' ساعة و'+mm+' دقيقة</span>'
      +'<span class="fb-d">·</span>'
      +'<span class="fb-n">الفهرس بيتحدّث '+N(meta.slots.length)+' مرات في اليوم (حد Jooble ١٠٠ طلب)، والصفحة بتتأكد لو فيه جديد كل '+N(meta.checkMinutes)+' دقيقة.</span>';
  }
  paint(); setInterval(paint,30000);
  const poll=async()=>{ try{ const r=await fetch('data/meta.json?t='+Date.now(),{cache:'no-store'}); const m=await r.json();
    if(m.generatedAt!==meta.generatedAt){ location.reload(); } }catch(e){} };
  setInterval(poll,(meta.checkMinutes||10)*60000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) poll(); });
}

boot().then(freshness);
