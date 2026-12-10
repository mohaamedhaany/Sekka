// Bumps the asset version on every page so a deploy never serves stale CSS/JS.
import fs from 'node:fs';
const V = process.env.BUILD_V || new Date().toISOString().replace(/[-:TZ.]/g,'').slice(0,12);
const pages = fs.readdirSync('.').filter(f => f.endsWith('.html'));
let n = 0;
for (const f of pages) {
  const s = fs.readFileSync(f, 'utf8');
  const out = s
    .replace(/(href="assets\/[^"?]+\.css)(\?v=[^"]*)?(")/g, `$1?v=${V}$3`)
    .replace(/(src="assets\/[^"?]+\.js)(\?v=[^"]*)?(")/g, `$1?v=${V}$3`);
  if (out !== s) { fs.writeFileSync(f, out); n++; }
}
console.log(JSON.stringify({ stamped: n, version: V }));
