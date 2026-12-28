// فلتر الملاءمة لمصادر feeds العامة — في ملف لوحده عشان الاختبار يستورده من غير ما يشغّل السحب.
// سِكّة معمول لمصري بيدور على شغل: بناخد الريموت، أو اللي فيها تأشيرة/نقل، أو اللي في بلد عربي.
export const ARAB = new Set(['EG', 'SA', 'AE', 'QA', 'KW', 'BH', 'OM', 'JO', 'MA', 'DZ', 'TN', 'LY', 'SD', 'LB', 'IQ', 'PS', 'YE']);
export const VISA = /visa sponsorship|we sponsor|work permit|relocation (package|support|assistance|bonus)|blue card|skilled (worker|immigrant) visa|حق العمل|تأشيرة|إقامة/i;
export function relevantForEgypt(rec) {
  if (!rec) return false;
  if (rec.remote === 'remote') return true;
  if (rec.countryCode === 'WW' || ARAB.has(rec.countryCode)) return true;
  return VISA.test(String(rec.desc || rec.snippet || ''));
}
