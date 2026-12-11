// ⛔ متوقف بقرار محمد (١١ ديسمبر ٢٠٢٦) — الـworkflow مش بينده الملف ده.
// السبب: Jooble بيرجع snippet قصير بس، وصفحاته (eg.jooble.org) بترجع 403 لأي طلب مش من متصفح،
// فمفيش وظيفة منه تعدّي بوابة الـ٦٠٠ حرف. النتيجة كانت ٧٥ طلب في اليوم وصفر وظيفة منشورة.
// يرجع إمتى: لو Jooble ضاف الوصف الكامل في الـAPI، أو سمح بقراءة صفحات الوظايف،
// أو لو محمد قرر ينشر وظايفه بوصف مختصر معلَّم (ده بيكسر قاعدة الـ٦٠٠ حرف).
// Refreshes the Egypt slice of the index from the Jooble REST API.
// Runs in GitHub Actions; the key comes from the JOOBLE_KEY repository secret.
import fs from 'node:fs';
import { noteRequests, noteLimit } from './limits.mjs';
const KEY=process.env.JOOBLE_KEY;
if(!KEY){ console.log('no JOOBLE_KEY secret set - skipping Jooble this run (other sources still refresh)'); process.exit(0); }
const NOW=new Date();
const DATA='data/jobs.json', META='data/meta.json';
const SKILLS=[['React',/\breact(\.js|js)?\b/i],['Next.js',/next\.?js/i],['TypeScript',/typescript/i],['JavaScript',/javascript|\bjs\b/i],['Node.js',/node\.?js/i],['Vue',/\bvue\b/i],['Angular',/angular/i],['.NET',/\.net\b|asp\.net/i],['C#',/c#/i],['Java',/\bjava\b/i],['Spring',/spring/i],['Python',/\bpython\b/i],['Django',/django/i],['FastAPI',/fastapi/i],['PHP',/\bphp\b/i],['Laravel',/laravel/i],['Golang',/\bgolang\b/i],['Kotlin',/kotlin/i],['Swift',/\bswift\b/i],['Flutter',/flutter/i],['React Native',/react native/i],['Android',/android/i],['iOS',/\bios\b/i],['SQL',/\bsql\b/i],['PostgreSQL',/postgres/i],['MongoDB',/mongo/i],['Redis',/redis/i],['Docker',/docker/i],['Kubernetes',/kubernetes|k8s/i],['AWS',/\baws\b|amazon web services/i],['Azure',/\bazure\b/i],['GCP',/\bgcp\b|google cloud/i],['CI/CD',/ci\/cd|jenkins|github actions|gitlab ci/i],['Git',/\bgit\b/i],['Linux',/linux/i],['Terraform',/terraform/i],['REST APIs',/rest(ful)? api|\brest\b/i],['GraphQL',/graphql/i],['Microservices',/microservice/i],['Kafka',/kafka/i],['HTML/CSS',/html|css/i],['Tailwind',/tailwind/i],['Figma',/figma/i],['UI/UX',/ui\/ux|\bux\b|user experience/i],['Design Systems',/design system/i],['Prototyping',/prototyp/i],['Motion Graphics',/motion|animation/i],['SEO',/\bseo\b/i],['Google Ads',/google ads|adwords|google analytics/i],['Meta Ads',/meta ads|facebook ads/i],['Content Marketing',/content marketing|copywrit|content creation/i],['Social Media',/social media/i],['Brand Strategy',/brand/i],['CRM',/\bcrm\b|salesforce|hubspot/i],['Excel',/excel/i],['Power BI',/power bi/i],['Tableau',/tableau/i],['Data Analysis',/data analy|analytics/i],['Data Visualization',/data visuali|dashboard/i],['Machine Learning',/machine learning|\bml\b/i],['TensorFlow',/tensorflow/i],['PyTorch',/pytorch/i],['Pandas',/pandas/i],['Airflow',/airflow/i],['Spark',/spark/i],['ETL',/\betl\b|data pipeline/i],['NLP',/\bnlp\b|natural language/i],['Jira',/jira/i],['Agile/Scrum',/agile|scrum/i],['Testing',/unit test|automation|selenium|cypress|jest|\bqa\b|quality assurance/i],['Security',/security|penetration|infosec/i],['Accounting',/accounting|bookkeep|reconcil|payable|receivable/i],['Tax/VAT',/\bvat\b|\btax\b/i],['Audit',/audit/i],['Financial Reporting',/financial report|financial statement/i],['Odoo',/odoo/i],['SAP',/\bsap\b/i],['Recruitment',/recruit|talent acquisition/i],['HR Operations',/human resources|\bhr\b|people ops/i],['Payroll',/payroll/i],['Sales',/\bsales\b|business development|account manager/i],['Negotiation',/negotiat/i],['Customer Service',/customer service|customer support|call center/i],['English C1+',/\bc1\b|\bc2\b|fluent english/i],['Operations',/operations|logistics|supply chain|warehouse|procurement/i],['Project Management',/project manage|\bpmp\b/i],['AutoCAD',/autocad/i],['Civil/Structural',/civil|structural/i],['Mechanical',/mechanical/i],['Electrical',/electrical/i],['Payments',/payments?\b|fintech|checkout/i],['Fintech',/fintech|banking/i]];
const TW={software:/developer|software|engineer|programmer|frontend|front-end|backend|back-end|full ?stack|devops|\bsre\b|mobile|android|\bios\b|flutter|\bqa\b|tester|\.net|java\b|php|python|react|node|golang|wordpress|integration|api|cloud|platform|infrastructure|security/i,data:/data analyst|data scien|business intelligence|\bbi\b|analytics|machine learning|artificial intelligence|\bai\b|database administrator|\bdba\b/i,design:/designer|design\b|ui\/ux|\bui\b|\bux\b|graphic|motion|art director|visual|brand design/i,marketing:/marketing|seo|social media|content|media buyer|digital|brand|communications|copywriter|growth/i,sales:/sales|business development|account manager|telesales|key account|partnerships|retail/i,support:/customer service|customer support|call center|contact center|customer care|technical support|help ?desk|customer success/i,finance:/accountant|finance|financial|audit|\btax\b|treasury|bookkeep|payroll|fp&a/i,hr:/human resources|\bhr\b|recruit|talent|personnel|people/i,operations:/operations|logistics|supply chain|warehouse|procurement|production|planner|inventory|shipping|fulfillment/i,engineering:/civil|mechanical|electrical|structural|architect|site engineer|hvac|maintenance|quantity survey/i};
const TAR={software:'هندسة البرمجيات',data:'البيانات والذكاء الاصطناعي',design:'التصميم',marketing:'التسويق',sales:'المبيعات',support:'دعم العملاء',finance:'المالية والمحاسبة',hr:'الموارد البشرية',operations:'التشغيل واللوجستيات',engineering:'الهندسة',other:'وظائف أخرى'};
const TRACK_ORDER=['software','data','design','marketing','sales','support','operations','finance','hr','engineering','other'];
function trackOf(t){ let best='other',bs=0; for(const k of Object.keys(TW)){ if(TW[k].test(t)){ const s=(t.match(new RegExp(TW[k].source,'gi'))||[]).length; if(s>bs){bs=s;best=k;} } } return best; }
function skillsOf(t){ const o=[]; for(const [n,re] of SKILLS) if(re.test(t)) o.push(n); return o; }
function levelOf(title,extra=''){ const t=(title+' '+extra).toLowerCase();
  if(/\b(principal|head of|director|vp|chief|cto|lead|staff)\b/.test(t)) return 'lead';
  if(/\b(senior|sr\.?)\b/.test(t)) return 'senior';
  if(/\b(junior|jr\.?|intern|trainee|fresh|graduate|entry)\b/.test(t)) return 'entry';
  return 'mid'; }
const COUNTRY_RULES=[
 ['EG','مصر','🇪🇬',/egypt|cairo|giza|alexandria|maadi|nasr|heliopolis|october|zamalek|sheikh zayed|mokattam|katameya|shubra|suez|mansoura|tanta|ismailia|port said|zagazig|beni su|smart village|mohandeseen|new cairo|ain shams|nozha|downtown|abourawash|ramadan|upper egypt|smouha|dokki|haram|faisal|rehab|shorouk|badr|obour|qalyub|minya|asyut|sohag|qena|luxor|aswan|hurghada|sharm|dahab|damietta|kafr el|fifth settlement/i],
 ['SA','السعودية','🇸🇦',/saudi|riyadh|jeddah|jiddah|dammam|khobar|dhahran|madinah|medina|makkah|mecca|neom|abha|tabuk|jazan|qassim|buraidah|yanbu|jubail|\bhail\b|\bksa\b/i],
 ['AE','الإمارات','🇦🇪',/\buae\b|emirates|dubai|abu dhabi|sharjah|ajman|al ain|ras al khaimah|fujairah|umm al/i],
 ['KW','الكويت','🇰🇼',/kuwait/i],
 ['QA','قطر','🇶🇦',/qatar|doha|lusail/i],
 ['BH','البحرين','🇧🇭',/bahrain|manama/i],
 ['OM','عمان','🇴🇲',/\boman\b|muscat|salalah/i],
 ['JO','الأردن','🇯🇴',/jordan|amman/i]];
const countryOf=loc=>{ const t=String(loc||''); for(const [code,label,flag,re] of COUNTRY_RULES) if(re.test(t)) return {code,label,flag}; return null; };
const EGYPT=/egypt|cairo|giza|alexandria|maadi|new cairo|nasr city|6th of october|sheikh zayed|smart village|zagazig|suez|tanta|mansoura|aswan|luxor|port said|ismailia/i;
const BOARD_SRC=/joinrs|jobsbylevel|manatal|myworkdayjobs|smartrecruiters|zoho|teamtailor|breezy|energyjobsearch|borderlessdevs|talent\.com|indeed|wuzzuf|bayt|forasna|tanqeeb|jooble|gulftalent|laimoon|drjobs|jobzella|akhtaboot|oracle\.com|icims|recruitee|personio|bamboohr|jobvite|taleo|successfactors|workday|jazzhr|workable|greenhouse|lever|ashby/i;
function brandFromDomain(s){ if(!s) return null; const d=String(s).toLowerCase(); if(BOARD_SRC.test(d)) return null; const parts=d.split('.').filter(Boolean); const lab=parts.length>1?parts[parts.length-2]:parts[0]; if(!lab||lab.length<3) return null; return lab.charAt(0).toUpperCase()+lab.slice(1); }
const KEYWORDS=["software engineer","developer","frontend","backend","data analyst","data engineer","devops","machine learning","designer","ui ux","marketing","digital marketing","sales","accountant","finance","human resources","customer service","operations","logistics","civil engineer","mechanical engineer","electrical engineer","product manager","quality assurance","call center","pharmacist","nurse","teacher",
"data scientist","business analyst","product designer","graphic designer","sales executive","marketing specialist","financial analyst","hr specialist","procurement","warehouse","receptionist","secretary","translator","content writer","social media specialist","video editor","photographer","lawyer","auditor","bank","insurance","real estate","supply chain","ecommerce","it support","network engineer","system administrator","cybersecurity","mobile developer","php developer","wordpress","chef","barista","technician","electrician","driver","safety officer","quality control","production engineer","retail","telesales","project coordinator","business development","marketing manager","sales manager","logistics coordinator","merchandiser","store manager","motion graphics","seo","media buyer","recruiter","training","admin","data entry","accounting","audit","tax","payroll","customer support","technical support","site engineer","architect","draftsman","maintenance","hotel","restaurant","tourism","airline","medical representative","dentist","lab technician","social worker","legal","banking","fintech","telecom","automotive","fashion","furniture","factory","packaging","agriculture","energy","solar","oil and gas","construction","interior design","3d artist","game developer","embedded","robotics","qa engineer","business intelligence","sql","excel","power bi","sap","odoo","erp","logistics manager","fleet","shipping","customs","export","import","public relations","event planner","coordinator","supervisor","manager","director","intern","fresh graduate"];
const BUDGET=24;
const QUERIES=[]; for(const kw of KEYWORDS) for(const page of ['1','2']) QUERIES.push({kw,page});
function cairoParts(d){ const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).formatToParts(d); const g=t=>+p.find(x=>x.type===t).value; return {y:g('year'),m:g('month'),d:g('day'),h:g('hour'),mi:g('minute'),s:g('second')}; }
function wallToUtc(w){ const target=Date.UTC(w.y,w.m-1,w.d,w.h,w.mi||0,0); let T=target; for(let i=0;i<3;i++){ const c=cairoParts(new Date(T)); T+=target-Date.UTC(c.y,c.m-1,c.d,c.h,c.mi,c.s); } return T; }
function nextSlot(now,slots){ const c=cairoParts(new Date(now)); for(let k=0;k<4;k++){ const d=new Date(Date.UTC(c.y,c.m-1,c.d+k)); const dd={y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate()}; for(const [h,mi] of slots){ const T=wallToUtc({...dd,h,mi}); if(T>now+2000) return T; } } return now+3600000; }
function stripHtml(s){ let t=String(s||'');
  t=t.replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#0?39;|&#x27;|&apos;/gi,"'").replace(/&#(\d+);/g,(m,d)=>String.fromCharCode(+d)).replace(/&[a-zA-Z]+;/g,' ');
  t=t.replace(/<[^>]*>/g,' '); return t.replace(/\s+/g,' ').trim(); }
const jobs=JSON.parse(fs.readFileSync(DATA,'utf8'));
const byId=new Map(jobs.map(j=>[j.id,j]));
let added=0, updated=0, reqs=0, cursor=0;
const meta0=JSON.parse(fs.readFileSync(META,'utf8'));
cursor=(meta0.qcursor||0)%QUERIES.length;
for(let i=0;i<BUDGET;i++){
  const q=QUERIES[(cursor+i)%QUERIES.length];
  const kw=q.kw;
  const r=await fetch(`https://eg.jooble.org/api/${KEY}`,{method:'POST',headers:{'content-type':'application/json','user-agent':'sekka-index/1.0'},body:JSON.stringify({keywords:kw,location:'Egypt',page:q.page,companysearch:'false'})});
  reqs++;
  if(r.status===429){ console.error('daily limit reached'); noteLimit('jooble',{http:429,message:'daily limit reached (100/day per key)',stopped:true}); cursor=(cursor+i)%QUERIES.length; break; }
  if(!r.ok && /quota|rate limit|exceeded/i.test(await r.clone().text().catch(()=>''))){ noteLimit('jooble',{http:r.status,message:'quota text in response',stopped:false}); }
  if(!r.ok){ console.error('http',r.status,kw); continue; }
  const j=await r.json();
  for(const x of (j.jobs||[])){
    const loc=x.location||''; if(!EGYPT.test(loc)) continue;
    const cc=countryOf(loc)||{code:'EG',label:'مصر',flag:'🇪🇬'};
    const company=(x.company||'').trim()||brandFromDomain(x.source);
    if(!company||/confidential|^n\/?a$/i.test(company)) continue;
    const title=(x.title||'').trim(); if(!title) continue;
    const days=x.updated? Math.max(0,Math.round((NOW-new Date(x.updated))/86400000)):null;
    const rec={id:'jooble-'+x.id, source:'jooble', sourceLabel:'Jooble', company, title,
      city:(loc.split(/[,(]/)[0]||'').trim(), country:cc.code, countryCode:cc.code, countryLabel:cc.label, flag:cc.flag, remote:/remote|anywhere/i.test(loc)?'remote':'onsite', employment:x.type||'',
      level:levelOf(title), postedAt:x.updated?new Date(x.updated).toISOString().slice(0,10):null, postedDays:days,
      status:days===null?'unknown':days<=21?'open':'old', url:x.link, tags:[x.source].filter(Boolean),
      track:trackOf(title+' '+(x.snippet||'')), skills:skillsOf(title+' '+(x.snippet||'')),
      salary:(x.salary&&String(x.salary).trim())?String(x.salary).trim():null,
      snippet:stripHtml(x.snippet||'').slice(0,200), desc:stripHtml(x.snippet||'').slice(0,2000), sourceSite:x.source||null};
    rec.trackLabel=TAR[rec.track]||TAR.other;
    if(byId.has(rec.id)){ byId.set(rec.id,rec); updated++; } else { byId.set(rec.id,rec); added++; }
  }
}
let dropped=0;
for(const [id,j] of byId){ if(j.source==='jooble' && j.postedDays!==null && j.postedDays>60){ byId.delete(id); dropped++; } }
const out=[...byId.values()];
fs.writeFileSync(DATA,JSON.stringify(out));
const meta=JSON.parse(fs.readFileSync(META,'utf8'));
meta.generatedAt=NOW.toISOString(); meta.jobs=out.length; meta.egypt=out.filter(x=>x.countryCode==='EG').length;
meta.qcursor=(cursor+reqs)%QUERIES.length;
noteRequests('jooble',reqs);
const SLOTS=meta.slots&&meta.slots.length?meta.slots:[[8,0],[13,0],[18,0],[23,0]];
meta.nextRunAt=new Date(nextSlot(NOW.getTime(),SLOTS)).toISOString();
delete meta.note;
fs.writeFileSync(META,JSON.stringify(meta,null,1));
console.log(JSON.stringify({requests:reqs,added,updated,dropped,total:out.length,egypt:meta.egypt}));
