// إعدادات الموقع — كل حاجة بتتغير من غير كود بتتظبط من هنا.
window.SEKKA_CONFIG = {
  // قناة واتساب «وظايف النهاردة»: حط معرّف القناة أو اللينك الكامل.
  // مثال: '0029VbAbCdEfGhIjKlMnOpQr' أو 'https://whatsapp.com/channel/0029Vb...'.
  // لو سبتها فاضية، زرار القناة مش هيظهر في أي صفحة.
  // رابط Worker الملخصات (اختياري): لو موجود، أي وظيفة ملهاش ملخص بيتولّد أول ما حد يفتحها.
  SUMMARY_ENDPOINT: 'https://sekka-fahemni.sekka-jobs.workers.dev/summary',
  WHATSAPP_CHANNEL: 'https://whatsapp.com/channel/0029VbEaYN3C1FuHOi4CEF3a',
  // مفاتيح الميزات: true = ظاهرة، false = مخفية
  features: {
    jobSummaries: true,      // «فهمني الوظيفة»
    governorates: true,      // صفحات المحافظات
    treasure: true,          // «كنز النهاردة»
    whatsappChannel: true,   // زرار قناة واتساب
    plans: true,             // صفحة الخطط
    employerPlans: false,    // باقات أصحاب الشغل (قريب)
    personalAssistant: false // المساعد الشخصي (قريب)
  }
};
