// Workday: شركات عالمية عندها توظيف حقيقي في مصر. بنسأل CXS بتاع كل شركة عن وظايف "Egypt"،
// ونجيب الوصف الكامل من تفاصيل كل وظيفة. البيسنج بطيء عن قصد (طلب كل ثانية) لأن Workday بيرد 429 بسرعة.
import fs from 'node:fs';
const DATA='data/jobs.json', TENANTS='data/workday-tenants.json', PROBE='data/workday-probe.json';
const UA={'user-agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36','content-type':'application/json','accept':'application/json'};
const DELAY=Number(process.env.WD_DELAY_MS||900);
const MAX_JOBS=Number(process.env.WD_MAX_JOBS||40);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clean=s=>String(s||'')
  .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<br\s*\/?>/gi,'\n')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"').replace(/&#0?39;|&apos;/gi,"'").replace(/&[a-zA-Z]+;/g,' ')
  .replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
let tenants=[]; try{ tenants=JSON.parse(fs.readFileSync(TENANTS,'utf8')); }catch{}
if(process.env.WD_TENANTS) tenants=process.env.WD_TENANTS.split(',').map(s=>s.trim()).filter(Boolean).map(t=>({tenant:t}));
const WDS=['wd3','wd1','wd5','wd103','wd12','wd2'];
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const byId=new Map(jobs.map(j=>[j.id,j]));
const now=Date.now();
const probe=[];
let added=0, updated=0;

async function jpost(host,tenant,site,body){
  const r=await fetch(`https://${host}/wday/cxs/${tenant}/${site}/jobs`,{method:'POST',headers:UA,body:JSON.stringify(body)});
  if(r.status===429) throw new Error('429');
  if(!r.ok) return null;
  return r.json();
}
async function discover(t){
  for(const wd of (t.wd?[t.wd]:WDS)){
    const host=`${t.tenant}.${wd}.myworkdayjobs.com`;
    try{
      const r=await fetch(`https://${host}`,{headers:UA,redirect:'follow'});
      if(r.status===429) throw new Error('429');
      if(!r.ok) continue;
      const m=/\/en-US\/([^\/?#]+)/.exec(r.url);
      const site=t.site||(m&&m[1]);
      if(!site) continue;
      return {host,wd,site};
    }catch(e){ if(String(e.message)==='429') throw e; }
    finally{ await sleep(DELAY); }
  }
  return null;
}
for(const t of tenants){
  let found=null, total=null, sample=null;
  try{
    found=t.host&&t.site?{host:t.host,wd:t.wd,site:t.site}:await discover(t);
    if(found){
      const d=await jpost(found.host,t.tenant,found.site,{appliedFacets:{},limit:20,offset:0,searchText:'Egypt'});
      await sleep(DELAY);
      if(d){
        total=d.total||0;
        sample=(d.jobPostings||[]).slice(0,3).map(p=>({title:p.title,loc:p.locationsText,path:p.externalPath}));
        if(total>0){
          let off=0; const all=[];
          while(off<Math.min(total,MAX_JOBS)){
            const page=off===0?d:await jpost(found.host,t.tenant,found.site,{appliedFacets:{},limit:20,offset:off,searchText:'Egypt'});
            await sleep(DELAY);
            all.push(...((page&&page.jobPostings)||[]));
            if(!page||!(page.jobPostings||[]).length) break;
            off+=20;
          }
          for(const p of all){
            const id='workday-'+t.tenant+'-'+String(p.externalPath||p.bulletFields?.[0]||'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(-60);
            let desc='', startDate=null;
            try{
              const rr=await fetch(`https://${found.host}/wday/cxs/${t.tenant}/${found.site}${p.externalPath}`,{headers:UA});
              await sleep(DELAY);
              if(rr.ok){ const dd=await rr.json(); const info=dd.jobPostingInfo||{}; desc=clean(info.jobDescription); startDate=info.startDate||null; }
            }catch{}
            // postedDays: التاريخ الحقيقي من تفاصيل الوظيفة لو موجود، وإلا من نص postedOn
            let days=null;
            if(startDate&&/^\d{4}-\d{2}-\d{2}/.test(String(startDate))){ days=Math.max(0,Math.floor((now-new Date(String(startDate).slice(0,10)).getTime())/86400000)); }
            else if(typeof p.postedOn==='string'){
              const t2=String(p.postedOn).toLowerCase();
              if(/today|just posted/.test(t2)) days=0;
              else if(/yesterday/.test(t2)) days=1;
              else { const mDays=/(\d+)\+?\s*days?\s*ago/.exec(t2); const mMon=/(\d+)\+?\s*months?\s*ago/.exec(t2);
                if(mDays) days=Number(mDays[1]); else if(mMon) days=Number(mMon[1])*30; }
            }
            if(!desc) desc=clean(p.title);
            const loc=String(p.locationsText||'');
            const city=(loc.split(',')[0]||'').trim();
            const rec={id, source:'workday', sourceLabel:'Workday', company:t.name||t.tenant, title:p.title||'',
              city, country:'Egypt', countryCode:'EG', countryLabel:'مصر', remote:/remote/i.test(loc)?'remote':'', employment:'', level:null,
              postedAt:startDate?String(startDate).slice(0,10):null, postedDays:days,
              status:'open', url:`https://${found.host}/en-US/${found.site}${p.externalPath}`, tags:[], track:null, trackLabel:null, skills:[],
              salary:null, salaryNum:null, salaryCur:null, salaryPer:null,
              snippet:desc.slice(0,200), desc, descLen:desc.length, hasDesc:desc.length>=600, kind:null, relocation:false};
            if(!rec.title) continue;
            const prev=byId.get(id);
            if(prev){ byId.set(id,{...prev,...rec,level:prev.level||null,arTitle:prev.arTitle,reqs:prev.reqs}); updated++; }
            else { byId.set(id,rec); added++; }
          }
        }
      }
    }
  }catch(e){ probe.push({tenant:t.tenant, error:String(e.message).slice(0,30)}); continue; }
  probe.push({tenant:t.tenant, host:found&&found.host, site:found&&found.site, egypt:total, sample});
  console.log(JSON.stringify(probe[probe.length-1]));
}
fs.writeFileSync(DATA,JSON.stringify([...byId.values()]));
let prev={}; try{ prev=JSON.parse(fs.readFileSync(PROBE,'utf8')); }catch{}
fs.writeFileSync(PROBE,JSON.stringify({at:new Date().toISOString(), results:probe, merged:{...(prev.merged||{}), ...Object.fromEntries(probe.map(p=>[p.tenant,p.egypt||0]))}}));
console.log('SUMMARY',JSON.stringify({added,updated,withEgypt:probe.filter(p=>p.egypt>0).map(p=>[p.tenant,p.egypt])}));
