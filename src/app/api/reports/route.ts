import { handle, HttpError, istanbulDate } from '@/lib/api';
import { db, must } from '@/lib/supabase/server';
import { isMarketplace } from '@/lib/marketplaces/meta';
import { change, daily, hourlyCumulative, hourlyCumulativeMetric, istanbulParts, METRICS, uniqueCustomers, topProducts, totals, type ReportOrder } from '@/lib/reports/summary';

export const dynamic = 'force-dynamic';

const DAY = 86_400_000;
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

async function loadOrders(from: string, to: string, marketplaces: string[]): Promise<ReportOrder[]> {
  const out: ReportOrder[] = [];
  for (let off = 0; off < 100_000; off += 1000) {
    let q = db().from('orders')
      .select('order_date, status, total_amount, customer_name, items:order_items(product_id, product_title, quantity), cost:order_costs(commission, revenue_net, net_profit)')
      .gte('order_date', `${from}T00:00:00+03:00`).lte('order_date', `${to}T23:59:59.999+03:00`)
      .order('order_date').range(off, off + 999);
    if (marketplaces.length) q = q.in('marketplace_name', marketplaces);
    const page = must(await q) as unknown as Array<ReportOrder & { cost: ReportOrder['cost'] | ReportOrder['cost'][] }>;
    for (const r of page) out.push({ ...r, cost: Array.isArray(r.cost) ? r.cost[0] ?? null : r.cost });
    if (page.length < 1000) break;
  }
  return out;
}

/** Trendyol "Ticari Seviye" satırı gibi: son 6 ayın (bugün dahil 183 gün) net cirosu ve net siparişi (iptal/iade hariç) */
async function loadSixMonths(today: string, marketplaces: string[]) {
  const from = shift(today, -182);
  let revenue = 0, orders = 0;
  for (let off = 0; off < 50_000; off += 1000) {
    let q = db().from('v_daily_revenue').select('day, revenue, order_count').gte('day', from).lte('day', today).order('day').range(off, off + 999);
    if (marketplaces.length) q = q.in('marketplace_name', marketplaces);
    const page = must(await q) as Array<{ revenue: number; order_count: number }>;
    for (const r of page) { revenue += Number(r.revenue) || 0; orders += Number(r.order_count) || 0; }
    if (page.length < 1000) break;
  }
  return { from, to: today, revenue: Math.round(revenue * 100) / 100, orders, updatedAt: new Date().toISOString() };
}

async function withImages<T extends { productId: string | null }>(list: T[]) {
  const ids = list.map((x) => x.productId).filter(Boolean) as string[];
  const rows = ids.length ? must(await db().from('products').select('id, image_url, images, total_stock').in('id', ids)) as Array<{ id: string; image_url: string | null; images: string[] | null; total_stock: number }> : [];
  return list.map((x) => { const p = rows.find((r) => r.id === x.productId); return { ...x, imageUrl: p?.image_url ?? p?.images?.[0] ?? null, stock: p?.total_stock ?? null }; });
}

/**
 * Rapor Özeti: Genel Performans (bugün/dün saat saat), bugünün en çok satanları,
 * seçilen aralıkta Temel Metrikler (önceki eş döneme göre değişim) ve gün gün seri.
 * ?from=&to= (en çok 366 gün), ?marketplace=a,b
 */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const today = istanbulDate();
  const to = isDate(sp.get('to')) ? sp.get('to')! : today;
  const from = isDate(sp.get('from')) ? sp.get('from')! : shift(to, -6);
  const len = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  if (len < 1 || len > 366) throw new HttpError(400, 'Tarih aralığı 1 ile 366 gün arasında olmalı.');
  const marketplaces = (sp.get('marketplace') ?? '').split(',').filter(isMarketplace);

  const prevTo = shift(from, -1);
  const prevFrom = shift(prevTo, -(len - 1));
  const yesterday = shift(today, -1);

  const [range, prev, recent, sixMonths] = await Promise.all([
    loadOrders(from, to, marketplaces),
    loadOrders(prevFrom, prevTo, marketplaces),
    loadOrders(yesterday, today, marketplaces),
    loadSixMonths(today, marketplaces),
  ]);

  const cur = totals(range);
  const old = totals(prev);
  const changes = Object.fromEntries(METRICS.map((m) => [m, change(cur[m] as number | null, old[m] as number | null)]));

  const todayOrders = recent.filter((o) => istanbulParts(o.order_date).day === today);
  const yOrders = recent.filter((o) => istanbulParts(o.order_date).day === yesterday);
  const tT = totals(todayOrders);
  const yT = totals(yOrders);

  return {
    range: { from, to, prevFrom, prevTo, days: len },
    sixMonths,
    live: {
      today: tT, yesterday: yT,
      changes: { netRevenue: change(tT.netRevenue, yT.netRevenue), netOrders: change(tT.netOrders, yT.netOrders), netUnits: change(tT.netUnits, yT.netUnits), customers: change(uniqueCustomers(todayOrders), uniqueCustomers(yOrders)) },
      customers: { today: uniqueCustomers(todayOrders), yesterday: uniqueCustomers(yOrders) },
      // Seçilen kutuya göre grafik: her metrik için bugün/dün saat saat birikimli seri
      hourly: Object.fromEntries((['netRevenue', 'netOrders', 'netUnits', 'customers'] as const).map((m) => [m, { today: hourlyCumulativeMetric(todayOrders, today, m), yesterday: hourlyCumulativeMetric(yOrders, yesterday, m) }])),
      hourlyToday: hourlyCumulative(todayOrders, today),
      hourlyYesterday: hourlyCumulative(yOrders, yesterday),
      topToday: await withImages(topProducts(todayOrders, 5)),
      topTodayRevenue: await withImages(topProducts(todayOrders, 5, 'revenue')),
    },
    metrics: cur,
    previous: old,
    changes,
    series: daily(range, from, to),
    topRange: await withImages(topProducts(range, 10)),
  };
});
