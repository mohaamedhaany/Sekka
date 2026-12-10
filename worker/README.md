# فاهمني — الـWorker (اختياري)

الفهم المحلي في `assets/fahemni-parser.js` شغال لوحده من غير أي API. الـWorker ده **fallback** بس: بيتنادى لما البارسر المحلي ميفهمش الجملة خالص. بيرجّع **JSON فلاتر** بس، مش نص حر، وكل قيمة بتتحقق ضد ليستة مسموحة قبل ما ترجع للصفحة.

المفتاح بيتخزن كـsecret في Cloudflare — مش في الريبو ولا في الصفحة ولا في الـHTML.

## خطوات النشر (قرار النشر لمحمد)

1. حساب Cloudflare مجاني: <https://dash.cloudflare.com/sign-up>
2. في الجهاز:
   ```bash
   cd worker
   npx wrangler login
   ```
3. حط المفتاح كـsecret (هو مكتوب في الڤولت باسم «Gemini API key» — الصقه هنا، مش في أي ملف):
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   ```
4. انشر:
   ```bash
   npx wrangler deploy
   ```
   هيطبع رابط شكله: `https://sekka-fahemni.<account>.workers.dev`
5. حط الرابط في `assets/fahemni.js`:
   ```js
   var AI_URL = 'https://sekka-fahemni.<account>.workers.dev';
   ```
   وبعدها كوميت + push عادي. لحد ما الخطوة دي تحصل، `AI_URL` فاضي والصفحة بتشتغل محلي بالكامل.

## اللي الـWorker بيعمله

- `POST {text}` → `{ok:true, filters:{city,country,track,level,kind,remote,travel,days,payMin,terms}, understood:true}`
- لو الجملة مفيهاش إشارة مفيدة: `{ok:true, filters:null, understood:false}`.
- CORS مقفول على `https://mohaamedhaany.github.io` (وlocalhost للتجربة).
- طول الجملة 3–280 حرف، والموديل `gemini-3.5-flash-lite` (نفس اللي مستخدم في `scripts/summarize.mjs`).
- مفيش تسجيل للنص اللي المستخدم بيكتبه، ومفيش تخزين.

## تكلفة وحدود

- Cloudflare Workers free: 100,000 طلب في اليوم.
- Gemini free tier: حدود RPM/RPD حسب الموديل (نفس الحدود اللي شايفها في `scripts/summarize.mjs`). الـWorker مش بيحاول تاني لو رجع 429، بيرجّع `rate` والصفحة بتقول للمستخدم يكتب المجال بنفسه.
- لو الاستخدام كبر: أضف KV أو Durable Object لعدّ الطلبات لكل IP، أو خلي النداء يدوي بس.

## ملاحظة صيانة

قيم `TRACKS / LEVELS / KINDS / REMOTES / COUNTRIES / CITIES / DAYS` في `gemini.js` لازم تفضل متطابقة مع `assets/fahemni-parser.js`. لو ضفت مدينة أو مجال جديد، ضيفه في الاتنين.
