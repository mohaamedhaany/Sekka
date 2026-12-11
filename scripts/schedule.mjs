// مصدر الحقيقة الوحيد لمواعيد تحديث الفهرس: الـcron اللي في .github/workflows/update.yml.
// الصفحة بتعدّ للنتوء الجاي، فأي تغيير في الجدول لازم يوصل للصفحة من نفسه مش من قايمة مكتوبة بإيد.
import fs from 'node:fs';

export function cronFromWorkflow(file = '.github/workflows/update.yml') {
  const s = fs.readFileSync(file, 'utf8');
  const m = /-\s*cron:\s*'([^']+)'/.exec(s) || /-\s*cron:\s*"([^"]+)"/.exec(s);
  if (!m) throw new Error('مفيش cron في ' + file);
  return m[1].trim();
}

// "0 6,12,18,21 * * *" → [[6,0],[12,0],[18,0],[21,0]] بالـUTC
export function slotsFromCron(cron) {
  const f = String(cron).trim().split(/\s+/);
  if (f.length < 5) throw new Error('cron ناقص: ' + cron);
  const [mi, h, dom, mon, dow] = f;
  if (!/^\d+$/.test(mi)) throw new Error('الدقيقة لازم تكون رقم ثابت: ' + cron);
  if (dom !== '*' || mon !== '*' || dow !== '*') throw new Error('الجدول لازم يكون يومي: ' + cron);
  const hours = h.split(',').map(Number);
  if (hours.some(n => !Number.isInteger(n) || n < 0 || n > 23)) throw new Error('ساعات غلط: ' + cron);
  return hours.map(x => [x, Number(mi)]).sort((a, b) => a[0] - b[0]);
}

// بوابة التكرار في الـworkflow: لو أوسع من أقرب فاصل بين نوبتين، النوبة دي بتتشال من غير ما حد ياخد باله.
export function guardMinutesFromWorkflow(file = '.github/workflows/update.yml') {
  const s = fs.readFileSync(file, 'utf8');
  const m = /-d\s*'(\d+)\s*(hours?|minutes?)\s+ago'/.exec(s);
  if (!m) throw new Error('مفيش بوابة تكرار في ' + file);
  return Number(m[1]) * (/hour/i.test(m[2]) ? 60 : 1);
}

export function nextSlotUtc(now, slots) {
  const t = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let k = 0; k < 8; k++) {
    for (const [h, mi] of slots) {
      const T = t + k * 86400000 + h * 3600000 + (mi || 0) * 60000;
      if (T > now.getTime()) return new Date(T);
    }
  }
  return new Date(now.getTime() + 3600000);
}
