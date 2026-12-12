'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Boxes, Lightbulb, Tag, TrendingUp } from 'lucide-react';
import { api } from '@/components/live';
import { useIsStaff } from '@/components/role';
import { Card, ProductImage, cx } from '@/components/ui';

type Tip = { id: string | null; title: string; note: string; tone: 'rose' | 'amber' | 'sky'; imageUrl: string | null };
type Col = { count: number; items: Tip[] };
interface Brief { price: Col; growth: Col; stock: Col; products: number }

const COLS = [
  { key: 'price', title: 'Fiyat', tone: 'bg-rose-500', head: 'from-rose-50', icon: Tag, empty: 'Zararına ya da çok düşük kârla satılan ürün yok.', href: '/insights#kar' },
  { key: 'growth', title: 'Büyüme', tone: 'bg-emerald-500', head: 'from-emerald-50', icon: TrendingUp, empty: 'Satışı düşen veya hiç satmayan ürün yok.', href: '/insights#trend' },
  { key: 'stock', title: 'Stok', tone: 'bg-amber-500', head: 'from-amber-50', icon: Boxes, empty: '3 hafta içinde bitecek ürün görünmüyor.', href: '/insights#stok' },
] as const;
const TONE = { rose: 'text-rose-600', amber: 'text-amber-700', sky: 'text-sky-700' };

/**
 * Size Özel Öneriler (Trendyol ana sayfasındaki gibi üç sütun): Fiyat · Büyüme · Stok.
 * Kendi siparişlerinizden hesaplanır (/api/insights?brief=1), yapay zekâ yok. Personel göremez.
 * Ağır bir hesap olduğu için yalnızca sayfa açılışında bir kez çekilir.
 */
export default function SuggestionsCard() {
  const staff = useIsStaff();
  const [data, setData] = useState<Brief | null>(null);
  useEffect(() => {
    if (staff) return;
    let off = false;
    api<Brief>('/api/insights?brief=1').then((d) => { if (!off) setData(d); }).catch(() => {});
    return () => { off = true; };
  }, [staff]);
  if (staff || !data || !data.products) return null;
  const total = data.price.count + data.growth.count + data.stock.count;

  return (
    <Card className="overflow-hidden shadow-sm">
      <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-100">
        <h2 className="font-semibold text-slate-900 inline-flex items-center gap-2"><Lightbulb className="w-4 h-4 text-amber-500" />Size Özel Önerilerimiz</h2>
        <Link href="/insights" className="text-sm text-indigo-600 whitespace-nowrap">Tümü{total ? ` (${total})` : ''} →</Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
        {COLS.map((c) => {
          const col = data[c.key];
          return (
            <div key={c.key} className={cx('p-4 sm:p-5 flex flex-col bg-gradient-to-b to-white to-40%', c.head)}>
              <div className="flex items-center gap-2 mb-3">
                <span className={cx('w-7 h-7 rounded-lg text-white grid place-items-center', c.tone)}><c.icon className="w-4 h-4" /></span>
                <span className="font-semibold text-slate-800">{c.title}</span>
                {col.count > 0 && <span className="ml-auto text-xs rounded-full bg-slate-100 text-slate-600 px-2 py-0.5">{col.count} öneri</span>}
              </div>
              {!col.items.length ? <p className="text-sm text-slate-500 flex-1">{c.empty}</p> : (
                <ul className="space-y-3 flex-1">
                  {col.items.map((t, i) => {
                    const body = (
                      <>
                        <ProductImage src={t.imageUrl} px={120} className="w-10 h-14 rounded-md border border-slate-200 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm text-slate-800 line-clamp-2">{t.title}</div>
                          <div className={cx('text-[11px] font-medium mt-0.5', TONE[t.tone])}>{t.note}</div>
                        </div>
                      </>
                    );
                    return <li key={`${t.id}-${i}`}>{t.id ? <Link href={`/products/${t.id}`} className="flex gap-3 hover:bg-slate-50 rounded-lg -mx-1 px-1 py-0.5">{body}</Link> : <div className="flex gap-3">{body}</div>}</li>;
                  })}
                </ul>
              )}
              <Link href={c.href} className="mt-3 self-start text-xs font-medium rounded-lg border border-orange-300 text-orange-600 px-3 py-1.5 hover:bg-orange-50">Önerileri Gör</Link>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
