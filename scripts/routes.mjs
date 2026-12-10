// Real directories for extension-less routes so /jobs/ etc. return 200 (no 404 redirect).
import fs from 'node:fs';
const routes=[
  ['jobs.html','jobs','../'],['plans.html','plans','../'],['sources.html','sources','../'],
  ['paths.html','paths','../'],['governorates.html','governorates','../'],['fahemni.html','fahemni','../'],
  ['index.html','home','../']
];
let made=0;
for(const [src,dir,base] of routes){
  if(!fs.existsSync(src)) continue;
  let html=fs.readFileSync(src,'utf8');
  if(!html.includes('<base ')) html=html.replace('<head>','<head>\n<base href="'+base+'">');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(dir+'/index.html',html);
  made++;
}
console.log(JSON.stringify({routes:made}));
