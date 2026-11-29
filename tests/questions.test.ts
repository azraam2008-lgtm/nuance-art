import assert from 'node:assert/strict';
import { answerStats, formatDuration } from '../src/lib/questions-stats';

const t = (h: number) => new Date(Date.UTC(2026, 10, 29, 0, 0) + h * 3600_000).toISOString();
const s = answerStats([
  { createdAt: t(0), answeredAt: t(0.5) },   // 30 dk
  { createdAt: t(0), answeredAt: t(3) },     // 180 dk
  { createdAt: t(0), answeredAt: null },     // sayılmaz
]);
assert.equal(s.counted, 2);
assert.equal(s.withinHour, 0.5);
assert.equal(s.avgMinutes, 105);
assert.deepEqual(answerStats([]), { withinHour: null, avgMinutes: null, counted: 0 });
assert.equal(formatDuration(45), '45 dk');
assert.equal(formatDuration(190), '3 sa 10 dk');
assert.equal(formatDuration(60 * 50), '2 gün 2 sa');
console.log('questions.test.ts: tüm kontroller geçti');
