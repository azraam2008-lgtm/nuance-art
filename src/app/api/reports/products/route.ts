import { handle, HttpError, istanbulDate } from '@/lib/api';
import { db, must } from '@/lib/supabase/server';
import { isMarketplace } from '@/lib/marketplaces/meta';
import { productSales, type ProductSaleRow } from '@/lib/reports/distribution';

export const dynamic = 'force-dynamic';

const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Ürün bazlı satış raporu: brüt sipariş/satış adedi, iptal ve iade adet/oranı. ?from=&to=&marketplace=a,b */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const to = isDate(sp.get('to')) ? sp.get('to')! : istanbulDate();
  const from = isDate(sp.get('from')) ? sp.get('from')! : new Date(Date.parse(`${to}T00:00:00Z`) - 29 * 86_400_000).toISOString().slice(0, 10);
  if (from > to || Date.parse(to) - Date.parse(from) > 366 * 86_400_000) throw new HttpError(400, 'Tarih aralığı en fazla 1 yıl olabilir.');
  const marketplaces = (sp.get('marketplace') ?? '').split(',').filter(isMarketplace);

  const rows: ProductSaleRow[] = [];
  for (let off = 0; off < 200_000; off += 1000) {
    let q = db().from('order_items')
      .select('product_id, sku, product_title, quantity, order:orders!inner(order_date, status, marketplace_name)')
      .gte('order.order_date', `${from}T00:00:00+03:00`).lte('order.order_date', `${to}T23:59:59.999+03:00`)
      .range(off, off + 999);
    if (marketplaces.length) q = q.in('order.marketplace_name', marketplaces);
    const page = must(await q) as unknown as Array<{ product_id: string | null; sku: string; product_title: string; quantity: number; order: { status: string } }>;
    for (const r of page) rows.push({ order_status: r.order.status, product_id: r.product_id, sku: r.sku, title: r.product_title, quantity: r.quantity });
    if (page.length < 1000) break;
  }
  const list = productSales(rows).slice(0, 500);

  // Fotoğraf, barkod ve seçenek bilgisi (100'lük parçalar)
  const ids = list.map((x) => x.productId).filter(Boolean) as string[];
  const prods: Array<{ id: string; title: string; sku: string; barcode: string; image_url: string | null; images: string[] | null; variant_attrs: Record<string, string> | null; total_stock: number }> = [];
  for (let i = 0; i < ids.length; i += 100) prods.push(...(must(await db().from('products').select('id, title, sku, barcode, image_url, images, variant_attrs, total_stock').in('id', ids.slice(i, i + 100))) as typeof prods));
  return {
    range: { from, to },
    products: list.map((x) => {
      const p = prods.find((y) => y.id === x.productId);
      return { ...x, title: p?.title ?? x.title, sku: p?.sku ?? x.sku, barcode: p?.barcode ?? null, imageUrl: p?.image_url ?? p?.images?.[0] ?? null, variant: p?.variant_attrs ?? null, stock: p?.total_stock ?? null };
    }),
  };
});
