// Builds one static page per Egyptian governorate from data/jobs.json.
// Pages with fewer than 3 jobs point visitors at the nearest governorate instead.
import fs from 'node:fs';

const GOV = [
  ['cairo','القاهرة',['cairo','new cairo','nasr city','maadi','heliopolis','zamalek','downtown','kattameya','one kattameya','fifth settlement','tagamoa','sheraton','mokattam','rehab','shorouk','ain shams','abbasia','shubra','helwan','nozha','cairo governorate','cairo office','cairo. egypt','maadi as sarayat al gharbeyah','new cairo city','new cairo city, cairo governorate, egypt','new cairo 3','misr elgdida','cario','el nozha','el zamalek','zahraa nasr city']],
  ['giza','الجيزة',['giza','new giza','6th of october','6th of october city','october gardens','sheikh zayed','el sheikh zayed city','sheikh zayed city','haram','faisal','dokki','mohandeseen','smart village','abourawash','imbaba','hadayek al ahram','mohandessin','al dokki','elsheikh zayed','abou rawash']],
  ['alexandria','الإسكندرية',['alexandria','smouha','sidi gaber','borg el arab','amreya','agami','montazah']],
  ['qalyubia','القليوبية',['banha','benha','shubra el kheima','qalyub','obour','al obour city','khanka','qaha','tokh']],
  ['dakahlia','الدقهلية',['mansoura','el mansoura','mit ghamr','talkha','belqas','dekernes','aga','gamasa']],
  ['sharqia','الشرقية',['zagazig','10th of ramadan','tenth of ramadan','10th of ramadan city','belbeis','minya al qamh','abu kabir','fakuos','hehia']],
  ['gharbia','الغربية',['tanta','mahalla','el mahalla el kubra','kafr el zayat','samannoud','zefta','bassion']],
  ['monufia','المنوفية',['shebin el kom','menouf','ashmoun','quwaysna','sadat city','el sadat city','bagour','tala']],
  ['beheira','البحيرة',['damanhour','kafr el dawwar','rashid','rosetta','badr city','badr','itay el barud','abu hummus','hosh essa']],
  ['kafr-el-sheikh','كفر الشيخ',['kafr el sheikh','desouk','fuwwah','sidi salem','baltim']],
  ['damietta','دمياط',['damietta','new damietta','new damietta city','ras el bar','faraskour']],
  ['port-said','بورسعيد',['port said','portsaid']],
  ['ismailia','الإسماعيلية',['ismailia','fayed','qantara']],
  ['suez','السويس',['suez','ain sokhna']],
  ['north-sinai','شمال سيناء',['arish','el arish','bir al abd']],
  ['south-sinai','جنوب سيناء',['sharm el sheikh','sharm el-sheikh','dahab','nuweiba','saint catherine','ras sedr','taba']],
  ['fayoum','الفيوم',['fayoum','faiyum','itsa','senores']],
  ['beni-suef','بني سويف',['beni suef','beni sweif','wasta','nasser']],
  ['minya','المنيا',['minya','el minya','mallawi','samalout','beni mazar','maghagha']],
  ['asyut','أسيوط',['asyut','assiut','asuit','abnoub','dairut','manfalut']],
  ['sohag','سوهاج',['sohag','sahawag','tahta','girga','akhmim','sohag al gadida city']],
  ['qena','قنا',['qena','qina','nag hammadi','qift']],
  ['luxor','الأقصر',['luxor','armant','esna']],
  ['aswan','أسوان',['aswan','kom ombo','edfu','abu simbel']],
  ['red-sea','البحر الأحمر',['hurghada','safaga','marsa alam','el gouna','quseir','ras ghareb']],
  ['new-valley','الوادي الجديد',['kharga','dakhla','farafra','bahariya oasis']],
  ['matrouh','مطروح',['marsa matrouh','matrouh','siwa','el alamein','alamein','dabaa','hammam']]
];
const KEEP=['id','source','sourceLabel','company','title','city','countryCode','countryLabel','remote','level','postedDays','url','skills','snippet','relocation','kind','track','trackLabel','salary','salaryNum','salaryEGPLo','salaryEGPHi','salaryCur','salaryPer','hasDesc','descLen','arTitle','reqs','levelSrc'];
const slim=j=>{const o={};for(const k of KEEP){if(j[k]!==undefined&&j[k]!==null&&j[k]!=='')o[k]=k==='snippet'?String(j[k]).slice(0,240):j[k];}return o;};

const jobs=JSON.parse(fs.readFileSync('data/jobs.json','utf8'));
const eg=jobs.filter(j=>j.countryCode==='EG');
const lookup=new Map();
for(const [slug,name,aliases] of GOV) for(const a of aliases) lookup.set(a,slug);
const buckets=new Map(GOV.map(g=>[g[0],[]]));
const unmatched=[];
for(const j of eg){
  const c=String(j.city||'').toLowerCase().trim();
  const slug=lookup.get(c);
  if(slug) buckets.get(slug).push(j); else unmatched.push(j);
}
fs.mkdirSync('data/gov',{recursive:true});
const index=[];
const byCount=GOV.map(g=>[g[0],buckets.get(g[0]).length]).sort((a,b)=>b[1]-a[1]);
for(const [slug,name] of GOV){
  const list=buckets.get(slug).sort((a,b)=>((a.postedDays??999)-(b.postedDays??999))||((b.descLen||0)-(a.descLen||0)));
  let out=list;
  if(list.length<3){
    const extra=[];
    for(const [s,c] of byCount){ if(s===slug||c===0) continue; extra.push(...buckets.get(s)); if(extra.length>=20) break; }
    out=list.concat(extra.sort((a,b)=>((a.postedDays??999)-(b.postedDays??999))||((b.descLen||0)-(a.descLen||0)))).slice(0,20);
  }
  fs.writeFileSync(`data/gov/${slug}.json`,JSON.stringify(out.slice(0,80).map(slim)));
  index.push({slug,name,count:list.length});
}
fs.writeFileSync('data/gov.json',JSON.stringify({index,unmatched:unmatched.length,total:eg.length}));

// one HTML page per governorate
const near=(slug)=>{ const me=index.find(x=>x.slug===slug); const others=index.filter(x=>x.slug!==slug).sort((a,b)=>b.count-a.count); return others.slice(0,3); };
for(const {slug,name,count} of index){
  const neighbours=near(slug).map(g=>`<a href="${g.slug}/">${g.name} (${g.count})</a>`).join(' · ');
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta http-equiv="Cache-Control" content="no-cache, must-revalidate">
<meta name="viewport" content="width=device-width,initial-scale=1">
<base href="../">
<title>وظايف في ${name} — محدّثة النهاردة | سِكّة</title>
<meta name="description" content="كل وظايف ${name} المتاحة دلوقتي في مكان واحد، من أنظمة التوظيف الرسمية للشركات، بفلتر وبحث ومن غير تسجيل.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2317130e'/%3E%3Ccircle cx='16' cy='16' r='5' fill='%23d9a35f'/%3E%3C/svg%3E">
<link rel="stylesheet" href="assets/style.css">
<script src="assets/config.js"></script></head>
<body data-page="gov" data-gov="${slug}" data-gov-name="${name}" data-gov-count="${count}"><div id="freshbar" class="freshbar" aria-hidden="true"></div>
<div class="amb" aria-hidden="true"><i class="b1"></i><i class="b2"></i><i class="b3"></i><span class="grain"></span></div><div id="site-header"></div>
<main class="wrap">
  <section class="hero calm" style="padding:44px 0 10px">
    <span class="eyebrow">مصر · ${name}</span>
    <h1 class="big">وظايف في ${name} — محدّثة النهاردة</h1>
    <p class="lede">${count>=3?`لقيتلك <b>${count}</b> وظيفة في ${name} النهاردة.`: `عدد الوظايف في ${name} لسه قليل — أقرب محافظات فيها شغل:`}</p>
    ${count>=3?'<div class="searchbar"><input id="gov-q" type="text" placeholder="دوّر جوه وظايف '+name+'…"></div>':`<p class="lede">${neighbours}</p>`}
    <div id="gov-alert"></div>
  </section>
  <section class="sect" style="margin-top:18px"><div class="jobs" id="gov-jobs"></div></section>
</main>
<div id="site-footer"></div>
<script src="assets/app.js"></script></body></html>`;
  fs.mkdirSync('governorates',{recursive:true});
  fs.writeFileSync(`governorates/${slug}.html`,html);
  fs.mkdirSync(`governorates/${slug}`,{recursive:true});
  fs.writeFileSync(`governorates/${slug}/index.html`,html.replace('<base href="../">','<base href="../../">'));
}
const thin=index.filter(g=>g.count<3).length;
console.log(JSON.stringify({governorates:index.length,withJobs:index.filter(g=>g.count>0).length,thin,unmatched:unmatched.length,total:eg.length,top:index.slice().sort((a,b)=>b.count-a.count).slice(0,5)}));
