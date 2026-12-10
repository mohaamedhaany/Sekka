# Workday: متجرب ومترفض (١٠ ديسمبر ٢٠٢٦)

جرّبنا نجيب وظايف مصر من ٢٠ شركة عالمية على Workday (unilever, maersk, vodafone, hsbc, nestle,
pepsico, procterandgamble, siemens, schneider, orange, novartis, sanofi, citi, jpmorgan,
deloitte, pwc, ey, kpmg, dpworld, mars).

الطريقة: POST على `https://{tenant}.wdN.myworkdayjobs.com/wday/cxs/{tenant}/{site}/jobs`
بـ searchText = "Egypt"، والوصف من `jobPostingInfo.jobDescription` في تفاصيل كل وظيفة.
اسم الـ site بيتجاب من إعادة توجيه جذر الشركة (`/en-US/<site>`) فمش محتاج تخمين.

النتيجة: كل الشركات رجّعت 429، من الجهاز المحلي ومن GitHub runners كمان، بعد أول كام طلب.
ده حجب على مستوى نطاقات الداتا سنتر مش على مستوى السرعة، فالبيسنج الأبطأ مش بيحله.

القرار: Workday اتشال من الـ CI. السكربت `scripts/refresh-workday.mjs` سايبه للمرجع،
والنتايج الخام في `data/workday-probe.json`. متعيدش المحاولة بنفس الطريقة.
البديل: مصدر وسيط بيرشّح وظايف مصر، أو شركة شركة من موقعها هي.
