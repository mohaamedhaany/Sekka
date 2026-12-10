// كسر الكاش بالهاش: كل ملف أصول بياخد ?v=<أول ٨ حروف من sha256 للملف نفسه> على كل الصفحات.
// مفيش تايم ستامب ولا نسخة مكتوبة بإيد، فلو الملف ما اتغيرش اللينك يفضل زي ما هو، ولو اتغير بيتغير لوحده.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const hashOf=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0,8);
const pages=[];
(function walk(d){ for(const e of fs.readdirSync(d,{withFileTypes:true})){
  if(e.name==='.git'||e.name==='node_modules') continue;
  const p=path.join(d,e.name);
  if(e.isDirectory()) walk(p); else if(e.name.endsWith('.html')) pages.push(p);
}})('.');
// بريلود على الوزن الأساسي للعربي واللاتيني — الخطوط كلها محلية فالصفحة بتفرش بنفس الشكل أوفلاين.
const FONTS=['assets/fonts/plex-ar-400.woff2','assets/fonts/inter-400.woff2'];
let n=0; const used={};
for(const f of pages){
  let s=fs.readFileSync(f,'utf8');
  const orig=s;
  const mm=s.match(/href="((?:\.\.\/)*|\/Sekka\/)assets\/style\.css/);
  const pre0=mm?mm[1]:'';
  const pre=FONTS.map(x=>`<link rel="preload" href="${pre0}${x}" as="font" type="font/woff2" crossorigin>`).join('\n');
  if(!s.includes('plex-ar-400.woff2')) s=s.replace('<link rel="stylesheet"', pre+'\n<link rel="stylesheet"');
  const out=s.replace(/((?:\.\.\/|\/Sekka\/)?assets\/[^"?'#]+\.(?:css|js))(\?v=[^"']*)?/g,(m,p1)=>{
    const rel=p1.replace(/^\/Sekka\//,'').replace(/^(\.\.\/)+/,'');
    if(!fs.existsSync(rel)) return m;
    used[rel]=used[rel]||hashOf(rel);
    return p1+'?v='+used[rel];
  });
  if(out!==orig){ fs.writeFileSync(f,out); n++; }
}
console.log(JSON.stringify({stamped:n,assets:used}));
