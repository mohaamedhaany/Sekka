# فاهمني — الـWorker (اختياري)

الفهم المحلي في `assets/fahemni-parser.js` شغال لوحده من غير أي API. الـWorker ده **fallback** بس: بيتنادى لما البارسر المحلي ميفهمش الجملة خالص. بيرجّع **JSON فلاتر** بس، مش نص حر، وكل قيمة بتتحقق ضد ليستة مسموحة قبل ما ترجع للصفحة.

المفتاح بيتخزن كـsecret في Cloudflare — مش في الريبو ولا في الصفحة ولا في الـHTML.

## الحالة: منشور

- الرابط: <https://sekka-fahemni.sekka-jobs.workers.dev>
- الحساب: حساب محمد (`Mohamedhany4401@gmail.com's Account`)، subdomain: `sekka-jobs`
- الـsecret `GEMINI_API_KEY` متحط على الـWorker، والرابط متحط في `AI_URL` في `assets/fahemni.js`.

## لو محتاج تنشره من الأول أو تعدّله

```bash
cd worker
npx wrangler deploy                                   # بعد wrangler login مرة واحدة
cat <ملف المفتاح> | npx wrangler secret put GEMINI_API_KEY   # المفتاح من الڤولت باسم «Gemini API key»
```

المفتاح عمره ما يتحط في ملف في الريبو. لو الـWorker اتوقف أو الرابط اتغيّر، سيبه فاضي في `AI_URL` والصفحة بترجع تشتغل محلي بالكامل من غير أي كسر.

## اللي الـWorker بيعمله

- `POST {text}` → `{ok:true, filters:{city,country,track,level,kind,remote,travel,days,payMin,terms}, understood:true}`
- لو الجملة مفيهاش إشارة مفيدة: `{ok:true, filters:null, understood:false}`.
- CORS مقفول على `https://mohaamedhaany.github.io` (وlocalhost للتجربة).
- طول الجملة 3–280 حرف، والموديلات بالترتيب: `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemini-3-flash-preview` (متغير `GEMINI_MODELS`). لو موديل رجّع 429 (كوتا اليوم خلصت) أو 404 (اتشال)، بيجرّب اللي بعده.
- مفيش تسجيل للنص اللي المستخدم بيكتبه، ومفيش تخزين.

## تكلفة وحدود

- Cloudflare Workers free: 100,000 طلب في اليوم.
- Gemini free tier: 500 طلب في اليوم لكل موديل (بيتجدد كل يوم)، وRPM محدود. السلسلة بتحاول ٣ موديلات = حوالي 1500 طلب/يوم. لو كله رجع 429، الـWorker بيرجّع `rate` والصفحة بتكمل بالفهم المحلي عادي.
- لو الاستخدام كبر: أضف KV أو Durable Object لعدّ الطلبات لكل IP، أو خلي النداء يدوي بس.

## ملاحظة صيانة

قيم `TRACKS / LEVELS / KINDS / REMOTES / COUNTRIES / CITIES / DAYS` في `gemini.js` لازم تفضل متطابقة مع `assets/fahemni-parser.js`. لو ضفت مدينة أو مجال جديد، ضيفه في الاتنين.
