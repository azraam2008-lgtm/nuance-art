import { handle, HttpError, istanbulDate } from '@/lib/api';
import { db, must } from '@/lib/supabase/server';
import { isMarketplace } from '@/lib/marketplaces/meta';
import { amountDist, carrierDist, cityDist, customerKey, customerSplit, dayHourMatrix, itemCountDist, monthOf, opsMetrics, orderAverages, SLOTS, WEEKDAYS, type DistOrder } from '@/lib/reports/distribution';

export const dynamic = 'force-dynamic';

const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

type Row = Omit<DistOrder, 'city' | 'district' | 'cost'> & {
  c1: string | null; c2: string | null; c3: string | null; d1: string | null; d2: string | null; d3: string | null;
  cost: DistOrder['cost'] | Array<NonNullable<DistOrder['cost']>>;
};

/** Ham veriden yalnızca il/ilçe ve paket geçmişi alınır (tüm ham veri çekilmez) */
async function load(from: string, to: string, marketplaces: string[]): Promise<DistOrder[]> {
  const out: DistOrder[] = [];
  for (let off = 0; off < 100_000; off += 1000) {
    let q = db().from('orders')
      .select(`order_date, status, shipped_at, carrier, total_amount, customer_name,
        c1:raw->shipmentAddress->>city, c2:raw->shippingAddress->>city, c3:raw->deliveryAddress->>city,
        d1:raw->shipmentAddress->>district, d2:raw->shippingAddress->>district, d3:raw->deliveryAddress->>town,
        history:raw->packageHistories, items:order_items(quantity), cost:order_costs(deadline, fast_eligible, fast_met)`)
      .gte('order_date', `${from}T00:00:00+03:00`).lte('order_date', `${to}T23:59:59.999+03:00`)
      .order('order_date').range(off, off + 999);
    if (marketplaces.length) q = q.in('marketplace_name', marketplaces);
    const page = must(await q) as unknown as Row[];
    for (const r of page) {
      const { c1, c2, c3, d1, d2, d3, cost, ...rest } = r;
      out.push({ ...rest, history: Array.isArray(rest.history) ? rest.history : null, city: c1 || c2 || c3, district: d1 || d2 || d3, cost: Array.isArray(cost) ? cost[0] ?? null : cost });
    }
    if (page.length < 1000) break;
  }
  return out;
}

/**
 * Sipariş & Müşteri Dağılımı (seçilen aralık) ve Operasyon metrikleri (son 4 ay + bu yıl).
 * ?from=&to=&marketplace=a,b
 */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const today = istanbulDate();
  const to = isDate(sp.get('to')) ? sp.get('to')! : today;
  const from = isDate(sp.get('from')) ? sp.get('from')! : shift(to, -29);
  if (from > to || Date.parse(to) - Date.parse(from) > 366 * 86_400_000) throw new HttpError(400, 'Tarih aralığı en fazla 1 yıl olabilir.');
  const marketplaces = (sp.get('marketplace') ?? '').split(',').filter(isMarketplace);

  // Operasyon: bu ay + önceki 3 ay ve yılbaşından bugüne
  const [y, m] = today.split('-').map(Number);
  const months = [0, 1, 2, 3].map((i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
  const opsFrom = [`${y}-01-01`, `${months[3]}-01`].sort()[0];

  const len = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  const prevTo = shift(from, -1);
  const [range, opsOrders, prev] = await Promise.all([load(from, to, marketplaces), load(opsFrom, today, marketplaces), load(shift(prevTo, -(len - 1)), prevTo, marketplaces)]);

  // Yeni / mevcut müşteri: aralıktan önce siparişi olan isimler (100'lük parçalarla)
  const names = [...new Set(range.map((o) => o.customer_name).filter(Boolean) as string[])];
  const before = new Set<string>();
  for (let i = 0; i < names.length && i < 3000; i += 100) {
    const rows = must(await db().from('orders').select('customer_name').in('customer_name', names.slice(i, i + 100)).lt('order_date', `${from}T00:00:00+03:00`).limit(1000)) as Array<{ customer_name: string }>;
    for (const r of rows) before.add(customerKey(r.customer_name));
  }
  const avg = orderAverages(range);
  const prevAvg = orderAverages(prev);
  const ch = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 10000) / 10000 : null);
  const yearOrders = opsOrders.filter((o) => monthOf(o.order_date).startsWith(String(y)));

  return {
    range: { from, to },
    orders: range.filter((o) => o.status !== 'cancelled' && o.status !== 'returned').length,
    dayHour: { weekdays: WEEKDAYS, slots: SLOTS, matrix: dayHourMatrix(range) },
    itemCounts: itemCountDist(range),
    averages: { ...avg, avgAmountChange: ch(avg.avgAmount, prevAvg.avgAmount), avgUnitsChange: ch(avg.avgUnits, prevAvg.avgUnits) },
    amounts: amountDist(range),
    customers: customerSplit(range, before),
    cities: cityDist(range),
    carriers: carrierDist(range),
    operations: {
      columns: [{ key: 'year', label: `${y} (bu yıl)`, ...opsMetrics(yearOrders) },
        ...months.map((mo) => ({ key: mo, label: new Date(`${mo}-01T00:00:00Z`).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' }), ...opsMetrics(opsOrders.filter((o) => monthOf(o.order_date) === mo)) }))],
    },
  };
});
