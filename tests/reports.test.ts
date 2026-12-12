// Rapor Özeti hesapları
import assert from 'node:assert/strict';
import { change, daily, hourlyCumulative, istanbulParts, topProducts, totals, type ReportOrder } from '../src/lib/reports/summary';

const o = (date: string, status: string, amount: number, items: Array<[string, number]>, cost?: [number, number, number]): ReportOrder => ({
  order_date: date, status, total_amount: amount,
  items: items.map(([id, q]) => ({ product_id: id, product_title: `Ürün ${id}`, quantity: q })),
  cost: cost ? { commission: cost[0], revenue_net: cost[1], net_profit: cost[2] } : null,
});

// 28 Kasım 23:30 UTC = 29 Kasım 02:30 Türkiye
assert.deepEqual(istanbulParts('2026-11-28T23:30:00Z'), { day: '2026-11-29', hour: 2 });

const list = [
  o('2026-11-28T09:00:00Z', 'new', 300, [['a', 2]], [50, 250, 40]),
  o('2026-11-28T10:00:00Z', 'shipped', 100, [['b', 1]], [10, 83.33, 5]),
  o('2026-11-28T11:00:00Z', 'cancelled', 999, [['a', 5]]),
  o('2026-11-29T05:00:00Z', 'returned', 50, [['b', 1]]),
];
const t = totals(list);
assert.equal(t.netRevenue, 400, 'iptal/iade ciroya girmez');
assert.equal(t.netUnits, 3);
assert.equal(t.netOrders, 2);
assert.equal(t.cancelled, 2, 'iptal + iade sayılır');
assert.equal(t.avgOrder, 200);
assert.equal(t.commissionRate, 0.18, '60 / 333,33');
assert.equal(t.netProfit, 45);

assert.equal(change(120, 100), 0.2);
assert.equal(change(5, 0), null, 'önceki 0 ise değişim yok');

const d = daily(list, '2026-11-27', '2026-11-29');
assert.deepEqual(d.map((x) => x.day), ['2026-11-27', '2026-11-28', '2026-11-29'], 'satışsız günler de listede');
assert.equal(d[1].netRevenue, 400);
assert.equal(d[0].netOrders, 0);

const h = hourlyCumulative(list, '2026-11-28');
assert.equal(h[11], 0, '12:00 öncesi (TR) satış yok');
assert.equal(h[12], 300, '09:00 UTC = 12:00 TR');
assert.equal(h[13], 400, 'birikimli');
assert.equal(h[23], 400);

const top = topProducts(list);
assert.equal(top[0].productId, 'a');
assert.equal(top[0].units, 2, 'iptal edilen 5 adet sayılmaz');
assert.equal(top.length, 2);

import { hourlyCumulativeMetric, uniqueCustomers } from '../src/lib/reports/summary';
const named = [
  { ...o('2026-11-28T09:00:00Z', 'new', 300, [['a', 2]]), customer_name: 'Ayşe' },
  { ...o('2026-11-28T10:00:00Z', 'shipped', 100, [['b', 1]]), customer_name: 'ayşe ' },
  { ...o('2026-11-28T11:00:00Z', 'new', 50, [['b', 3]]), customer_name: 'Mehmet' },
];
assert.deepEqual([12, 13, 14].map((i) => hourlyCumulativeMetric(named, '2026-11-28', 'netOrders')[i]), [1, 2, 3]);
assert.equal(hourlyCumulativeMetric(named, '2026-11-28', 'netUnits')[23], 6);
assert.deepEqual([12, 13, 14].map((i) => hourlyCumulativeMetric(named, '2026-11-28', 'customers')[i]), [1, 1, 2], 'aynı müşteri bir kez sayılır');
assert.equal(uniqueCustomers(named), 2);
console.log('reports.test.ts: tüm kontroller geçti');

// Ürün Performansım: ciro bazlı / adet bazlı sıralama
const byUnits = topProducts(named, 5);
const byRevenue = topProducts(named, 5, 'revenue');
assert.equal(byUnits[0].productId, 'b', 'adet: b (4 adet)');
assert.equal(byRevenue[0].productId, 'a', 'ciro: a (300 ₺)');
console.log('ciro/adet sıralaması geçti');
