// اختبار فلتر الملاءمة: المصادر العالمية بتقبل الريموت والتأشيرة/النقل والبلاد العربية بس.
import { relevantForEgypt } from './feeds-filter.mjs';

let pass = 0, fail = 0;
const ok = (n, c, x = '') => { if (c) { pass++; console.log('PASS ', n, x ? '(' + x + ')' : ''); } else { fail++; console.log('FAIL ', n, x); } };
const j = o => ({ remote: '', countryCode: 'DE', desc: '', ...o });

ok('أونسايت في ألمانيا بدون تأشيرة مرفوض', relevantForEgypt(j({})) === false);
ok('أونسايت في ألمانيا مع تأشيرة مقبول', relevantForEgypt(j({ desc: 'We offer visa sponsorship and relocation support.' })) === true);
ok('Blue Card مقبول', relevantForEgypt(j({ desc: 'EU Blue Card holders welcome' })) === true);
ok('ريموت مقبول', relevantForEgypt(j({ remote: 'remote' })) === true);
ok('عن بعد (WW) مقبول', relevantForEgypt(j({ countryCode: 'WW' })) === true);
ok('السعودية مقبولة', relevantForEgypt(j({ countryCode: 'SA' })) === true);
ok('مصر مقبولة', relevantForEgypt(j({ countryCode: 'EG' })) === true);
ok('أمريكا أونسايت مرفوضة', relevantForEgypt(j({ countryCode: 'US' })) === false);

console.log('\nنتيجة فلتر الملاءمة: ' + pass + '/' + (pass + fail));
if (fail) process.exit(1);
