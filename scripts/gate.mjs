// بوابة النشر: كل الحسابات هنا، ومفيش أي اعتماد على postedDays المخزّن.
// 1) العمر بيتحسب من postedAt كل مرة، والوظايف اللي ملهاش تاريخ بتدخل سلة لوحدها ومش بتتقارن بالعمر.
// 2) lastSeenAt بيتحدث مع كل سحب ناجح.
// 3) وظيفة بتتشال لو اختفت من مصدرها بشرط إن سحب المصدر ده خلص كامل؛ لو السحب ناقص أو 429 مبنشيلش حاجة.
export function ageInDays(postedAt, now = new Date()) {
  if (!postedAt) return null;
  const s = String(postedAt);
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
  const d = new Date(s.slice(0, 10) + 'T00:00:00Z');
  if (isNaN(d.getTime())) return null;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.floor((today - d.getTime()) / 86400000));
}

// عنوان مالوش كلمات حقيقية (أرقام بس، حرف واحد، رموز) مش وظيفة — بيتشال زي الوصف الناقص.
// الشرط: ٣ حروف على الأقل، وفيه حرف لاتيني أو عربي واحد على الأقل.
export function titleOk(t) {
  const s = String(t == null ? '' : t).trim();
  if (!s) return false;
  const letters = s.replace(/[^0-9A-Za-z\u0600-\u06FF]/g, '');
  if (letters.length < 3) return false;
  return /[A-Za-z\u0600-\u06FF]/.test(s);
}

export function applyGate(jobs, opts = {}) {
  const now = opts.now || new Date();
  const maxAge = opts.maxAge ?? 45;
  const minDesc = opts.minDesc ?? 600;
  const blocked = new Set(opts.blocked || []);
  const pulls = opts.pulls || {};
  const keep = [], pending = [], undated = [];
  const dropped = { old: [], thin: [], title: [], blocked: [], gone: [] };
  for (const j of jobs) {
    if (blocked.has(j.source)) { dropped.blocked.push(j); continue; }
    const days = ageInDays(j.postedAt, now);
    j.postedDays = days;                       // القيمة المخزّنة بتتصحح كل مرة
    if (days === null) undated.push(j.id);
    if (days !== null && days > maxAge) { dropped.old.push(j); continue; }
    const p = pulls[j.source];
    if (p && p.complete && j.lastSeenAt && new Date(j.lastSeenAt) < new Date(p.startedAt)) {
      dropped.gone.push(j); continue;          // اختفت من مصدر اتسحب كامل
    }
    if (!((j.descLen || 0) >= minDesc)) { dropped.thin.push(j); continue; }
    if (!titleOk(j.title)) { dropped.title.push(j); continue; }
    keep.push(j);
  }
  // شبكة أمان: سحب «كامل» بيشيل نسبة ضخمة من مصدر واحد = السحب ناقص مش الوظايف اختفت.
  // حصلت فعلاً في ٢٢ ديسمبر: سحب مصر اتسجل كامل بعد ٦ طلبات، ف٦٦٩ وظيفة مصرية اتشالت.
  // بنرجّعهم للبوابة كأن السحب ناقص، وبنسجّل المصادر المشتبه فيها.
  const totalBySource = {}, goneBySource = {};
  for (const j of jobs) totalBySource[j.source] = (totalBySource[j.source] || 0) + 1;
  for (const j of dropped.gone) goneBySource[j.source] = (goneBySource[j.source] || 0) + 1;
  const suspectGone = Object.entries(goneBySource)
    .filter(([src, n]) => n >= 20 && n > 0.2 * (totalBySource[src] || 0))
    .map(([src]) => src);
  if (suspectGone.length) {
    const back = dropped.gone.filter(j => suspectGone.includes(j.source));
    dropped.gone = dropped.gone.filter(j => !suspectGone.includes(j.source));
    for (const j of back) {
      const days = ageInDays(j.postedAt, now);
      if (days !== null && days > maxAge) { dropped.old.push(j); continue; }
      if (!((j.descLen || 0) >= minDesc)) { dropped.thin.push(j); continue; }
      if (!titleOk(j.title)) { dropped.title.push(j); continue; }
      keep.push(j);
    }
  }
  return { keep, pending, undated, dropped, suspectGone };
}
