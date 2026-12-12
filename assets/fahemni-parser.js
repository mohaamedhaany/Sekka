/* فاهمني — بارسر محلي بيحوّل جملة بالعامية المصرية لفلاتر موجودة في سِكّة.
   شغال من غير أي API: تطبيع للنص + قاموس مرادفات + قواعد أرقام.
   بيشتغل في المتصفح (window.SekkaNL) وفي Node (module.exports) عشان الاختبارات. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SekkaNL = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- تطبيع النص ---------- */
  var AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, '')   // تشكيل + تطويل
      .replace(/[٠-٩]/g, function (d) { return AR_DIGITS[d]; })
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')          // أ إ آ ٱ → ا
      .replace(/\u0649/g, '\u064A')                              // ى → ي
      .replace(/\u0629/g, '\u0647')                              // ة → ه
      .replace(/\u0624/g, '\u0648')                              // ؤ → و
      .replace(/\u0626/g, '\u064A')                              // ئ → ي
      .replace(/[\u200c-\u200f\u061c]/g, ' ')
      .toLowerCase()
      .replace(/[^\w\u0621-\u064a0-9+#.\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  var pad = function (t) { return ' ' + t + ' '; };

  /* ---------- كلمات ملهاش لازمة في البحث ---------- */
  var FILLER = ('عايز عاوز عايزه عاوزه محتاج محتاجه نفسي نفسى بدور ببحث بدور علي ادور ممكن لو سمحت ياريت انا انا عشان عشاني ' +
    'فيه في فين ازاي ايه ايش يعني يا ريت كمان برضه بردو تاني بس او و ثم اللي الي اللي عايز شغل شغله شغلة وظيفه وظيفة وظائف وظايف ' +
    'جوب جوبز job jobs عمل اشتغل اشتغل شغال بشتغل ادور علي حاجه حاجة حوالين حوالي بخصوص موضوع ' +
    'من علي على عن مع عند لـ ل الى الي في داخل جوه جوّه بره برا هنا هناك دلوقتي حالا قريب جنبي ' +
    'كويس كويسه حلو حلوه محترم محترمه كويسين مضمون مضمونه عادي بسيط بسيطه جديد جديده حديث حديثه ' +
    'مش متاح للاسف لسه لسا يكون تكون اكون اشتغل اني انه هو هي هم انا احنا انت ' +
    'للشباب للبنات للرجال للسيدات بس خلاص براحتي براحتك please want need looking for a an the and or with in at on to of my me i we you ' +
    'any some good nice job jobs work working role position vacancy vacancies').split(/\s+/).map(norm).filter(Boolean);
  var FILLER_SET = {};
  FILLER.forEach(function (w) { FILLER_SET[w] = 1; });

  /* ---------- مدن (مجموعات) ---------- */
  // match: نصوص إنجليزي بنطابقها مع j.city (substring) — الأرقام من داتا الفهرس نفسها.
  var CITIES = [
    { key: 'cairo', label: 'القاهرة', country: 'EG', words: ['القاهره', 'كايرو', 'القاهره الجديده', 'التجمع', 'التجمع الخامس', 'الرحاب', 'مدينتي', 'المعادي', 'مدينه نصر', 'مصر الجديده', 'هليوبوليس', 'الزمالك', 'المهندسين', 'الدقي', 'شبرا', 'حلوان', 'المقطم', 'العبور', 'الشروق', 'وسط البلد', 'مدينة نصر', 'cairo', 'maadi', 'nasr city', 'heliopolis', 'zamalek', 'mohandeseen', 'dokki', 'shubra', 'mokattam', 'katameya'],
      match: ['cairo', 'maadi', 'nasr city', 'heliopolis', 'zamalek', 'mohandeseen', 'dokki', 'shubra', 'mokattam', 'katameya', 'kattameya', 'settlement', 'smart village', 'haram', 'new giza', 'sheraton', 'downtown', 'nozha', 'ain shams', 'obour', 'shorouk', 'zahraa'] },
    { key: 'giza', label: 'الجيزة', country: 'EG', words: ['الجيزه', 'الهرم', 'فيصل', 'giza', 'haram'], match: ['giza', 'haram', 'abourawash', 'faisal'] },
    { key: 'october', label: '٦ أكتوبر والشيخ زايد', country: 'EG', words: ['اكتوبر', '6 اكتوبر', 'الشيخ زايد', 'حدايق اكتوبر', 'october', 'sheikh zayed'], match: ['6th of october', 'october', 'sheikh zayed', 'october gardens'] },
    { key: 'alex', label: 'الإسكندرية', country: 'EG', words: ['اسكندريه', 'الاسكندريه', 'سموحه', 'سيدي جابر', 'alexandria', 'alex'], match: ['alexandria'] },
    { key: 'mansoura', label: 'المنصورة', country: 'EG', words: ['المنصوره', 'mansoura'], match: ['mansoura'] },
    { key: 'tanta', label: 'طنطا', country: 'EG', words: ['طنطا', 'tanta'], match: ['tanta'] },
    { key: 'suez', label: 'السويس', country: 'EG', words: ['السويس', 'suez'], match: ['suez'] },
    { key: 'portsaid', label: 'بورسعيد', country: 'EG', words: ['بورسعيد', 'port said'], match: ['port said'] },
    { key: 'ismailia', label: 'الإسماعيلية', country: 'EG', words: ['الاسماعيليه', 'ismailia'], match: ['ismailia'] },
    { key: 'asyut', label: 'أسيوط', country: 'EG', words: ['اسيوط', 'asyut'], match: ['asyut'] },
    { key: 'minya', label: 'المنيا', country: 'EG', words: ['المنيا', 'minya'], match: ['minya'] },
    { key: 'sohag', label: 'سوهاج', country: 'EG', words: ['سوهاج', 'sohag'], match: ['sohag'] },
    { key: 'luxor', label: 'الأقصر', country: 'EG', words: ['الاقصر', 'luxor'], match: ['luxor'] },
    { key: 'aswan', label: 'أسوان', country: 'EG', words: ['اسوان', 'aswan'], match: ['aswan'] },
    { key: 'hurghada', label: 'الغردقة', country: 'EG', words: ['الغردقه', 'hurghada', 'الجونه', 'el gouna'], match: ['hurghada', 'gouna'] },
    { key: 'sharm', label: 'شرم الشيخ', country: 'EG', words: ['شرم الشيخ', 'شرم', 'sharm'], match: ['sharm'] },
    { key: 'northcoast', label: 'الساحل الشمالي', country: 'EG', words: ['الساحل', 'الساحل الشمالي', 'العلمين', 'مرسي مطروح', 'north coast'], match: ['north coast', 'alamein', 'matrouh'] },
    { key: 'damietta', label: 'دمياط', country: 'EG', words: ['دمياط', 'damietta'], match: ['damietta'] },
    { key: 'zagazig', label: 'الزقازيق', country: 'EG', words: ['الزقازيق', 'zagazig'], match: ['zagazig'] },
    { key: 'benisuef', label: 'بني سويف', country: 'EG', words: ['بني سويف', 'beni sue'], match: ['beni su'] },
    { key: 'fayoum', label: 'الفيوم', country: 'EG', words: ['الفيوم', 'fayoum'], match: ['fayoum'] },
    { key: 'ramadan10', label: 'العاشر من رمضان', country: 'EG', words: ['العاشر من رمضان', '10 رمضان'], match: ['10th of ramadan'] },
    { key: 'sadat', label: 'مدينة السادات', country: 'EG', words: ['مدينه السادات', 'السادات'], match: ['sadat'] },
    { key: 'riyadh', label: 'الرياض', country: 'SA', words: ['الرياض', 'riyadh'], match: ['riyadh'] },
    { key: 'jeddah', label: 'جدة', country: 'SA', words: ['جده', 'jeddah', 'jiddah'], match: ['jeddah', 'jiddah'] },
    { key: 'dammam', label: 'الدمام', country: 'SA', words: ['الدمام', 'dammam', 'الخبر', 'khobar', 'الظهران', 'dhahran'], match: ['dammam', 'khobar', 'dhahran'] },
    { key: 'makkah', label: 'مكة', country: 'SA', words: ['مكه', 'مكه المكرمه', 'makkah', 'mecca'], match: ['makkah', 'mecca'] },
    { key: 'madinah', label: 'المدينة المنورة', country: 'SA', words: ['المدينه المنوره', 'madinah', 'medina'], match: ['madinah', 'medina'] },
    { key: 'neom', label: 'نيوم', country: 'SA', words: ['نيوم', 'neom', 'الجبيل', 'jubail', 'ينبع', 'yanbu', 'ابها', 'abha', 'الطايف', 'taif', 'القديه'], match: ['neom', 'jubail', 'yanbu', 'abha', 'taif', 'qiddiya'] },
    { key: 'dubai', label: 'دبي', country: 'AE', words: ['دبي', 'dubai'], match: ['dubai'] },
    { key: 'abudhabi', label: 'أبوظبي', country: 'AE', words: ['ابوظبي', 'ابو ظبي', 'abu dhabi'], match: ['abu dhabi'] },
    { key: 'sharjah', label: 'الشارقة', country: 'AE', words: ['الشارقه', 'عجمان', 'الفجيره', 'ام القيوين', 'راس الخيمه', 'العين', 'sharjah', 'ajman', 'fujairah', 'al ain'], match: ['sharjah', 'ajman', 'fujairah', 'umm al quwain', 'ras al-khaimah', 'al ain'] },
    { key: 'doha', label: 'الدوحة', country: 'QA', words: ['الدوحه', 'قطر', 'doha', 'qatar', 'لوسيل'], match: ['doha', 'lusail'] },
    { key: 'kuwait', label: 'الكويت', country: 'KW', words: ['الكويت', 'kuwait'], match: ['kuwait'] },
    { key: 'manama', label: 'المنامة', country: 'BH', words: ['المنامه', 'البحرين', 'manama', 'bahrain'], match: ['manama', 'riffa', 'bahrain'] },
    { key: 'muscat', label: 'مسقط', country: 'OM', words: ['مسقط', 'سلطنه عمان', 'muscat'], match: ['muscat', 'oman'] },
    { key: 'amman', label: 'عمّان', country: 'JO', words: ['عمان', 'الاردن', 'amman', 'jordan'], match: ['amman', 'jordan', 'irbid', 'zarqa', 'aqaba'] },
    { key: 'berlin', label: 'برلين', country: 'DE', words: ['برلين', 'المانيا', 'berlin', 'germany', 'ميونخ', 'munich', 'هامبورج', 'hamburg'], match: ['berlin', 'munich', 'hamburg', 'germany'] },
    { key: 'london', label: 'لندن', country: 'GB', words: ['لندن', 'بريطانيا', 'london', 'uk'], match: ['london', 'united kingdom'] },
    { key: 'amsterdam', label: 'أمستردام', country: 'NL', words: ['امستردام', 'هولندا', 'amsterdam', 'netherlands'], match: ['amsterdam', 'utrecht', 'netherlands'] },
    { key: 'paris', label: 'باريس', country: 'FR', words: ['باريس', 'فرنسا', 'paris', 'france'], match: ['paris', 'france'] },
    { key: 'zurich', label: 'زيورخ', country: 'CH', words: ['زيورخ', 'سويسرا', 'zurich', 'switzerland'], match: ['zurich', 'lausanne', 'switzerland'] },
    { key: 'usa', label: 'أمريكا', country: 'US', words: ['امريكا', 'الولايات المتحده', 'usa', 'united states', 'new york', 'نيويورك'], match: ['united states', 'usa', 'new york', 'san francisco', 'seattle', 'austin', 'boston', 'chicago', 'los angeles'] }
  ];

  /* ---------- دول / مناطق ---------- */
  var COUNTRIES = [
    { key: 'GULF', label: 'الخليج', codes: ['SA', 'AE', 'QA', 'KW', 'BH', 'OM'], words: ['الخليج', 'دول الخليج', 'خليجي', 'gulf', 'gcc'] },
    { key: 'EG', label: 'مصر', codes: ['EG'], words: ['مصر', 'جوّه مصر', 'جوه مصر', 'egypt'] },
    { key: 'SA', label: 'السعودية', codes: ['SA'], words: ['السعوديه', 'سعودي', 'المملكه', 'ksa', 'saudi'] },
    { key: 'AE', label: 'الإمارات', codes: ['AE'], words: ['الامارات', 'اماراتي', 'الامارات العربيه', 'uae', 'emirates'] },
    { key: 'QA', label: 'قطر', codes: ['QA'], words: ['قطر', 'قطري', 'qatar'] },
    { key: 'KW', label: 'الكويت', codes: ['KW'], words: ['الكويت', 'كويتي', 'kuwait'] },
    { key: 'BH', label: 'البحرين', codes: ['BH'], words: ['البحرين', 'بحريني', 'bahrain'] },
    { key: 'OM', label: 'عمان', codes: ['OM'], words: ['سلطنه عمان', 'عماني', 'oman'] },
    { key: 'JO', label: 'الأردن', codes: ['JO'], words: ['الاردن', 'اردني', 'jordan'] },
    { key: 'REMOTE_WW', label: 'عن بعد من أي مكان', codes: ['WW'], words: ['من اي مكان', 'اي بلد', 'anywhere', 'worldwide', 'اي دوله'] }
  ];
  var COUNTRY_LABEL = { EG: 'مصر', SA: 'السعودية', AE: 'الإمارات', QA: 'قطر', KW: 'الكويت', BH: 'البحرين', OM: 'عمان', JO: 'الأردن', DE: 'ألمانيا', GB: 'بريطانيا', NL: 'هولندا', FR: 'فرنسا', CH: 'سويسرا', US: 'أمريكا', WW: 'أي مكان' };

  /* ---------- قواعد (مجال / مستوى / نوع / سفر / أيام) ---------- */
  var RULES = [
    /* --- مكان الشغل --- */
    { slot: 'remote', v: 'remote', words: ['ريمونت', 'ريموت', 'ريموتي', 'ريمولت', 'رموت', 'عن بعد', 'من البيت', 'من المنزل', 'شغل من البيت', 'اونلاين', 'اون لاين', 'أونلاين', 'work from home', 'wfh', 'remote', 'remotely', 'telework'] },
    { slot: 'remote', v: 'hybrid', words: ['هجين', 'هايبرد', 'hybrid', 'نص من البيت'] },
    { slot: 'remote', v: 'onsite', words: ['من المكتب', 'في المكتب', 'اوبيس', 'onsite', 'on-site', 'office based'] },

    /* --- سفر --- */
    { slot: 'travel', v: 'yes', words: ['سفر', 'فرصه سفر', 'بره مصر', 'برا مصر', 'خارج مصر', 'بالخارج', 'هجره', 'فيزا', 'تاشيره', 'فيزا عمل', 'نقل سكن', 'بيوفر سكن', 'سكن', 'relocation', 'visa', 'sponsorship', 'abroad', 'relocate', 'sponsor'] },

    /* --- مجال: دعم وكول سنتر --- */
    { slot: 'track', v: 'support', q: ['call center', 'customer service', 'support', 'helpdesk', 'customer care'], words: ['كول سنتر', 'كولسينتر', 'كول سينتر', 'كول سينتر', 'خدمه عملاء', 'خدمه العملاء', 'دعم فني', 'دعم العملاء', 'تيك سبورت', 'دعم', 'customer service', 'call center', 'callcentre', 'tech support', 'helpdesk'] },
    /* --- مجال: برمجة --- */
    { slot: 'track', v: 'software', q: ['developer', 'software engineer', 'programmer', 'backend', 'frontend', 'full stack', 'web developer', 'mobile developer'], words: ['برمجه', 'مبرمج', 'مطور', 'مطورين', 'سوفت وير', 'سوفتوير', 'باك اند', 'باكاند', 'فرونت اند', 'فرونتاند', 'فول ستاك', 'فولستاك', 'ويب', 'كود', 'كودينج', 'developer', 'programmer', 'software engineer', 'software', 'backend', 'frontend', 'full stack', 'fullstack', 'coding', 'web dev'] },
    { slot: 'track', v: 'software', q: ['flutter', 'android', 'ios', 'mobile developer'], words: ['موبايل', 'اندرويد', 'ايفون', 'فلاتر', 'mobile', 'flutter', 'android', 'ios', 'react native'] },
    { slot: 'track', v: 'software', q: ['devops', 'sre', 'cloud', 'kubernetes'], words: ['ديفوبس', 'ديف اوبس', 'devops', 'sre', 'kubernetes', 'docker'] },
    /* --- مجال: داتا --- */
    { slot: 'track', v: 'data', q: ['data analyst', 'data scientist', 'data entry', 'machine learning', 'data engineer', 'business intelligence'], words: ['داتا', 'بيانات', 'تحليل بيانات', 'محلل بيانات', 'داتا ساينس', 'داتا انترى', 'ذكاء اصطناعي', 'تعلم الي', 'machine learning', 'data analyst', 'data scientist', 'data entry', 'data engineer', 'business intelligence', 'analytics', 'ai engineer', 'ml engineer'] },
    /* --- مجال: تصميم --- */
    { slot: 'track', v: 'design', q: ['designer', 'graphic', 'ui', 'ux', 'motion', 'video editor'], words: ['تصميم', 'مصمم', 'ديزاين', 'جرافيك', 'جرافيك ديزاينر', 'مونتاج', 'مونتير', 'موشن', 'فوتوشوب', 'واجهات', 'designer', 'design', 'graphic', 'ui/ux', 'ui ux', 'motion graphics', 'video editor', 'photoshop', 'illustrator'] },
    /* --- مجال: تسويق --- */
    { slot: 'track', v: 'marketing', q: ['marketing', 'social media', 'seo', 'content', 'media buyer', 'copywriter'], words: ['تسويق', 'ماركتنج', 'ماركتينج', 'سوشيال ميديا', 'سوشيال', 'سيو', 'محتوي', 'كوبي رايتنج', 'ميديا باير', 'marketing', 'social media', 'seo', 'content creator', 'copywriter', 'media buyer', 'performance marketing', 'digital marketing'] },
    /* --- مجال: مبيعات --- */
    { slot: 'track', v: 'sales', q: ['sales', 'account manager', 'business development', 'telesales'], words: ['مبيعات', 'سيلز', 'مندوب مبيعات', 'تلي سيلز', 'بيع', 'sales', 'account manager', 'business development', 'telesales', 'b2b sales'] },
    /* --- مجال: مالية --- */
    { slot: 'track', v: 'finance', q: ['accountant', 'finance', 'audit', 'bookkeeper', 'treasury'], words: ['محاسبه', 'محاسب', 'حسابات', 'ماليه', 'مالي', 'فاينانس', 'مراجع', 'تدقيق', 'خزينه', 'accountant', 'accounting', 'finance', 'auditor', 'audit', 'bookkeeper', 'treasury'] },
    /* --- مجال: موارد بشرية --- */
    { slot: 'track', v: 'hr', q: ['hr', 'recruiter', 'talent acquisition', 'human resources'], words: ['موارد بشريه', 'اتش ار', 'توظيف', 'ريكروت', 'recruiter', 'talent acquisition', 'human resources', 'hr specialist', 'hr'] },
    /* --- مجال: تشغيل ولوجستيك --- */
    { slot: 'track', v: 'operations', q: ['operations', 'logistics', 'supply chain', 'warehouse', 'procurement'], words: ['لوجستيك', 'لوجيستيك', 'عمليات', 'تشغيل', 'مخازن', 'مستودع', 'شحن', 'توصيل', 'مشتريات', 'operations', 'logistics', 'supply chain', 'warehouse', 'procurement'] },
    /* --- مجال: هندسة --- */
    { slot: 'track', v: 'engineering', q: ['civil engineer', 'mechanical engineer', 'electrical engineer', 'architect'], words: ['هندسه', 'مهندس', 'هندسه مدنيه', 'مدني', 'ميكانيكا', 'كهرباء', 'معمار', 'civil engineer', 'mechanical engineer', 'electrical engineer', 'architect'] },
    /* --- مجال: منتج ومخاطر --- */
    { slot: 'track', v: 'product', q: ['product manager', 'product owner'], words: ['برودكت', 'مدير منتج', 'product manager', 'product owner'] },
    { slot: 'track', v: 'risk', q: ['risk', 'compliance', 'aml'], words: ['مخاطر', 'ريسك', 'امتثال', 'risk', 'compliance', 'aml'] },

    /* --- وظايف بمصطلح إنجليزي بس (من غير فلتر مجال) --- */
    { slot: 'term', q: ['receptionist', 'front desk'], words: ['استقبال', 'موظف استقبال', 'ريسبشن', 'receptionist', 'front desk'] },
    { slot: 'term', q: ['driver'], words: ['سائق', 'سواق', 'driver'] },
    { slot: 'term', q: ['teacher', 'instructor'], words: ['مدرس', 'مدرسه', 'تدريس', 'معلم', 'teacher', 'instructor', 'tutor'] },
    { slot: 'term', q: ['nurse'], words: ['ممرض', 'ممرضه', 'تمريض', 'nurse', 'nursing'] },
    { slot: 'term', q: ['chef', 'cook', 'kitchen'], words: ['طباخ', 'شيف', 'مطبخ', 'chef', 'cook', 'kitchen'] },
    { slot: 'term', q: ['security'], words: ['امن', 'سيكيورتي', 'security', 'guard'] },
    { slot: 'term', q: ['pharmacist'], words: ['صيدلي', 'صيدلاني', 'pharmacist'] },
    { slot: 'term', q: ['lawyer', 'legal'], words: ['محامي', 'قانوني', 'lawyer', 'legal counsel'] },
    { slot: 'term', q: ['hotel', 'hospitality'], words: ['فندق', 'فنادق', 'هوتيل', 'hotel', 'hospitality'] },
    { slot: 'term', q: ['bank', 'banking'], words: ['بنك', 'بنوك', 'bank', 'banking'] },
    { slot: 'term', q: ['admin', 'secretary'], words: ['اداري', 'سكرتير', 'سكرتيره', 'admin', 'secretary', 'administrator'] },
    { slot: 'term', q: ['warehouse', 'storekeeper'], words: ['امين مخزن', 'storekeeper'] },
    { slot: 'term', q: ['tester', 'qa'], words: ['تست', 'تيستنج', 'qa engineer', 'tester'] },
    { slot: 'term', q: ['account manager'], words: ['اكاونت مانجر'] },
    { slot: 'term', q: ['english'], words: ['انجلش', 'انجليزي', 'انجليزية', 'english speaker', 'english'] },
    { slot: 'term', q: ['delivery', 'driver'], words: ['دليفري', 'دليفري', 'توصيل', 'delivery'] },
    { slot: 'term', q: ['translator', 'translation'], words: ['ترجمه', 'مترجم', 'translator', 'translation'] },
    { slot: 'term', q: ['oil', 'gas', 'petroleum'], words: ['بترول', 'غاز', 'oil and gas', 'petroleum'] },
    { slot: 'term', q: ['restaurant', 'cafe', 'barista'], words: ['مطعم', 'كافيه', 'كافي', 'باريستا', 'restaurant', 'cafe', 'barista'] },
    { slot: 'term', q: ['government'], words: ['حكومه', 'حكومي', 'government'] },
    { slot: 'term', q: ['data entry'], words: ['ادخال بيانات', 'داتا انترى', 'data entry'] },

    /* --- المستوى --- */
    { slot: 'level', v: 'entry', words: ['بدون خبره', 'من غير خبره', 'مفيش خبره', 'لا خبره', 'لسه مبتدئ', 'مبتدئ', 'مبتدئه', 'جونيور', 'junior', 'fresh', 'فريش', 'fresh grad', 'حديث التخرج', 'خريج جديد', 'لسه متخرج', 'اول شغل', 'entry level', 'no experience', 'zero experience', 'trainee', 'للطلبه', 'طلبه', 'طالب', 'طالبه', 'طالب شغل', 'لسه طالب', 'student', 'students', 'part time student'] },
    { slot: 'level', v: 'mid', words: ['متوسط', 'متوسط الخبره', 'mid level', 'mid', 'خبره سنتين', 'خبره 2 سنين', 'خبره 3 سنين', 'خبره 4 سنين'] },
    { slot: 'level', v: 'senior', words: ['خبير', 'سينيور', 'senior', 'ليدر', 'lead', 'رئيس فريق', 'تيم ليدر', 'مدير', 'manager', 'head of', 'principal', 'خبره كبيره', 'خبره عاليه'] },
    /* --- نوع الدوام --- */
    { slot: 'kind', v: 'intern', also: [['level', 'entry']], words: ['تدريب', 'انترنشيب', 'انترنت شيب', 'تريننج', 'internship', 'intern', 'training program'] },
    { slot: 'kind', v: 'part', words: ['بارت تايم', 'دوام جزئي', 'part time', 'part-time', 'parttime'] },
    { slot: 'kind', v: 'full', words: ['فل تايم', 'دوام كامل', 'full time', 'full-time', 'fulltime'] },
    { slot: 'kind', v: 'contract', words: ['عقد', 'كونتراكت', 'مؤقت', 'موسمي', 'فريلانس', 'contract', 'temporary', 'seasonal', 'freelance'] },
    /* --- الأيام --- */
    { slot: 'days', v: '1', words: ['النهارده', 'النهاردة', 'امبارح', 'اخر 24 ساعه', 'اخر يوم', 'last 24 hours'] },
    { slot: 'days', v: '7', words: ['الاسبوع ده', 'اخر اسبوع', 'خلال اسبوع', 'لسه نازل', 'حديثه', 'this week', 'last 7 days'] },
    { slot: 'days', v: '30', words: ['الشهر ده', 'اخر شهر', 'this month', 'last 30 days', 'جديد', 'جديده', 'حديث', 'حديثه', 'لسه منزل'] }
  ];

  /* --- فلوس --- */
  var PAY_GOOD = ['بفلوس كويس', 'فلوس كويسه', 'بفلوس كويسه', 'مرتب كويس', 'مرتب عالي', 'بيدفع كويس', 'بتدفع كويس', 'دخل كويس', 'بفلوس حلوه', 'فلوس حلوه', 'مرتب حلو', 'مرتب محترم', 'بفلوس محترمه', 'فلوس محترمه', 'دخل حلو', 'pay well', 'good salary', 'good pay', 'high salary'];
  var PAY_NUM = [
    /(?:بمرتب|مرتب|بفلوس|فلوس|راتب|ب|من)\s*(\d+(?:[.,]\d+)?)\s*(الف|الاف|الفي|k|جنيه|ج|دولار|usd|egp)?/,
    /(?:اكتر من|اكثر من|فوق|لا يقل عن|مش اقل من|علي الاقل|minimum|at least|above)\s*(\d+(?:[.,]\d+)?)\s*(الف|الاف|k|جنيه|دولار|usd|egp)?/
  ];
  var EXP_RE = /(\d+)\s*(?:سنه|سنين|سنوات|سنة|years?|yrs?)/;

  /* ---------- تهيئة ---------- */
  var RULE_LIST = RULES.map(function (r) {
    return { slot: r.slot, v: r.v, q: r.q || null, also: r.also || null, words: (r.words || []).map(norm).filter(Boolean).sort(function (a, b) { return b.length - a.length; }) };
  });
  var CITY_LIST = CITIES.map(function (c) {
    return { key: c.key, label: c.label, country: c.country, match: c.match, words: c.words.map(norm).filter(Boolean).sort(function (a, b) { return b.length - a.length; }) };
  });
  var COUNTRY_LIST = COUNTRIES.map(function (c) {
    return { key: c.key, label: c.label, codes: c.codes, words: c.words.map(norm).filter(Boolean).sort(function (a, b) { return b.length - a.length; }) };
  });
  var NEG_RE = /(^|\s)(مش|مش\s|مش عايز|من غير|بدون|بلا|دون|no|not|without)\s*$/;

  /* ---------- البارسر ---------- */
  function parse(raw) {
    var text = norm(raw);
    // «قريبة من البيت» معناها قرب المكان، مش شغل عن بعد — بنشيلها قبل أي مطابقة
    text = text.replace(/(قريبه|قريب|جنب|جنبي|حدا|عند)\s*(من|في|فى|على)?\s*(ال)?بيت/g, ' ');
    text = text.replace(/\s+/g, ' ').trim();
    var padded = pad(text);
    var used = new Array(padded.length).fill(false);
    var slots = {};          // city, country[], track, level, kind, remote, travel, days
    var matched = [];
    var terms = [];          // كلمات بحث إنجليزي
    var pay = null;
    var trackHits = {};

    function take(start, len) { for (var i = start; i < start + len; i++) used[i] = true; }
    function isNegated(start) {
      var pre = padded.slice(Math.max(0, start - 16), start);
      return NEG_RE.test(pre);
    }
    // بيجرّب الكلمة وبعدها حروف الجر المسبوقة بيها (وبدون، بالقاهره، للشركه...)
    var PREFIXES = ['', 'و', 'ف', 'ب', 'ل', 'وال', 'بال', 'فال', 'لل'];
    var SUFFIXES = ['', 'ين', 'ون', 'ات', 'ها', 'هم', 'ة'];
    function scan(w) {
      var from = 0, idx;
      while ((idx = padded.indexOf(' ' + w + ' ', from)) !== -1) {
        var start = idx + 1;
        var free = true;
        for (var i = start; i < start + w.length; i++) { if (used[i]) { free = false; break; } }
        if (free) return { start: start, len: w.length };
        from = idx + 1;
      }
      return null;
    }
    function findWord(word) {
      var hit = scan(word);
      if (hit) return hit;
      for (var pi = 1; pi < PREFIXES.length; pi++) { hit = scan(PREFIXES[pi] + word); if (hit) return hit; }
      for (var si = 1; si < SUFFIXES.length; si++) {
        hit = scan(word + SUFFIXES[si]);
        if (hit) return hit;
        for (var pj = 1; pj < PREFIXES.length; pj++) { hit = scan(PREFIXES[pj] + word + SUFFIXES[si]); if (hit) return hit; }
      }
      return null;
    }

    // 1) المدن — الأولوية الأعلى لأنها محددة
    for (var ci = 0; ci < CITY_LIST.length; ci++) {
      var city = CITY_LIST[ci], cityHit = false, pos;
      for (var wi = 0; wi < city.words.length; wi++) {
        while ((pos = findWord(city.words[wi]))) {
          var negCity = isNegated(pos.start);
          take(pos.start, pos.len);
          if (negCity) continue;
          if (!cityHit) {
            cityHit = true;
            if (!slots.city) {
              slots.city = city.key;
              if (city.country && !slots.country) slots.country = [city.country];
              matched.push({ slot: 'city', v: city.key, word: city.words[wi] });
            }
          }
        }
      }
    }

    // 2) الدول/المناطق
    for (var ki = 0; ki < COUNTRY_LIST.length; ki++) {
      var co = COUNTRY_LIST[ki], p2;
      for (var wj = 0; wj < co.words.length; wj++) {
        while ((p2 = findWord(co.words[wj]))) {
          var neg2 = isNegated(p2.start);
          take(p2.start, p2.len);
          if (neg2) continue;
          if (!slots.country) {
            slots.country = co.codes.slice();
            matched.push({ slot: 'country', v: co.key, word: co.words[wj] });
          }
        }
      }
    }

    // 3) القواعد (مجال، مستوى، نوع، سفر، أيام)
    for (var ri = 0; ri < RULE_LIST.length; ri++) {
      var rule = RULE_LIST[ri], ruleHit = false, p3;
      for (var rw = 0; rw < rule.words.length; rw++) {
        while ((p3 = findWord(rule.words[rw]))) {
          var neg3 = isNegated(p3.start);
          take(p3.start, p3.len);
          if (neg3) {
            if (rule.slot === 'remote' && !slots.remote) { slots.remote = 'onsite'; matched.push({ slot: 'remote', v: 'onsite', word: rule.words[rw], neg: true }); }
            continue;
          }
          if (ruleHit) continue;
          ruleHit = true;
          var word = rule.words[rw];
          if (rule.slot === 'term') {
            (rule.q || []).forEach(function (t) { if (terms.indexOf(t) === -1) terms.push(t); });
          } else if (rule.slot === 'track') {
            if (!slots.track) { slots.track = rule.v; (rule.q || []).forEach(function (t) { if (terms.indexOf(t) === -1) terms.push(t); }); matched.push({ slot: 'track', v: rule.v, word: word }); }
            else if (slots.track === rule.v) { (rule.q || []).forEach(function (t) { if (terms.indexOf(t) === -1) terms.push(t); }); }
          } else if (!slots[rule.slot]) {
            slots[rule.slot] = rule.v;
            matched.push({ slot: rule.slot, v: rule.v, word: word });
          }
          if (rule.also) rule.also.forEach(function (pair) { if (!slots[pair[0]]) { slots[pair[0]] = pair[1]; matched.push({ slot: pair[0], v: pair[1], word: word }); } });
        }
      }
    }

    // 4) فلوس
    var payGood = false;
    for (var pg = 0; pg < PAY_GOOD.length; pg++) {
      var gp = findWord(norm(PAY_GOOD[pg]));
      if (gp) { take(gp.start, gp.len); payGood = true; }
    }
    var numText = '';
    for (var i2 = 0; i2 < padded.length; i2++) numText += used[i2] ? ' ' : padded[i2];
    for (var pn = 0; pn < PAY_NUM.length; pn++) {
      var mm = PAY_NUM[pn].exec(numText);
      if (!mm) continue;
      var n = parseFloat(String(mm[1]).replace(',', '.'));
      var unit = mm[2] || '';
      if (/الف|الاف|الفي|^k$/.test(unit)) n *= 1000;
      if (n >= 2000 && n <= 500000) {
        pay = { min: Math.round(n) };
        var hitTxt = mm[0].trim(), hp = numText.indexOf(hitTxt);
        if (hp > -1) for (var hi = 0; hi < hitTxt.length; hi++) used[hp + hi] = true;
        break;
      }
    }
    if (pay && pay.min) pay.cur = detectCurrency(text) || 'EGP';
    if (!pay && payGood) pay = { good: true };

    // 5) سنين الخبرة
    if (!slots.level) {
      var ex = EXP_RE.exec(text);
      if (ex && /خبر/.test(text)) {
        var yrs = parseInt(ex[1], 10);
        slots.level = yrs <= 1 ? 'entry' : (yrs <= 4 ? 'mid' : 'senior');
        matched.push({ slot: 'level', v: slots.level, word: ex[0] });
        var ep = padded.indexOf(ex[0]);
        if (ep > -1) take(ep + 1, ex[0].length);
      }
    }

    // 6) كلمات البحث المتبقية
    var rest = [];
    var cur = '';
    for (var j2 = 0; j2 < padded.length; j2++) {
      if (used[j2]) { if (cur) { rest.push(cur); cur = ''; } continue; }
      cur += padded[j2];
    }
    if (cur) rest.push(cur);
    var leftovers = [];
    rest.join(' ').split(/\s+/).forEach(function (tok) {
      tok = tok.replace(/^[.\s]+|[.\s]+$/g, '');
      if (!tok || tok.length < 2) return;
      if (FILLER_SET[tok]) return;
      if (/^[\d.,+]+$/.test(tok)) return;
      leftovers.push(tok);
    });
    var arTerms = [];
    leftovers.forEach(function (tok) {
      if (/^[a-z0-9+#.]+$/.test(tok)) { if (tok.length >= 2 && terms.indexOf(tok) === -1) terms.push(tok); }
      else arTerms.push(tok);
    });
    // مرادفات عربي للبحث
    var AR_SYN = { سائق: 'driver', مندوب: 'sales', مبيعات: 'sales', محاسب: 'accountant', مهندس: 'engineer', مدرس: 'teacher', ممرض: 'nurse', طباخ: 'chef', امن: 'security', استقبال: 'receptionist', فندق: 'hotel', بنك: 'bank', اداره: 'admin', تسويق: 'marketing', تصميم: 'design', برمجه: 'developer' };
    arTerms.forEach(function (tok) { if (AR_SYN[tok] && terms.indexOf(AR_SYN[tok]) === -1) terms.push(AR_SYN[tok]); });

    var slotCount = 0;
    for (var k in slots) if (slots[k] && (!Array.isArray(slots[k]) || slots[k].length)) slotCount++;
    if (pay) slotCount += 0.5;
    var confidence = Math.min(1, slotCount / 3);
    if (!slotCount && (terms.length || arTerms.length)) confidence = 0.35;
    if (!slotCount && !terms.length && !arTerms.length) confidence = 0;

    return {
      text: text,
      slots: slots,
      pay: pay,
      terms: terms.slice(0, 8),
      arTerms: arTerms.slice(0, 6),
      matched: matched,
      confidence: confidence,
      leftovers: leftovers
    };
  }


  /* ---------- البحث: بيحوّل الحالة (state) لنتايج ---------- */
  var HAY_CACHE = {}, GATE_CACHE = {};
  function hay(j) {
    var k = j.id || (j.title + '|' + j.company);
    if (HAY_CACHE[k]) return HAY_CACHE[k];
    var t = [j.title, j.company, j.city, j.countryLabel, j.trackLabel, (j.skills || []).join(' '), j.snippet].join(' ').toLowerCase();
    HAY_CACHE[k] = t;
    return t;
  }
  // للمطابقة بنستخدم المسمى والمهارات والشركة بس — مش وصف الشركة في الـsnippet
  function hayGate(j) {
    var k = j.id || (j.title + '|' + j.company);
    if (GATE_CACHE[k]) return GATE_CACHE[k];
    var t = [j.title, j.company, j.city, j.trackLabel, (j.skills || []).join(' ')].join(' ').toLowerCase();
    GATE_CACHE[k] = t;
    return t;
  }
  function dayOk(j, d) {
    var n = j.postedDays;
    if (n === null || n === undefined) return false;
    return n <= Number(d);
  }
  function cityGroupOf(key) {
    for (var i = 0; i < CITY_LIST.length; i++) if (CITY_LIST[i].key === key) return CITY_LIST[i];
    return null;
  }
  function cityOk(j, key) {
    if (!key) return true;
    var g = cityGroupOf(key);
    if (!g) return true;
    var c = String(j.city || '').toLowerCase();
    for (var m = 0; m < g.match.length; m++) if (c.indexOf(g.match[m]) !== -1) return true;
    return false;
  }
  function stateFrom(p) {
    var s = { city: '', country: [], track: '', level: '', kind: '', remote: '', travel: '', days: '', pay: null, terms: (p.terms || []).slice(), arTerms: (p.arTerms || []).slice() };
    var sl = p.slots || {};
    ['city', 'track', 'level', 'kind', 'remote', 'travel', 'days'].forEach(function (k) { if (sl[k]) s[k] = sl[k]; });
    if (sl.country) s.country = sl.country.slice();
    if (p.pay) s.pay = p.pay;
    return s;
  }
  var CUR_LABEL = { EGP: 'جنيه', USD: 'دولار', EUR: 'يورو', GBP: 'جنيه إسترليني', SAR: 'ريال', AED: 'درهم', QAR: 'ريال قطري', KWD: 'دينار', CAD: 'دولار كندي', MXN: 'بيزو', CZK: 'كرونة', '?': 'عملة مش معروفة' };
  var CUR_WORDS = [
    ['EGP', ['جنيه', 'جنية', 'جنيهات', 'egp', 'gypt']],
    ['USD', ['دولار', 'دولارات', 'usd', 'dollar', 'dollars', '\u062f\u0648\u0644\u0627\u0631']],
    ['EUR', ['يورو', 'eur', 'euro']],
    ['GBP', ['استرليني', 'جنيه استرليني', 'gbp', 'pound']],
    ['SAR', ['ريال سعودي', 'سعودي', 'sar']],
    ['AED', ['درهم', 'aed', 'dirham']],
    ['QAR', ['ريال قطري', 'qar']],
    ['KWD', ['دينار كويتي', 'kwd']],
    ['CAD', ['دولار كندي', 'cad']],
    ['MXN', ['mxn', 'peso']],
    ['CZK', ['czk', 'koruna']]
  ];
  function detectCurrency(text) {
    var t = ' ' + String(text || '').toLowerCase() + ' ';
    for (var i = 0; i < CUR_WORDS.length; i++) {
      var w = CUR_WORDS[i][1];
      for (var k = 0; k < w.length; k++) if (t.indexOf(w[k]) !== -1) return CUR_WORDS[i][0];
    }
    return '';
  }
  // عملة الوظيفة + المرتب الشهري (بنحوّل السنوي لشهري، ومفيش تحويل بين العملات)
  function salaryInfo(j) {
    var num = j.salaryNum || 0;
    if (!num) return null;
    var raw = String(j.salary || '');
    var cur = '?';
    if (/EGP|\u062c\u0646\u064a\u0647/i.test(raw)) cur = 'EGP';
    else if (/USD|US\$|\$/i.test(raw)) cur = 'USD';
    else if (/EUR|\u20ac/i.test(raw)) cur = 'EUR';
    else if (/GBP|\u00a3/i.test(raw)) cur = 'GBP';
    else if (/SAR/i.test(raw)) cur = 'SAR';
    else if (/AED/i.test(raw)) cur = 'AED';
    else if (/QAR/i.test(raw)) cur = 'QAR';
    else if (/KWD/i.test(raw)) cur = 'KWD';
    else if (/CAD/i.test(raw)) cur = 'CAD';
    else if (/MXN/i.test(raw)) cur = 'MXN';
    else if (/CZK/i.test(raw)) cur = 'CZK';
    var monthly = num;
    if (/year|annual|\u0633\u0646\u0648/i.test(raw)) monthly = Math.round(num / 12);
    return { cur: cur, monthly: monthly };
  }
  function cloneState(s) {
    return { city: s.city, country: (s.country || []).slice(), track: s.track, level: s.level, kind: s.kind, remote: s.remote, travel: s.travel, days: s.days, pay: s.pay, terms: s.terms, arTerms: s.arTerms };
  }
  var RELAX = ['days', 'kind', 'level', 'travel', 'city', 'track', 'pay'];

  function search(jobs, s) {
    s = cloneState(s);
    var terms = (s.terms || []).map(function (t) { return String(t).toLowerCase(); }).filter(Boolean);
    var arTerms = s.arTerms || [];
    var salMap = {};
    for (var sj = 0; sj < jobs.length; sj++) salMap[jobs[sj].id] = salaryInfo(jobs[sj]);
    function pass(j, st) {
      if (!cityOk(j, st.city)) return false;
      if (st.country && st.country.length && st.country.indexOf(j.countryCode || '') === -1) return false;
      if (st.track && j.track !== st.track) return false;
      if (st.level && j.level !== st.level) return false;
      if (st.kind && j.kind !== st.kind) return false;
      if (st.remote && j.remote !== st.remote) return false;
      if (st.travel === 'yes' && !j.relocation) return false;
      if (st.days && !dayOk(j, st.days)) return false;
      if (st.pay) {
        var si = salMap[j.id];
        if (!si) return false;
        if (st.pay.min) { var want = st.pay.cur || 'EGP'; if (si.cur !== want || si.monthly < st.pay.min) return false; }
      }
      return true;
    }
    // لازم تقرا الكلمات من الحالة اللي بتتجرّب، مش من الحالة الأصلية:
    // مراحل التوسيع بتغيّر الكلمات، وكانت بتتجاهلها فكانت بترجّع الفهرس كله.
    function matchesTerms(j, st) {
      var tm = (st && st.terms) ? st.terms : terms;
      var am = (st && st.arTerms) ? st.arTerms : arTerms;
      if (!tm.length && !am.length) return true;
      var h = hayGate(j);
      for (var i = 0; i < tm.length; i++) if (h.indexOf(String(tm[i]).toLowerCase()) !== -1) return true;
      for (var a = 0; a < am.length; a++) if (h.indexOf(am[a]) !== -1) return true;
      return false;
    }
    function score(j) {
      var h = hay(j), g = hayGate(j), title = String(j.title || '').toLowerCase(), sc = 0, hits = 0;
      for (var i = 0; i < terms.length; i++) {
        if (title.indexOf(terms[i]) !== -1) { sc += 7; hits++; }
        else if (g.indexOf(terms[i]) !== -1) { sc += 3; hits++; }
        else if (h.indexOf(terms[i]) !== -1) { sc += 1; hits++; }
      }
      for (var a = 0; a < arTerms.length; a++) if (h.indexOf(arTerms[a]) !== -1) { sc += 2; hits++; }
      var d = j.postedDays;
      if (d !== null && d !== undefined) { if (d <= 2) sc += 3; else if (d <= 7) sc += 2; else if (d <= 30) sc += 1; }
      if (s.pay && s.pay.min && (j.salaryNum || 0) >= s.pay.min) sc += 3;
      return { sc: sc, hits: hits };
    }
    // الترتيب: البلد اللي المستخدم سمّاه الأول. لو مسمّاش بلد، مصر الأول.
    // وبعدين الشغل عن بعد، وبعدين الباقي. الأحدث/الأنسب بيفصلوا جوه نفس المجموعة.
    var countryNamed = !!(s.country && s.country.length);
    function rankOf(j) {
      if (countryNamed) {
        if (s.country.indexOf(j.countryCode || '') !== -1) return 0;
        return j.remote === 'remote' ? 1 : 2;
      }
      if (j.countryCode === 'EG') return 0;
      if (j.remote === 'remote') return 1;
      return 2;
    }
    function run(st, useGate) {
      var base = [];
      for (var i = 0; i < jobs.length; i++) if (pass(jobs[i], st)) base.push(jobs[i]);
      if (!useGate) return base;
      return base.filter(function (j) { return matchesTerms(j, st); });
    }
    function sortOut(list) {
      var arr = list.slice();
      arr.sort(function (a, b) {
        var pa = a.postedAt || '', pb = b.postedAt || '';
        if (pa !== pb) return pa < pb ? 1 : -1;
        return (b.descLen || 0) - (a.descLen || 0);
      });
      return arr;
    }

    var THIN_MIN = 6;
    var KIND_TERMS = {
      part: ['part time', 'part-time', 'parttime', 'بارت تايم', 'دوام جزئي', 'نصف دوام'],
      intern: ['intern', 'internship', 'trainee', 'تدريب', 'انترنشيب'],
      contract: ['contract', 'freelance', 'مؤقت', 'بالعقد']
    };

    var hadPayMin = !!(s.pay && s.pay.min); // المستخدم كتب رقم مرتب بنفسه؟
    var mode = 'ok', dropped = [], payRelaxed = false, useless = [], list = run(s, true);
    // مرتب برقم: لو مفيش حاجة بالرقم ده، نعرض اللي مرتبه معلن برضه (بدون حد أدنى)
    if (!list.length && s.pay && s.pay.min) {
      var stPay = cloneState(s); stPay.pay = { good: true };
      var tPay = run(stPay, true);
      if (tPay.length) { s = stPay; list = tPay; payRelaxed = true; }
    }

    // مدينة اتسمّت ومفيش فيها ولا وظيفة: مبنوسّعش صامتين ونعرض الفهرس كله — بنقول الحقيقة
    // ونقترح أقرب مدن فيها شغل، والقرار للمستخدم.
    if (s.city) {
      var cityCount = 0;
      for (var cj = 0; cj < jobs.length; cj++) if (cityOk(jobs[cj], s.city)) { cityCount++; break; }
      if (!cityCount) {
        var sg = [];
        for (var gi = 0; gi < CITY_LIST.length; gi++) {
          var gk = CITY_LIST[gi];
          if (gk.key === s.city) continue;
          var n = 0;
          for (var gj = 0; gj < jobs.length; gj++) if (cityOk(jobs[gj], gk.key)) n++;
          if (n) sg.push({ key: gk.key, label: gk.label, n: n, eg: gk.country === 'EG' ? 0 : 1 });
        }
        // المدن المصرية الأول (المستخدم بيدوّر في مصر)، وبعدين الأكتر وظايف
        sg.sort(function (a, b) { return (a.eg - b.eg) || (b.n - a.n); });
        return {
          items: [], total: 0, mode: 'city-empty', dropped: [], useless: [], payRelaxed: false,
          thin: false, beforeCount: 0, kindRelaxed: false, countryNamed: countryNamed, gateDropped: false,
          cityEmpty: { city: s.city, label: (cityGroupOf(s.city) || {}).label || s.city, suggest: sg.slice(0, 3) }
        };
      }
    }

    // مرحلة أ٠: نوع الدوام المسجّل نادر (بارت تايم ١٢ وظيفة في الفهرس كله) — لو مفيش نتايج،
    // ندور على الكلمة نفسها في نص الوظيفة بدل ما نرمي الفلتر ونجيب أي حاجة.
    var kindRelaxed = false;
    if (!list.length && s.kind && KIND_TERMS[s.kind]) {
      var stK = cloneState(s);
      stK.kind = '';
      stK.terms = (stK.terms || []).concat(KIND_TERMS[s.kind]);
      var tK = run(stK, true);
      if (tK.length) { s = stK; list = tK; kindRelaxed = true; }
    }

    // مرحلة أ: نفس الفلاتر بس بندوس على الأقل فلتر واحد لحد ما نلاقي نتايج مطابقة للكلام
    if (!list.length && (terms.length || arTerms.length)) {
      var st = cloneState(s);
      for (var r = 0; r < RELAX.length; r++) {
        var k = RELAX[r];
        if (!st[k] || (Array.isArray(st[k]) && !st[k].length)) continue;
        st[k] = Array.isArray(st[k]) ? [] : '';
        var t = run(st, true);
        if (t.length) { list = t; dropped.push(k); break; }
      }
    }
    // لو المستخدم كتب كلام بس من غير أي فلتر، مفيش معنى إننا نعرض الفهرس كله كـ«أقرب حاجة»
    var hasSlots = !!(s.city || (s.country && s.country.length) || s.track || s.level || s.kind || s.remote || s.travel || s.days || s.pay);
    // مرحلة ب: مفيش حاجة مطابقة للكلام — نجيب أقرب حاجة بالفلاتر بس (من غير مطابقة الكلام)
    if (!list.length && hasSlots) {
      list = run(s, false);
      if (list.length) { mode = 'weak'; dropped = ['terms']; }
    }
    // مرحلة ج: ولا بالفلاتر — نوسّع الفلاتر نفسها
    if (!list.length && hasSlots) {
      var st2 = cloneState(s);
      for (var r2 = 0; r2 < RELAX.length; r2++) {
        var k2 = RELAX[r2];
        if (!st2[k2] || (Array.isArray(st2[k2]) && !st2[k2].length)) continue;
        st2[k2] = Array.isArray(st2[k2]) ? [] : '';
        var t2 = run(st2, false);
        if (t2.length) { list = t2; mode = 'weak'; dropped = ['terms', k2]; break; }
      }
    }
    // مرحلة د: النتايج قليلة أوي — نوسّع بأقل خسارة ممكنة (مرتب ثم تاريخ النشر ثم فرصة سفر).
    // الفلاتر اللي المستخدم قالها بلفظه (مجال/مدينة/مستوى/كلمات) عمرها ما بتتشال هنا.
    var thin = false, beforeCount = list.length;
    if (list.length && list.length < THIN_MIN) {
      var SOFT = ['pay', 'days', 'travel'];
      for (var s3 = 0; s3 < SOFT.length; s3++) {
        var ks = SOFT[s3];
        if (!s[ks]) continue;
        // رقم مرتب صريح المستخدم كتبه بنفسه مايتشالش — ده طلب واضح، بنحترمه ونقول النتايج قليلة
        if (ks === 'pay' && hadPayMin) continue;
        var st3 = cloneState(s);
        st3[ks] = (ks === 'pay') ? null : '';
        var t3 = run(st3, true);
        if (t3.length >= THIN_MIN) { s = st3; list = t3; dropped = [ks]; thin = true; break; }
      }
    }
    // مرحلة هـ: لو لسه النتايج قليلة، ندور على كلمة نوع الدوام في الوصف
    if (list.length < THIN_MIN && s.kind && KIND_TERMS[s.kind]) {
      var st4 = cloneState(s);
      st4.kind = '';
      st4.terms = (st4.terms || []).concat(KIND_TERMS[s.kind]);
      var t4 = run(st4, true);
      if (t4.length > list.length && t4.length >= THIN_MIN) { s = st4; list = t4; kindRelaxed = true; }
    }
    // فلتر مش بيفلتر: أي فلتر لوحده بيرجّع ٩٠٪+ من الفهرس بيتشال
    if (list.length) {
      var PRUNE = ['days', 'kind', 'level', 'travel', 'remote', 'country', 'city', 'track', 'pay'];
      for (var q = 0; q < PRUNE.length; q++) {
        var kq = PRUNE[q], vq = s[kq];
        if (!vq || (Array.isArray(vq) && !vq.length)) continue;
        if (kq === 'pay') continue; // المرتب فلتر حقيقي دايماً (154 وظيفة بس) — مش محتاج قياس
        var solo = cloneState(s);
        ['city', 'country', 'track', 'level', 'kind', 'remote', 'travel', 'days'].forEach(function (kk) {
          if (kk !== kq) solo[kk] = Array.isArray(solo[kk]) ? [] : '';
        });
        solo.pay = null; solo.terms = []; solo.arTerms = [];
        if (run(solo, false).length >= jobs.length * 0.9) {
          useless.push(kq);
          if (Array.isArray(s[kq])) s[kq] = []; else s[kq] = '';
        }
      }
      if (useless.length) { var relist = run(s, true); if (relist.length) list = relist; }
    }
    if (!list.length) return { items: [], total: 0, mode: 'none', dropped: [], useless: [], payRelaxed: false, thin: false, beforeCount: 0, kindRelaxed: false, gateDropped: false };
    // ترتيب النتايج: مصر الأول، وبعدين الأقرب لكلام المستخدم، وبعدين الأحدث.
    // (قبل كده كان الأحدث بس، فكانت وظيفة ألمانية تطلع فوق وظيفة مصرية مطابقة.)
    var ranked = list.map(function (j) { var sc = score(j); return { j: j, sc: sc.sc, r: rankOf(j) }; });
    ranked.sort(function (a, b) {
      if (a.r !== b.r) return a.r - b.r;
      if (b.sc !== a.sc) return b.sc - a.sc;
      var pa = a.j.postedAt || '', pb = b.j.postedAt || '';
      if (pa !== pb) return pa < pb ? 1 : -1;
      return (b.j.descLen || 0) - (a.j.descLen || 0);
    });
    var out = ranked.map(function (x) { return x.j; }), seen = {}, uniq = [];
    for (var u = 0; u < out.length; u++) {
      var jj = out[u], key = (jj.title + '|' + jj.company + '|' + jj.city).toLowerCase();
      if (seen[key]) continue;
      seen[key] = 1; uniq.push(jj);
    }
    return { items: uniq, total: uniq.length, mode: mode, dropped: dropped, useless: useless, payRelaxed: payRelaxed, thin: thin, beforeCount: beforeCount, kindRelaxed: kindRelaxed, countryNamed: countryNamed, gateDropped: dropped.indexOf('terms') !== -1 };
  }

  return {
    parse: parse,
    search: search,
    stateFrom: stateFrom,
    norm: norm,
    salaryInfo: salaryInfo,
    detectCurrency: detectCurrency,
    CUR_LABEL: CUR_LABEL,
    CITIES: CITY_LIST,
    COUNTRIES: COUNTRY_LIST,
    COUNTRY_LABEL: COUNTRY_LABEL,
    cityGroup: function (key) { for (var i = 0; i < CITY_LIST.length; i++) if (CITY_LIST[i].key === key) return CITY_LIST[i]; return null; }
  };
});
