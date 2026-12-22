// اختبارات بوابة النشر: بنثبت بيها إن الشيل بيحصل في وقته والباقي بيتحفظ.
import assert from 'node:assert';
import { applyGate, ageInDays } from './gate.mjs';

const now = new Date('2026-12-10T21:00:00Z');
const daysAgo = n => new Date(now.getTime() - n * 86400000).toISOString().slice(0, 10);
const job = (o) => ({ id: o.id, source: o.source || 'workable', title: o.title ?? 'مطور برمجيات', postedAt: o.postedAt === null ? null : (o.postedAt ?? daysAgo(o.days ?? 1)), descLen: o.descLen ?? 900, postedDays: o.postedDays ?? null, lastSeenAt: o.lastSeenAt ?? now.toISOString() });

const results = [];
const t = (name, fn) => { try { fn(); results.push([name, 'PASS']); } catch (e) { results.push([name, 'FAIL: ' + e.message]); } };

t('closed job under 45 days is dropped when its source pull completed', () => {
  const pulls = { workable: { complete: true, startedAt: new Date(now.getTime() - 3600000).toISOString() } };
  const j = job({ id: 'closed', days: 5, lastSeenAt: new Date(now.getTime() - 7200000).toISOString() });
  const r = applyGate([j], { now, pulls });
  assert.equal(r.keep.length, 0, 'should not keep the closed job');
  assert.equal(r.dropped.gone.length, 1, 'should be counted as gone');
});

t('stored day-44 job that really crossed the cutoff is dropped by age', () => {
  const j = job({ id: 'stale', days: 46, postedDays: 44 });
  const r = applyGate([j], { now, pulls: {} });
  assert.equal(r.keep.length, 0);
  assert.equal(r.dropped.old.length, 1, 'should be dropped as old');
  assert.equal(r.dropped.old[0].postedDays, 46, 'postedDays must be recomputed to 46');
});

t('partial or 429 pull keeps everything and records the incomplete pull', () => {
  const pulls = { workable: { complete: false, reason: 'http 429', startedAt: new Date(now.getTime() - 3600000).toISOString() } };
  const j = job({ id: 'maybe-gone', days: 5, lastSeenAt: new Date(now.getTime() - 7200000).toISOString() });
  const r = applyGate([j], { now, pulls });
  assert.equal(r.keep.length, 1, 'must keep the job when the pull is incomplete');
  assert.equal(r.dropped.gone.length, 0);
});

t('undated job is kept and bucketed separately, never age-compared', () => {
  const j = { id: 'nodate', source: 'jooble', title: 'محاسب', postedAt: null, postedDays: 999, descLen: 900 };
  const r = applyGate([j], { now, pulls: {} });
  assert.equal(r.keep.length, 1);
  assert.equal(r.undated.length, 1);
  assert.equal(r.keep[0].postedDays, null, 'stored 999 must be wiped');
});

t('ageInDays recomputes from postedAt', () => {
  assert.equal(ageInDays(daysAgo(0), now), 0);
  assert.equal(ageInDays(daysAgo(45), now), 45);
  assert.equal(ageInDays(daysAgo(46), now), 46);
  assert.equal(ageInDays(null, now), null);
});

t('thin description goes to pending, not published', () => {
  const j = job({ id: 'thin', days: 2, descLen: 120 });
  const r = applyGate([j], { now, pulls: {} });
  assert.equal(r.keep.length, 0);
  assert.equal(r.dropped.thin.length, 1);
});

t('job with a numeric-only title is not published', () => {
  const j = job({ id: 'numeric-title', days: 3, descLen: 1800 });
  j.title = 10735;
  const r = applyGate([j], { now, pulls: {} });
  assert.equal(r.keep.length, 0, 'a bare number is not a title');
  assert.equal(r.dropped.title.length, 1, 'should land in the title bucket');
});

t('one-letter and symbol titles are rejected, real short titles are kept', () => {
  const one = job({ id: 'one', days: 3, descLen: 1800 }); one.title = 'A';
  const sym = job({ id: 'sym', days: 3, descLen: 1800 }); sym.title = '★ ★';
  const ok = job({ id: 'ok', days: 3, descLen: 1800 }); ok.title = 'مطور';
  const r = applyGate([one, sym, ok], { now, pulls: {} });
  assert.equal(r.keep.length, 1, 'only the real title survives');
  assert.equal(r.dropped.title.length, 2);
});

t('complete pull that would drop most of a source is treated as incomplete', () => {
  const pulls = { workable: { complete: true, startedAt: '2026-12-01T00:00:00Z' } };
  // ٣٠ وظيفة، ٢٥ منهم مش ظاهرة في السحب = ٨٣% من المصدر
  const jobs = [];
  for (let i = 0; i < 25; i++) { const j = job({ id: 'w-gone-' + i, days: 5, descLen: 1800 }); j.source = 'workable'; j.lastSeenAt = '2026-11-20T00:00:00Z'; jobs.push(j); }
  for (let i = 0; i < 5; i++) { const j = job({ id: 'w-seen-' + i, days: 5, descLen: 1800 }); j.source = 'workable'; j.lastSeenAt = '2026-12-02T00:00:00Z'; jobs.push(j); }
  const r = applyGate(jobs, { now, pulls });
  assert.equal(r.dropped.gone.length, 0, 'no mass removal on an implausible complete pull');
  assert.equal(r.keep.length, 30, 'everything stays published');
  assert.deepEqual(r.suspectGone, ['workable'], 'source flagged as suspect');
});

t('complete pull that drops one job of many still removes it', () => {
  const pulls = { workable: { complete: true, startedAt: '2026-12-01T00:00:00Z' } };
  const jobs = [];
  for (let i = 0; i < 30; i++) { const j = job({ id: 'w-keep-' + i, days: 5, descLen: 1800 }); j.source = 'workable'; j.lastSeenAt = '2026-12-02T00:00:00Z'; jobs.push(j); }
  const gone = job({ id: 'w-gone', days: 5, descLen: 1800 }); gone.source = 'workable'; gone.lastSeenAt = '2026-11-20T00:00:00Z';
  jobs.push(gone);
  const r = applyGate(jobs, { now, pulls });
  assert.equal(r.dropped.gone.length, 1, 'a single disappearance is still removed');
  assert.deepEqual(r.suspectGone, []);
});

for (const [n, s] of results) console.log(s.padEnd(6), n);
const failed = results.filter(([, s]) => s.startsWith('FAIL'));
console.log(JSON.stringify({ passed: results.length - failed.length, failed: failed.length }));
process.exit(failed.length ? 1 : 0);
