// Sipariş & müşteri dağılımı ve operasyon metrikleri (saf TypeScript, test edilebilir).
// Veriler panelin kendi siparişlerinden hesaplanır; pazaryerinin vermediği bilgi (görüntülenme, cinsiyet) yoktur.

export interface DistOrder {
  order_date: string;
  status: string;
  shipped_at: string | null;
  carrier: string | null;
  city?: string | null;
  district?: string | null;
  /** Trendyol paket geçmişi (Delivered zamanı için) */
  history?: Array<{ status?: string; createdDate?: number }> | null;
  items: Array<{ quantity: number }>;
  total_amount?: number;
  customer_name?: string | null;
  cost?: { deadline: string | null; fast_eligible: boolean | null; fast_met: boolean | null } | null;
}

const CLOSED = new Set(['cancelled', 'returned']);
const HOUR = 3_600_000;
const r2 = (n: number) => Math.round(n * 100) / 100;
const tr = (iso: string) => new Date(new Date(iso).getTime() + 3 * HOUR); // Türkiye saati (UTC alanlarıyla okunur)
const units = (o: DistOrder) => o.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);

export const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Pzr'];
export const SLOTS = ['00-03', '03-06', '06-09', '09-12', '12-15', '15-18', '18-21', '21-24'];

/** Gün ve saat dağılımı: [saat dilimi][gün] sipariş sayısı (iptal/iade hariç) */
export function dayHourMatrix(orders: DistOrder[]): number[][] {
  const m = SLOTS.map(() => WEEKDAYS.map(() => 0));
  for (const o of orders) {
    if (CLOSED.has(o.status)) continue;
    const d = tr(o.order_date);
    m[Math.floor(d.getUTCHours() / 3)][(d.getUTCDay() + 6) % 7]++;
  }
  return m;
}

/** Siparişteki ürün adedi dağılımı: 1, 2, 3, 4, 5, 6+ */
export function itemCountDist(orders: DistOrder[]): Array<{ label: string; count: number; share: number }> {
  const c = [0, 0, 0, 0, 0, 0];
  let n = 0;
  for (const o of orders) { if (CLOSED.has(o.status)) continue; n++; c[Math.min(6, Math.max(1, units(o))) - 1]++; }
  return c.map((x, i) => ({ label: i === 5 ? '6 ve üzeri ürün' : `${i + 1} ürün`, count: x, share: n ? x / n : 0 }));
}

/** İl ve ilçe dağılımı (adresi bilinen siparişler) */
export function cityDist(orders: DistOrder[], limit = 10): { total: number; unknown: number; cities: Array<{ city: string; count: number; share: number; districts: Array<{ name: string; count: number }> }> } {
  const map = new Map<string, Map<string, number>>();
  let total = 0, unknown = 0;
  for (const o of orders) {
    if (CLOSED.has(o.status)) continue;
    total++;
    const city = (o.city ?? '').trim();
    if (!city) { unknown++; continue; }
    const key = city.toLocaleUpperCase('tr').charAt(0) + city.slice(1).toLocaleLowerCase('tr');
    const d = map.get(key) ?? new Map<string, number>();
    const dn = (o.district ?? '').trim() || 'Belirtilmemiş';
    d.set(dn, (d.get(dn) ?? 0) + 1);
    map.set(key, d);
  }
  const known = total - unknown;
  const cities = [...map.entries()].map(([city, d]) => {
    const count = [...d.values()].reduce((a, b) => a + b, 0);
    return { city, count, share: known ? count / known : 0, districts: [...d.entries()].map(([name, c]) => ({ name, count: c })).sort((a, b) => b.count - a.count) };
  }).sort((a, b) => b.count - a.count).slice(0, limit);
  return { total, unknown, cities };
}

/** Kargo firması dağılımı */
export function carrierDist(orders: DistOrder[]): Array<{ carrier: string; count: number; share: number }> {
  const m = new Map<string, number>();
  let n = 0;
  for (const o of orders) { if (CLOSED.has(o.status)) continue; n++; const c = (o.carrier ?? '').trim() || 'Belirtilmemiş'; m.set(c, (m.get(c) ?? 0) + 1); }
  return [...m.entries()].map(([carrier, count]) => ({ carrier, count, share: n ? count / n : 0 })).sort((a, b) => b.count - a.count);
}

function deliveredAt(o: DistOrder): number | null {
  const h = (o.history ?? []).find((x) => x?.status === 'Delivered' && x.createdDate);
  return h?.createdDate ? Number(h.createdDate) - 3 * HOUR : null; // Trendyol saati Türkiye saatiyle yazar
}

export interface OpsMetrics {
  soldUnits: number;          // satılan ürün adedi (iptal hariç, iade dahil)
  returnedUnits: number;
  returnRate: number | null;  // iade edilen adet / satılan adet
  cancelRate: number | null;  // iptal edilen sipariş / tüm siparişler
  shipHours: number | null;   // ortalama kargoya teslim süresi (saat)
  onTimeRate: number | null;  // kargoya zamanında teslim oranı (termin içinde)
  deliveryHours: number | null; // müşteriye teslim süresi (saat; pazaryeri bildiriyorsa)
  fastShare: number | null;   // hızlı teslimatla oluşan gönderi oranı
  fastOnTime: number | null;  // hızlı teslimat gönderilerinin zamanında kargoya verilme oranı
}

export function opsMetrics(orders: DistOrder[]): OpsMetrics {
  let sold = 0, returned = 0, cancelled = 0, all = 0;
  const ship: number[] = [], deliv: number[] = [];
  let withDeadline = 0, onTime = 0, fastElig = 0, fastMet = 0, fastKnown = 0;
  for (const o of orders) {
    all++;
    if (o.status === 'cancelled') { cancelled++; continue; }
    const u = units(o);
    sold += u;
    if (o.status === 'returned') returned += u;
    const od = Date.parse(o.order_date);
    if (o.shipped_at) {
      const s = Date.parse(o.shipped_at);
      if (s >= od) ship.push((s - od) / HOUR);
      if (o.cost?.deadline) { withDeadline++; if (s <= Date.parse(o.cost.deadline)) onTime++; }
    }
    const d = deliveredAt(o);
    if (d && d >= od) deliv.push((d - od) / HOUR);
    if (o.cost && o.cost.fast_eligible != null) {
      fastKnown++;
      if (o.cost.fast_eligible) { fastElig++; if (o.cost.fast_met) fastMet++; }
    }
  }
  const avg = (a: number[]) => (a.length ? r2(a.reduce((x, y) => x + y, 0) / a.length) : null);
  return {
    soldUnits: sold, returnedUnits: returned,
    returnRate: sold ? Math.round((returned / sold) * 10000) / 10000 : null,
    cancelRate: all ? Math.round((cancelled / all) * 10000) / 10000 : null,
    shipHours: avg(ship), onTimeRate: withDeadline ? onTime / withDeadline : null,
    deliveryHours: avg(deliv),
    fastShare: fastKnown ? fastElig / fastKnown : null,
    fastOnTime: fastElig ? fastMet / fastElig : null,
  };
}

/** Ay anahtarı (Türkiye saatine göre) */
export const monthOf = (iso: string) => tr(iso).toISOString().slice(0, 7);

/** Ortalama sipariş tutarı ve siparişteki ortalama ürün adedi (iptal/iade hariç) */
export function orderAverages(orders: DistOrder[]): { avgAmount: number; avgUnits: number; orders: number } {
  let n = 0, amount = 0, u = 0;
  for (const o of orders) { if (CLOSED.has(o.status)) continue; n++; amount += Number(o.total_amount) || 0; u += units(o); }
  return { avgAmount: n ? r2(amount / n) : 0, avgUnits: n ? Math.round((u / n) * 10) / 10 : 0, orders: n };
}

export const AMOUNT_BUCKETS: Array<[number, number | null]> = [[0, 249], [250, 499], [500, 749], [750, 999], [1000, 1499], [1500, 1999], [2000, 2999], [3000, null]];

/** Tutar bazlı dağılım (sipariş tutarı aralıkları, ₺) */
export function amountDist(orders: DistOrder[]): Array<{ label: string; count: number; share: number }> {
  const c = AMOUNT_BUCKETS.map(() => 0);
  let n = 0;
  for (const o of orders) {
    if (CLOSED.has(o.status)) continue;
    n++;
    const a = Math.floor(Number(o.total_amount) || 0);
    const i = AMOUNT_BUCKETS.findIndex(([lo, hi]) => a >= lo && (hi == null || a <= hi));
    c[i < 0 ? 0 : i]++;
  }
  const f = (x: number) => x.toLocaleString('tr-TR');
  return AMOUNT_BUCKETS.map(([lo, hi], i) => ({ label: hi == null ? `${f(lo)} ₺ ve üzeri` : `${f(lo)} – ${f(hi)} ₺`, count: c[i], share: n ? c[i] / n : 0 }));
}

/** İsim karşılaştırması için sadeleştirme */
export const customerKey = (s: string | null | undefined) => (s ?? '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

/**
 * Yeni & mevcut müşteri: aralıktaki siparişin müşterisi daha önce (aralık başından önce) sipariş verdiyse "mevcut".
 * Pazaryerleri müşteri kimliği vermediği için isimle eşleştirilir (yaklaşık).
 */
export function customerSplit(orders: DistOrder[], before: Set<string>): { newCount: number; existingCount: number; unknown: number } {
  let newCount = 0, existingCount = 0, unknown = 0;
  for (const o of orders) {
    if (CLOSED.has(o.status)) continue;
    const k = customerKey(o.customer_name);
    if (!k) { unknown++; continue; }
    if (before.has(k)) existingCount++; else newCount++;
  }
  return { newCount, existingCount, unknown };
}

export interface ProductSaleRow { order_status: string; product_id: string | null; sku: string; title: string; quantity: number }

/** Ürün bazlı satış: brüt sipariş adedi, brüt satış adedi, iptal ve iade adet/oranları */
export function productSales(rows: ProductSaleRow[]): Array<{ key: string; productId: string | null; sku: string; title: string; orders: number; units: number; cancelled: number; returned: number; cancelRate: number; returnRate: number }> {
  const m = new Map<string, { key: string; productId: string | null; sku: string; title: string; orders: number; units: number; cancelled: number; returned: number }>();
  for (const r of rows) {
    const key = r.product_id ?? `sku:${r.sku || r.title}`;
    const x = m.get(key) ?? { key, productId: r.product_id, sku: r.sku, title: r.title, orders: 0, units: 0, cancelled: 0, returned: 0 };
    const q = Number(r.quantity) || 0;
    x.orders++; x.units += q;
    if (r.order_status === 'cancelled') x.cancelled += q;
    if (r.order_status === 'returned') x.returned += q;
    m.set(key, x);
  }
  return [...m.values()].map((x) => ({ ...x, cancelRate: x.units ? x.cancelled / x.units : 0, returnRate: x.units ? x.returned / x.units : 0 }))
    .sort((a, b) => b.units - a.units);
}
