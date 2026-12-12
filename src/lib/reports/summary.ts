// Rapor Özeti hesapları (saf TypeScript, test edilebilir).
// "Net" = iptal ve iade edilenler hariç. Tarihler Türkiye saatine göre gruplanır.

export interface ReportOrder {
  order_date: string;
  customer_name?: string | null;
  status: string;
  total_amount: number;
  items: Array<{ product_id: string | null; product_title: string; quantity: number }>;
  cost?: { commission: number; revenue_net: number; net_profit: number } | null;
}

export interface Totals {
  netRevenue: number;      // net ciro (KDV dahil satış tutarı)
  netUnits: number;        // net satış adedi (ürün adedi)
  netOrders: number;       // net sipariş adedi
  avgOrder: number;        // ortalama sipariş tutarı
  cancelled: number;       // iptal + iade edilen sipariş
  commissionRate: number | null; // ortalama komisyon oranı (KDV hariç ciroya göre)
  netProfit: number;       // net kâr (personelden gizlenir)
}

export const METRICS = ['netRevenue', 'netUnits', 'netOrders', 'avgOrder', 'commissionRate', 'cancelled', 'netProfit'] as const;
export type Metric = (typeof METRICS)[number];

const CLOSED = new Set(['cancelled', 'returned']);
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Türkiye saatine göre gün (YYYY-AA-GG) ve saat (0-23) */
export function istanbulParts(iso: string): { day: string; hour: number } {
  const d = new Date(new Date(iso).getTime() + 3 * 3600_000);
  return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
}

export function totals(orders: ReportOrder[]): Totals {
  let netRevenue = 0, netUnits = 0, netOrders = 0, cancelled = 0, commission = 0, revNet = 0, netProfit = 0;
  for (const o of orders) {
    if (CLOSED.has(o.status)) { cancelled++; continue; }
    netOrders++;
    netRevenue += Number(o.total_amount) || 0;
    netUnits += o.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
    if (o.cost) { commission += Number(o.cost.commission) || 0; revNet += Number(o.cost.revenue_net) || 0; netProfit += Number(o.cost.net_profit) || 0; }
  }
  return {
    netRevenue: r2(netRevenue), netUnits, netOrders, cancelled,
    avgOrder: netOrders ? r2(netRevenue / netOrders) : 0,
    commissionRate: revNet > 0 ? Math.round((commission / revNet) * 10000) / 10000 : null,
    netProfit: r2(netProfit),
  };
}

/** Önceki döneme göre değişim (oran: 0,12 = %12); önceki 0 ise null */
export function change(cur: number | null, prev: number | null): number | null {
  if (cur == null || prev == null || prev === 0) return null;
  return Math.round(((cur - prev) / Math.abs(prev)) * 10000) / 10000;
}

/** Gün gün metrikler (aralıktaki her gün, satış olmasa da) */
export function daily(orders: ReportOrder[], from: string, to: string): Array<{ day: string } & Totals> {
  const by = new Map<string, ReportOrder[]>();
  for (const o of orders) { const d = istanbulParts(o.order_date).day; if (!by.has(d)) by.set(d, []); by.get(d)!.push(o); }
  const out: Array<{ day: string } & Totals> = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    out.push({ day, ...totals(by.get(day) ?? []) });
  }
  return out;
}

/** Saat saat net ciro (bugün ve dün karşılaştırması için), saatler birikimli */
export function hourlyCumulative(orders: ReportOrder[], day: string): number[] {
  const h = Array(24).fill(0) as number[];
  for (const o of orders) {
    if (CLOSED.has(o.status)) continue;
    const p = istanbulParts(o.order_date);
    if (p.day === day) h[p.hour] += Number(o.total_amount) || 0;
  }
  for (let i = 1; i < 24; i++) h[i] += h[i - 1];
  return h.map(r2);
}

/** En çok satan ürünler (adet) */
export function topProducts(orders: ReportOrder[], limit = 5, by: 'units' | 'revenue' = 'units'): Array<{ productId: string | null; title: string; units: number; revenue: number }> {
  const m = new Map<string, { productId: string | null; title: string; units: number; revenue: number }>();
  for (const o of orders) {
    if (CLOSED.has(o.status)) continue;
    const totalQty = o.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || 1;
    for (const i of o.items) {
      const key = i.product_id ?? `t:${i.product_title}`;
      const x = m.get(key) ?? { productId: i.product_id, title: i.product_title, units: 0, revenue: 0 };
      x.units += Number(i.quantity) || 0;
      x.revenue += ((Number(o.total_amount) || 0) * (Number(i.quantity) || 0)) / totalQty; // sipariş tutarı adede göre paylaştırılır
      m.set(key, x);
    }
  }
  return [...m.values()].sort((a, b) => (by === 'revenue' ? b.revenue - a.revenue || b.units - a.units : b.units - a.units || b.revenue - a.revenue)).slice(0, limit).map((x) => ({ ...x, revenue: r2(x.revenue) }));
}

export type LiveMetric = 'netRevenue' | 'netOrders' | 'netUnits' | 'customers';

/** Saat saat birikimli değer (bugün/dün grafiği): ciro, sipariş, satış adedi veya tekil müşteri */
export function hourlyCumulativeMetric(orders: ReportOrder[], day: string, metric: LiveMetric): number[] {
  const h = Array(24).fill(0) as number[];
  const seen = new Set<string>();
  const list = orders.filter((o) => !CLOSED.has(o.status) && istanbulParts(o.order_date).day === day)
    .sort((a, b) => a.order_date.localeCompare(b.order_date));
  for (const o of list) {
    const hour = istanbulParts(o.order_date).hour;
    if (metric === 'netRevenue') h[hour] += Number(o.total_amount) || 0;
    else if (metric === 'netOrders') h[hour] += 1;
    else if (metric === 'netUnits') h[hour] += o.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
    else {
      const k = (o.customer_name ?? '').toLocaleLowerCase('tr').trim();
      if (k && !seen.has(k)) { seen.add(k); h[hour] += 1; }
    }
  }
  for (let i = 1; i < 24; i++) h[i] += h[i - 1];
  return h.map(r2);
}

/** Tekil müşteri sayısı (isimle; iptal/iade hariç) */
export function uniqueCustomers(orders: ReportOrder[]): number {
  return new Set(orders.filter((o) => !CLOSED.has(o.status)).map((o) => (o.customer_name ?? '').toLocaleLowerCase('tr').trim()).filter(Boolean)).size;
}
