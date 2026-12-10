// تتبّع كل سحب: إمتى بدأ، وهل خلص كامل ولا لأ. البوابة بتشيل وظايف بس من مصدر سحبه خلص كامل.
import fs from 'node:fs';
const PULLS='data/pulls.json';
export function recordPull(source, info){
  let all={}; try{ all=JSON.parse(fs.readFileSync(PULLS,'utf8')); }catch{}
  all[source]={...(all[source]||{}), ...info, at:new Date().toISOString()};
  fs.writeFileSync(PULLS,JSON.stringify(all));
  return all[source];
}
