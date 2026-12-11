// اختبار مواعيد التحديث: الصفحة بتوعد المستخدم بمعاد التحديث الجاي، فالوعد ده لازم يطابق
// الـcron اللي بيشغّل الـworkflow فعلاً، والبوابة ما تشالش نوبة كاملة.
import assert from 'node:assert';
import fs from 'node:fs';
import { cronFromWorkflow, slotsFromCron, guardMinutesFromWorkflow, nextSlotUtc } from './schedule.mjs';

const results = [];
const t = (name, fn) => { try { fn(); results.push([name, 'PASS']); } catch (e) { results.push([name, 'FAIL: ' + e.message]); } };

const cron = cronFromWorkflow();
const slots = slotsFromCron(cron);

t('الجدول يومي وفيه من ٣ لـ٦ نوبات', () => {
  assert.ok(slots.length >= 3 && slots.length <= 6, 'عدد النوبات ' + slots.length);
});

t('النوبات مرتبة ومفيش تكرار', () => {
  const key = slots.map(([h, m]) => h * 60 + m);
  assert.deepEqual(key, [...new Set(key)].sort((a, b) => a - b), 'الترتيب: ' + key.join(','));
});

t('بوابة التكرار أضيق من أقرب فاصل بين نوبتين', () => {
  const mins = slots.map(([h, m]) => h * 60 + m);
  const gaps = mins.map((v, i) => (i + 1 < mins.length ? mins[i + 1] - v : mins[0] + 1440 - v));
  const smallest = Math.min(...gaps);
  const guard = guardMinutesFromWorkflow();
  assert.ok(guard < smallest, `البوابة ${guard} دقيقة مش أصغر من الفاصل ${smallest} — النوبة دي بتتشال من غير ما حد ياخد باله`);
});

t('meta.json بيحمل نفس المواعيد اللي في الـcron', () => {
  const meta = JSON.parse(fs.readFileSync('data/meta.json', 'utf8'));
  assert.ok(Array.isArray(meta.slotsUtc), 'meta.slotsUtc مش موجود — شغّل node scripts/gen-list.mjs');
  assert.deepEqual(meta.slotsUtc, slots, 'meta.slotsUtc = ' + JSON.stringify(meta.slotsUtc));
  assert.equal(meta.slots, undefined, 'meta.slots القديم لازم يتشال');
});

t('العدّاد بيحسب النوبة الجاية صح', () => {
  const now = new Date('2026-12-11T16:55:00Z'); // 18:55 القاهرة
  const next = nextSlotUtc(now, slots);
  assert.ok(next.getTime() > now.getTime(), 'لازم يكون في المستقبل');
  const key = next.getUTCHours() * 60 + next.getUTCMinutes();
  assert.ok(slots.some(([h, m]) => h * 60 + m === key), 'طلع ' + next.toISOString() + ' مش على نوبة');
  assert.equal(key, 18 * 60, 'بعد 16:55Z النوبة الجاية 18:00Z');
});

t('آخر نوبة في اليوم بتلف على أول نوبة بكرة', () => {
  const now = new Date('2026-12-11T21:30:00Z');
  const next = nextSlotUtc(now, slots);
  assert.equal(next.toISOString(), '2026-12-12T06:00:00.000Z');
});

for (const [n, s] of results) console.log(s.padEnd(6), n);
const failed = results.filter(([, s]) => s.startsWith('FAIL'));
console.log(JSON.stringify({ passed: results.length - failed.length, failed: failed.length, cron, slots }));
process.exit(failed.length ? 1 : 0);
