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
import { amountDist, customerSplit, orderAverages, productSales } from '../src/lib/reports/distribution';
const av = orderAverages([o({ order_date: 'x', total_amount: 100, items: [{ quantity: 1 }] }), o({ order_date: 'x', total_amount: 300, items: [{ quantity: 2 }] }), o({ order_date: 'x', total_amount: 999, status: 'cancelled' })]);
assert.deepEqual(av, { avgAmount: 200, avgUnits: 1.5, orders: 2 });
const ad = amountDist([o({ order_date: 'x', total_amount: 249.9 }), o({ order_date: 'x', total_amount: 250 }), o({ order_date: 'x', total_amount: 5000 })]);
assert.equal(ad[0].count, 1, '249,90 → 0-249'); assert.equal(ad[1].count, 1); assert.equal(ad[7].count, 1, '3000 ve üzeri');
const cs = customerSplit([o({ order_date: 'x', customer_name: 'Ayşe  YILMAZ' }), o({ order_date: 'x', customer_name: 'Mehmet Kaya' }), o({ order_date: 'x' })], new Set(['ayşe yılmaz']));
assert.deepEqual(cs, { newCount: 1, existingCount: 1, unknown: 1 });
const ps = productSales([
  { order_status: 'delivered', product_id: 'p1', sku: 'A', title: 'A', quantity: 2 },
  { order_status: 'cancelled', product_id: 'p1', sku: 'A', title: 'A', quantity: 1 },
  { order_status: 'returned', product_id: null, sku: 'B', title: 'B', quantity: 1 },
]);
assert.equal(ps[0].productId, 'p1'); assert.equal(ps[0].orders, 2); assert.equal(ps[0].units, 3); assert.equal(ps[0].cancelled, 1);
assert.equal(Math.round(ps[0].cancelRate * 100), 33);
assert.equal(ps[1].returnRate, 1, 'ürüne bağlı olmayan satır stok koduyla gruplanır');
console.log('distribution.test.ts: tüm kontroller geçti');
