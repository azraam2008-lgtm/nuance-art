import assert from 'node:assert/strict';
import { marketplaceDeadlineOf } from '../src/lib/fees/deadline';
import { speedOf } from '../src/lib/fees/engine';

const order = '2026-11-28T15:10:00.000Z'; // 18:10 Türkiye
// Trendyol: milisaniye, Türkiye saatiyle yazılmış (30.11 23:59 TR → 20:59 UTC)
const tyMs = Date.UTC(2026, 10, 30, 23, 59, 0);
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'trendyol', order_date: order, dl1: String(tyMs) }), '2026-11-30T20:59:00.000Z');
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'trendyol_2', order_date: order, dl1: String(tyMs) }), '2026-11-30T20:59:00.000Z', 'ikinci mağaza da Trendyol saati');
// Diğerleri: saat dilimsiz metin → Türkiye saati
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'hepsiburada', order_date: order, dl4: '2026-11-30 17:00:00' }), '2026-11-30T14:00:00.000Z');
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'n11', order_date: order }), null, 'yoksa null (tahmine dönülür)');
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'n11', order_date: order, dl2: 'saçma' }), null, 'okunamayan değer');
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'n11', order_date: order, dl2: '2026-11-01T00:00:00Z' }), null, 'sipariş tarihinden önce olamaz');

const pkg = { id: 'x', items: [], desi: 1, orderedAt: order, handlingDays: 2 };
assert.equal(speedOf({ ...pkg, marketplaceDeadline: '2026-11-30T20:59:00.000Z' }).deadline, '2026-11-30T20:59:00.000Z', 'pazaryeri tarihi kullanılır');
assert.notEqual(speedOf(pkg).deadline, '2026-11-30T20:59:00.000Z', 'yoksa tahmin');
// Trendyol örneklerindeki biçim: gerçek UTC, Türkiye günü sonu (20:59:59Z = 23:59:59 TR) → olduğu gibi kalır
const realUtc = Date.UTC(2026, 10, 30, 20, 59, 59);
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'trendyol', order_date: order, dl1: String(realUtc) }), '2026-11-30T20:59:59.000Z', '3 saat erken gösterilmez');
// Gün içi saat (ör. 14:00 TR = 11:00Z) olduğu gibi kalır
const midday = Date.UTC(2026, 10, 29, 11, 0, 0);
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'trendyol', order_date: order, dl1: String(midday) }), '2026-11-29T11:00:00.000Z');
// Süre uzatıldıysa uzatılmış tarih kullanılır
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'trendyol', order_date: order, dl0: String(Date.UTC(2026, 11, 1, 20, 59, 59)), dl1: String(realUtc) }), '2026-12-01T20:59:59.000Z', 'uzatılmış son tarih');
assert.equal(marketplaceDeadlineOf({ marketplace_name: 'trendyol', order_date: order, dl0: '0', dl1: String(realUtc) }), '2026-11-30T20:59:59.000Z', '0 = uzatma yok');
console.log('deadline.test.ts: tüm kontroller geçti');
