import re
# ---- gen-list.mjs ----
p='scripts/gen-list.mjs'
s=open(p,encoding='utf-8').read()
if "schedule.mjs" not in s:
    s=s.replace("import { rebuildLimits } from './limits.mjs';",
                "import { rebuildLimits } from './limits.mjs';\nimport { cronFromWorkflow, slotsFromCron, nextSlotUtc } from './schedule.mjs';",1)
    print('gen-list import ok')

# neutral source labels inside the shards
old="const slim=j=>{const o={fst:seen[j.id]};for(const k of KEEP){if(j[k]!==undefined&&j[k]!==null&&j[k]!=='')o[k]=k==='snippet'?String(j[k]).slice(0,260):j[k];}if(isNoExp(j))o.noexp=1;return o;};"
new=("// اسم المزوّد ممنوع يظهر للمستخدم: الشاردات بتحمل نوع المصدر بس.\n"
     "const SRC_KIND={workable:'بورد الشركة',greenhouse:'بورد الشركة',lever:'بورد الشركة',ashby:'بورد الشركة',smartrecruiters:'بورد الشركة',teamtailor:'بورد الشركة',recruitee:'بورد الشركة',workday:'بورد الشركة',amazon:'بورد الشركة',jooble:'موقع وظايف',arbeitnow:'موقع وظايف',remoteok:'موقع وظايف',jobicy:'موقع وظايف',himalayas:'موقع وظايف'};\n"
     "const slim=j=>{const o={fst:seen[j.id]};for(const k of KEEP){if(j[k]!==undefined&&j[k]!==null&&j[k]!=='')o[k]=k==='snippet'?String(j[k]).slice(0,260):j[k];}o.sourceLabel=SRC_KIND[j.source]||'مصدر تاني';if(isNoExp(j))o.noexp=1;return o;};")
if old in s:
    s=s.replace(old,new); print('gen-list slim ok')
else:
    print('gen-list slim MISS')

old_meta="fs.writeFileSync(`${OUT}/meta.json`,JSON.stringify(meta,null,1));"
new_meta=("// مواعيد التحديث من نفس الـcron اللي بيشغّل الـworkflow، والعدّاد في الصفحة بيقراها من هنا.\n"
          "const slotsUtc=slotsFromCron(cronFromWorkflow());\n"
          "meta.slotsUtc=slotsUtc;\n"
          "meta.nextRunAt=nextSlotUtc(new Date(meta.generatedAt||Date.now()),slotsUtc).toISOString();\n"
          "delete meta.slots;\n"
          "fs.writeFileSync(`${OUT}/meta.json`,JSON.stringify(meta,null,1));")
if old_meta in s:
    s=s.replace(old_meta,new_meta,1); print('gen-list meta ok')
else:
    print('gen-list meta MISS')
open(p,'w',encoding='utf-8').write(s)

# ---- update.yml: guard window + schedule test ----
p='.github/workflows/update.yml'
s=open(p,encoding='utf-8').read()
old_g="          since=$(date -u -d '4 hours ago' +%Y-%m-%dT%H:%M:%SZ)"
new_g="          # ٢.٥ ساعة: أقل من أقرب فاصل بين نوبتين (٣ ساعات)، عشان نوبة ٢٣:٠٠ ما تتشالش\n          # لما نوبة ٢٠:٠٠ تنجح. الاختبار scripts/test-schedule.mjs بيحرس الشرط ده.\n          since=$(date -u -d '150 minutes ago' +%Y-%m-%dT%H:%M:%SZ)"
if old_g in s:
    s=s.replace(old_g,new_g,1); print('yml guard ok')
else: print('yml guard MISS')
old_c="  # بوابة التكرار: مهما اتنادى الـworkflow من كذا مصدر (مجدول GitHub، Cloudflare، إيد)،\n  # مش بيشتغل أكتر من مرة كل ٤ ساعات."
new_c="  # بوابة التكرار: مهما اتنادى الـworkflow من كذا مصدر (مجدول GitHub، Cloudflare، إيد)،\n  # مش بيشتغل أكتر من مرة كل ساعتين ونص."
if old_c in s:
    s=s.replace(old_c,new_c,1); print('yml comment ok')

old_t="      - name: اختبارات فاهمني (فهم الجمل + سلوك البحث)"
new_t="      - name: اختبار مواعيد التحديث (الـcron مقابل meta)\n        run: node scripts/test-schedule.mjs\n      - name: اختبارات فاهمني (فهم الجمل + سلوك البحث)"
if old_t in s:
    s=s.replace(old_t,new_t,1); print('yml test step ok')
else: print('yml test step MISS')
open(p,'w',encoding='utf-8').write(s)

# ---- fetch-desc: workable short links ----
p='scripts/fetch-desc.mjs'
s=open(p,encoding='utf-8').read()
old_w="""async function oneWorkable(j){
  const m=/apply\\.workable\\.com\\/([^/]+)\\/j\\/([A-Z0-9]+)/.exec(j.url||''); if(!m) return 0;
  const d=await get(`https://apply.workable.com/api/v1/accounts/${m[1]}/jobs/${m[2]}`);"""
new_w="""async function oneWorkable(j){
  const m=/apply\\.workable\\.com\\/([^/]+)\\/j\\/([A-Z0-9]+)/.exec(j.url||'');
  let acct=m&&m[1], code=m&&m[2];
  if(!acct){
    // روابط قصيرة apply.workable.com/j/XXXX ملهاش اسم حساب — الـredirect بيقول اسمه
    const sh=/apply\\.workable\\.com\\/j\\/([A-Z0-9]+)/.exec(j.url||''); if(!sh) return 0;
    code=sh[1];
    try{ const r=await fetch('https://apply.workable.com/j/'+code,{headers:UA,redirect:'manual'}); const loc=r.headers.get('location')||''; const mm=/apply\\.workable\\.com\\/([^/]+)\\/j\\//.exec(loc); acct=mm&&mm[1]; }catch(e){ return 0; }
    if(!acct) return 0;
  }
  const d=await get(`https://apply.workable.com/api/v1/accounts/${acct}/jobs/${code}`);"""
if old_w in s:
    s=s.replace(old_w,new_w,1); print('fetch-desc workable ok')
else: print('fetch-desc workable MISS')
open(p,'w',encoding='utf-8').write(s)
