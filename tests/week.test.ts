import assert from 'node:assert/strict';
import { weekStartIso } from '../src/lib/orders/week';

// Salı 22.12.2026 14:00 TR → pazartesi 21.12.2026 00:00 TR = 20.12 21:00Z
assert.equal(weekStartIso(new Date('2026-12-22T11:00:00Z')), '2026-12-20T21:00:00.000Z');
// Pazartesi 00:30 TR (pazar 21:30Z) → aynı pazartesi
assert.equal(weekStartIso(new Date('2026-12-20T21:30:00Z')), '2026-12-20T21:00:00.000Z');
// Pazar 23:59 TR → önceki pazartesi
assert.equal(weekStartIso(new Date('2026-12-20T20:59:00Z')), '2026-12-13T21:00:00.000Z');
// Ay ve yıl sınırı: Cuma 1.1.2027 → pazartesi 28.12.2026
assert.equal(weekStartIso(new Date('2027-01-01T09:00:00Z')), '2026-12-27T21:00:00.000Z');
console.log('week: geçti');
