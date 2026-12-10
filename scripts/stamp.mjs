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
let n=0; const used={};
for(const f of pages){
  const s=fs.readFileSync(f,'utf8');
  const out=s.replace(/((?:\.\.\/|\/Sekka\/)?assets\/[^"?'#]+\.(?:css|js))(\?v=[^"']*)?/g,(m,p1)=>{
    const rel=p1.replace(/^\/Sekka\//,'').replace(/^(\.\.\/)+/,'');
    if(!fs.existsSync(rel)) return m;
    used[rel]=used[rel]||hashOf(rel);
    return p1+'?v='+used[rel];
  });
  if(out!==s){ fs.writeFileSync(f,out); n++; }
}
console.log(JSON.stringify({stamped:n,assets:used}));
