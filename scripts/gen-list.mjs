// Build slim list shards + stats-rich meta.json for instant first paint.
import fs from 'node:fs';
const SRC='data/jobs.json';
const OUT='data';
const jobs=JSON.parse(fs.readFileSync(SRC,'utf8'));
const GULF=['SA','AE','KW','QA','BH','OM'];
const KEEP=['id','source','sourceLabel','company','title','city','country','countryCode','countryLabel','remote','employment','level','postedAt','postedDays','status','url','tags','track','trackLabel','skills','salary','salaryNum','salaryEGPLo','salaryEGPHi','salaryCur','salaryPer','snippet','hasDesc','descLen','kind','relocation'];
const rank=j=>j.countryCode==='EG'?0:(GULF.includes(j.countryCode)?1:(j.relocation?2:(j.remote==='remote'?3:4)));
const slim=j=>{const o={};for(const k of KEEP){if(j[k]!==undefined&&j[k]!==null&&j[k]!=='')o[k]=k==='snippet'?String(j[k]).slice(0,260):j[k];}return o;};
const sorted=jobs.slice().sort((a,b)=>rank(a)-rank(b)||((a.postedDays??999)-(b.postedDays??999)));
const s0=sorted.slice(0,400).map(slim);
const s1=sorted.slice(400,3000).map(slim);
const s2=sorted.slice(3000).map(slim);
fs.writeFileSync(`${OUT}/list-0.json`,JSON.stringify(s0));
fs.writeFileSync(`${OUT}/list-1.json`,JSON.stringify(s1));
fs.writeFileSync(`${OUT}/list-2.json`,JSON.stringify(s2));
const old=JSON.parse(fs.readFileSync(`${OUT}/meta.json`,'utf8'));
const meta={...old,
  jobs:jobs.length,
  egypt:jobs.filter(j=>j.countryCode==='EG').length,
  gulf:jobs.filter(j=>GULF.includes(j.countryCode)).length,
  travel:jobs.filter(j=>j.relocation).length,
  sources:new Set(jobs.map(j=>j.source)).size,
  shards:3};
fs.writeFileSync(`${OUT}/meta.json`,JSON.stringify(meta,null,1));
const kb=p=>Math.round(fs.statSync(`${OUT}/${p}`).size/1024);
console.log(JSON.stringify({meta,sizes:{s0:kb('list-0.json'),s1:kb('list-1.json'),s2:kb('list-2.json'),jobs:kb('jobs.json')}}));
