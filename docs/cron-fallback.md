# مجدول احتياطي لتحديث الفهرس (Cloudflare Worker cron)

## المشكلة
مجدول GitHub (`on: schedule` في `.github/workflows/update.yml`) مسجّل على الفرع الافتراضي وملف الـworkflow سليم،
لكن GitHub مابيعملش تشغيل مجدول على الريبو ده خالص: كل التشغيلات اللي حصلت كانت `workflow_dispatch` يدوي.

## الحل
Worker صغير على Cloudflare (`worker/cron.js`) بيبعت `workflow_dispatch` في نفس مواعيد المجدول (٥ دقايق بعدها).
الـworkflow نفسه فيه بوابة تكرار: أي تشغيل بيقف لو فيه تشغيل ناجح أو شغّال في آخر ٤ ساعات،
فلو المجدولين اشتغلوا مع بعض مفيش سحب ولا كوميت مكرر.

## اللي محتاج يتعمل (بإيد المستخدم، مش الوكيل)
1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
   - Repository access: **Only select repositories** → `mohaamedhaany/Sekka`
   - Permissions: **Actions: Read and write**. مفيش أي صلاحية تانية. (Contents: No access)
   - Expiration: أقصر مدة مقبولة (٣٠ يوم أو أقل)، ويتجدد يدويًا.
2. على الجهاز اللي فيه wrangler:
   ```
   cd worker
   npx wrangler secret put GITHUB_TOKEN --config wrangler.cron.toml
   npx wrangler deploy --config wrangler.cron.toml
   ```
3. التأكيد:
   ```
   npx wrangler deployments list --config wrangler.cron.toml
   curl -s https://sekka-cron.<account>.workers.dev/health
   ```
   وبعد أول موعد مجدول، شوف Actions: لازم يظهر تشغيل بـevent=workflow_dispatch في حدود الدقيقة ٥.

## قواعد أمنية
- ممنوع استخدام التوكن الحالي (`github-token-2ddc96`) أو أي توكن موجود في أي مكان تاني.
- التوكن الجديد بيتحط كـsecret في Cloudflare بس، وعمره ما يدخل الريبو ولا محادثة.
- عند إبطاله: احذف الـWorker (`npx wrangler delete --config wrangler.cron.toml`) وامسح التوكن من GitHub.

## لو مجدول GitHub رجع يشتغل
مفيش حاجة تتعمل: البوابة بتخلي تشغيل واحد بس كل ٤ ساعات، والنداء الاحتياطي بيتخطى.
لو عايزين نوقف الاحتياطي: احذف الـWorker، والـworkflow هيكمل عادي.
