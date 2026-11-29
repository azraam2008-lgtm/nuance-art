import assert from 'node:assert/strict';
import { carrierDist, cityDist, dayHourMatrix, itemCountDist, monthOf, opsMetrics, type DistOrder } from '../src/lib/reports/distribution';

const o = (p: Partial<DistOrder> & { order_date: string }): DistOrder => ({ status: 'delivered', shipped_at: null, carrier: null, items: [{ quantity: 1 }], ...p });

// 2026-11-23 Pazartesi 10:30 TR = 07:30 UTC; 2026-11-29 Pazar 23:30 TR = 20:30 UTC
const m = dayHourMatrix([o({ order_date: '2026-11-23T07:30:00Z' }), o({ order_date: '2026-11-29T20:30:00Z' }), o({ order_date: '2026-11-29T20:30:00Z', status: 'cancelled' })]);
assert.equal(m[3][0], 1, 'Pazartesi 09-12');
assert.equal(m[7][6], 1, 'Pazar 21-24, iptal sayılmaz');

const ic = itemCountDist([o({ order_date: 'x', items: [{ quantity: 1 }] }), o({ order_date: 'x', items: [{ quantity: 2 }, { quantity: 5 }] })]);
assert.equal(ic[0].count, 1); assert.equal(ic[5].count, 1, '7 ürün → 6+'); assert.equal(ic[0].share, 0.5);

const cd = cityDist([o({ order_date: 'x', city: 'İZMİR', district: 'Bornova' }), o({ order_date: 'x', city: 'izmir', district: 'Buca' }), o({ order_date: 'x', city: 'Bursa' }), o({ order_date: 'x' })]);
assert.equal(cd.total, 4); assert.equal(cd.unknown, 1);
assert.equal(cd.cities[0].count, 2, 'büyük/küçük harf birleşir');
assert.equal(cd.cities[0].districts.length, 2);

assert.equal(carrierDist([o({ order_date: 'x', carrier: 'Aras' }), o({ order_date: 'x' })])[0].share, 0.5);

const ops = opsMetrics([
  o({ order_date: '2026-11-01T00:00:00Z', shipped_at: '2026-11-01T20:00:00Z', items: [{ quantity: 2 }], cost: { deadline: '2026-11-02T00:00:00Z', fast_eligible: true, fast_met: true },
      history: [{ status: 'Delivered', createdDate: Date.parse('2026-11-03T03:00:00Z') }] }),
  o({ order_date: '2026-11-01T00:00:00Z', shipped_at: '2026-11-03T00:00:00Z', status: 'returned', cost: { deadline: '2026-11-02T00:00:00Z', fast_eligible: false, fast_met: null } }),
  o({ order_date: '2026-11-01T00:00:00Z', status: 'cancelled' }),
]);
assert.equal(ops.soldUnits, 3, 'iptal hariç, iade dahil');
assert.equal(ops.returnedUnits, 1);
assert.equal(ops.returnRate, 0.3333);
assert.equal(ops.cancelRate, 0.3333);
assert.equal(ops.shipHours, 34, '(20 + 48) / 2');
assert.equal(ops.onTimeRate, 0.5);
assert.equal(ops.deliveryHours, 48, 'Delivered TR saati → UTC');
assert.equal(ops.fastShare, 0.5);
assert.equal(ops.fastOnTime, 1);
assert.equal(monthOf('2026-11-30T22:00:00Z'), '2026-12', 'Türkiye saatine göre ay');
console.log('distribution.test.ts: tüm kontroller geçti');
