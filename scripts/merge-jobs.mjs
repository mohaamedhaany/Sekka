// دمج نسختين من jobs.json بالـid بدل ما نختار جهة واحدة وقت التعارض.
// الاستخدام: node scripts/merge-jobs.mjs <ملف-بتاعنا.json> <الملف-البعيد.json> > merged.json
// القاعدة: أحدث سحب بيكسب في نفس الوظيفة (ملفنا)، وأي وظيفة موجودة في جهة واحدة بتفضل.
import fs from 'node:fs';

const [oursPath, theirsPath] = process.argv.slice(2);
if (!oursPath || !theirsPath) {
  console.error('usage: node scripts/merge-jobs.mjs ours.json theirs.json > out.json');
  process.exit(2);
}
const read = (p) => {
  try { const d = JSON.parse(fs.readFileSync(p, 'utf8')); return Array.isArray(d) ? d : []; }
  catch { return []; }
};
const ours = read(oursPath);
const theirs = read(theirsPath);

const byId = new Map();
for (const j of theirs) if (j && j.id) byId.set(j.id, j);
let added = 0, updated = 0;
for (const j of ours) {
  if (!j || !j.id) continue;
  if (byId.has(j.id)) updated++; else added++;
  byId.set(j.id, j); // نسختنا أحدث سحب، فبتكسب في نفس الوظيفة
}
const out = [...byId.values()];
console.log(JSON.stringify(out));
console.error(JSON.stringify({ ours: ours.length, theirs: theirs.length, merged: out.length, keptOurs: updated, onlyOurs: added }));
