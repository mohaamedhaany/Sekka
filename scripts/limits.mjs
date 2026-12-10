// سجل حدود المزوّدين: كل 429 أو quota بيتسجل، ويتلخص في meta.limits لآخر 7 أيام.
import fs from 'node:fs';
const STATUS='data/status.json', META='data/meta.json';
const KEEP_MS=7*24*3600*1000;
const day=()=>new Date().toISOString().slice(0,10);
function read(){ try{ return JSON.parse(fs.readFileSync(STATUS,'utf8')); }catch{ return {updatedAt:null,events:[],requests:{}}; } }
function write(s){ s.updatedAt=new Date().toISOString(); fs.writeFileSync(STATUS,JSON.stringify(s)); }
const cut=Date.now()-KEEP_MS;
export function noteRequests(source,n){
  if(!n||n<=0) return;
  const s=read(); s.requests=s.requests||{};
  const d=day(); s.requests[d]=s.requests[d]||{};
  s.requests[d][source]=(s.requests[d][source]||0)+n;
  for(const k of Object.keys(s.requests)) if(new Date(k+'T00:00:00Z').getTime()<cut) delete s.requests[k];
  write(s);
}
export function noteLimit(source,{http=null,message='',kind='rate_limit',stopped=false}={}){
  const s=read(); s.events=s.events||[];
  s.events.push({t:new Date().toISOString(),source,kind,http,message:String(message).slice(0,200),run:stopped?'stopped':'continued'});
  s.events=s.events.filter(e=>new Date(e.t).getTime()>=cut).slice(-200);
  write(s);
  console.error('[limit]',source,http||'',kind,message);
}
export function rebuildLimits(){
  const s=read();
  const sources={};
  for(const [d,per] of Object.entries(s.requests||{})) for(const [src,n] of Object.entries(per)){
    const o=sources[src]=sources[src]||{requests:0,limits:0,lastLimitAt:null,lastMessage:null,lastRun:null};
    o.requests+=n;
  }
  for(const e of s.events||[]){
    const o=sources[e.source]=sources[e.source]||{requests:0,limits:0,lastLimitAt:null,lastMessage:null,lastRun:null};
    o.limits++; o.lastLimitAt=e.t; o.lastMessage=e.message||e.kind; o.lastRun=e.run;
  }
  const limits={windowDays:7,updatedAt:new Date().toISOString(),sources};
  try{
    const meta=JSON.parse(fs.readFileSync(META,'utf8'));
    meta.limits=limits;
    fs.writeFileSync(META,JSON.stringify(meta,null,1));
  }catch{}
  return limits;
}
