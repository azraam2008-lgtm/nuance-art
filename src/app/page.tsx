'use client';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { ShoppingBag, Users, Package, Trophy, AlarmClock, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Eye, EyeOff, MessageCircleQuestion, Boxes, ClipboardList, FileText, Inbox, PackagePlus, RotateCcw, Timer, Truck } from 'lucide-react';
import { MARKETPLACE_META, type OrderStatus } from '@/lib/marketplaces/meta';
import { useUnnamedTwins } from '@/components/useMarketplaces';
import { useLiveData } from '@/components/live';
import SuggestionsCard from '@/components/SuggestionsCard';
import { Card, ErrorBox, MarketplaceBadge, PageLoader, ProductImage, StatusBadge, cx, fmtDate, tl, tl2 } from '@/components/ui';

type Period = { revenue: number; orders: number; change: number | null };
interface Dashboard {
  sales?: { today: Period; week: Period; month: Period } | null;
  actions: { statusCounts: Record<string, number>; late: number; dueToday: number; returns30: number; invoiceMissing: number | null; criticalCount: number };
  health: { products: number; outOfStock: number; pending: number; errors: number; unsynced: number; jobsFailed?: number };
  critical: Array<{ id: string; sku: string; title: string; image_url: string | null; total_stock: number; low_stock_threshold: number }>;
  recent: Array<{
    id: string; external_order_id: string; marketplace_name: string; customer_name: string; total_amount: number; status: OrderStatus; order_date: string;
    cost: { deadline: string | null } | Array<{ deadline: string | null }> | null;
    items: Array<{ product_title: string; quantity: number; product: { image_url: string | null } | null }>;
  }>;
  top: Array<{ id: string; sku: string; title: string; image_url: string | null; total_stock: number; units: number; revenue: number }>;
}

const OPEN = ['new', 'approved', 'preparing', 'invoiced'];

/** Ana sayfa: Trendyol satıcı paneli gibi önce "yapılacaklar" — siparişler ve kritik stok. Ciro ve kâr Raporlar › Kârlılık'ta. */
export default function DashboardPage() {
  const { data, error, loading, reload } = useLiveData<Dashboard>('/api/dashboard');
  const unnamed = useUnnamedTwins();
  const qs = useLiveData<{ waiting: number; errors: number }>('/api/questions?count=1');
  if (loading) return <PageLoader />;
  if (error || !data) return <ErrorBox error={error ?? 'Bilinmeyen hata'} onRetry={reload} />;
  const a = data.actions;
  const c = a.statusCounts;
  const h = data.health;
  const processing = (c.approved ?? 0) + (c.preparing ?? 0) + (c.invoiced ?? 0);

  const alerts = [
    (h.jobsFailed ?? 0) > 0 && { href: '/tools?tab=operations', text: `${h.jobsFailed} işlem pazaryerine gönderilemedi — İşlem Merkezi'nde nedenini görün.` },
    h.unsynced + h.errors > 0 && { href: '/stock', text: `${h.unsynced + h.errors} ilanda stok/yayın sorunu var — Stok sayfasından "Tümünü eşitle".` },
    h.pending > 0 && { href: '/products', text: `${h.pending} ilan pazaryeri onayı bekliyor.` },
    ...unnamed.map((m) => ({ href: '/settings', text: `${MARKETPLACE_META[m].label}'da iki mağazanız var — ikisine de adını verin (API Bağlantıları).` })),
  ].filter(Boolean) as Array<{ href: string; text: string }>;

  return (
    <div className="space-y-5 sm:space-y-6 fade-in">
      {h.products === 0 && (
        <Card className="p-5 sm:p-6 flex flex-wrap items-center gap-4 bg-gradient-to-r from-indigo-700 to-indigo-500 text-white border-0">
          <PackagePlus className="w-8 h-8 text-amber-300" />
          <div className="flex-1 min-w-[220px]"><div className="font-semibold">Ürünlerinizi panele alın</div><div className="text-sm text-white/80">Pazaryerlerinde zaten ürünleriniz varsa tek tuşla hepsini çekin; aynı ürünler birleştirilir.</div></div>
          <Link href="/products?catalog=1" className="rounded-lg bg-amber-400 text-slate-900 font-medium px-4 py-2 text-sm">Pazaryerlerinden çek</Link>
          <Link href="/products/new" className="rounded-lg border border-white/50 text-white font-medium px-4 py-2 text-sm">Yeni Ürün Ekle</Link>
        </Card>
      )}

      <Greeting />
      {data.sales && <SalesPerformance s={data.sales} />}

      {/* Aksiyonlar: konuya göre gruplu (Siparişler · Kargo · Müşteri) */}
      <section>
        <SectionTitle title="Aksiyonlar" hint="Bugün ilgilenmeniz gerekenler, konuya göre" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          <ActionGroup title="Siparişler" icon={<ShoppingBag className="w-4 h-4" />} tone="indigo">
            <Action href="/orders?tab=new" icon={<Inbox className="w-5 h-5" />} label="Yeni Siparişler" value={c.new ?? 0} tone="indigo" />
            <Action href="/orders?tab=processing" icon={<ClipboardList className="w-5 h-5" />} label="İşleme Alınanlar" value={processing} tone="sky" />
          </ActionGroup>
          <ActionGroup title="Kargo" icon={<Truck className="w-4 h-4" />} tone="amber">
            <Action href="/orders?deadline=today" icon={<Timer className="w-5 h-5" />} label="Bugün Kargolanmalı" value={a.dueToday} tone="amber" />
            <Action href="/orders?deadline=late" icon={<AlarmClock className="w-5 h-5" />} label="Kargo Süresi Geçen" value={a.late} tone="rose" />
            {a.invoiceMissing !== null
              ? <Action href="/orders?invoice=missing" icon={<FileText className="w-5 h-5" />} label="Kesilmesi Gereken Fatura" value={a.invoiceMissing} tone="violet" />
              : <Action href="/orders?tab=shipped" icon={<Truck className="w-5 h-5" />} label="Kargodaki Siparişler" value={c.shipped ?? 0} tone="violet" />}
          </ActionGroup>
          <ActionGroup title="Müşteri" icon={<Users className="w-4 h-4" />} tone="fuchsia">
            <Action href="/questions" icon={<MessageCircleQuestion className="w-5 h-5" />} label="Ürün Soruları" value={qs.data?.waiting ?? 0} tone="sky" />
            <Action href="/orders?tab=closed" icon={<RotateCcw className="w-5 h-5" />} label="İadeler (30 gün)" value={a.returns30} tone="fuchsia" />
          </ActionGroup>
        </div>
      </section>

      {(alerts.length > 0 || h.outOfStock > 0 || a.criticalCount > 0) && (
        <div className="flex flex-wrap gap-2">
          {a.criticalCount > 0 && <Link href="/stock" className="inline-flex items-center gap-1.5 text-xs sm:text-sm rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-3 py-1.5"><Boxes className="w-3.5 h-3.5" />{a.criticalCount} ürün kritik stokta</Link>}
          {h.outOfStock > 0 && <Link href="/stock" className="inline-flex items-center gap-1.5 text-xs sm:text-sm rounded-full bg-rose-50 border border-rose-200 text-rose-800 px-3 py-1.5"><AlertTriangle className="w-3.5 h-3.5" />{h.outOfStock} ürün tükendi</Link>}
          {alerts.map((x) => <Link key={x.text} href={x.href} className="inline-flex items-center gap-1.5 text-xs sm:text-sm rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-3 py-1.5"><AlertTriangle className="w-3.5 h-3.5" />{x.text}</Link>)}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* Son siparişler */}
        <Card className="lg:col-span-2 overflow-hidden shadow-sm">
          <CardHead title="Son Siparişler" href="/orders" link="Tüm siparişler" icon={<Package className="w-4 h-4" />} tone="indigo" />
          {!data.recent.length && <p className="px-5 py-10 text-sm text-slate-500 text-center">Henüz sipariş yok.</p>}
          <ul className="divide-y divide-slate-100">
            {data.recent.map((o) => {
              const deadline = (Array.isArray(o.cost) ? o.cost[0] : o.cost)?.deadline;
              const left = OPEN.includes(o.status) && deadline ? leftText(deadline) : null;
              return (
                <li key={o.id}>
                  <Link href={`/orders?orderNo=${encodeURIComponent(o.external_order_id.split('/')[0])}`} className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-slate-50">
                    <span className="flex gap-1.5 shrink-0">
                      {o.items.slice(0, 3).map((it, k) => <Thumb key={k} src={it.product?.image_url} more={k === 2 ? o.items.length - 3 : 0} />)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <MarketplaceBadge name={o.marketplace_name} size="xs" />
                        <span className="text-[11px] text-slate-400 font-mono truncate">#{o.external_order_id.split('/')[0]}</span>
                      </div>
                      {o.items.length ? o.items.slice(0, 3).map((it, k) => (
                        <div key={k} className={cx('text-sm font-medium text-slate-800 mt-0.5', o.items.length > 1 ? 'truncate' : 'line-clamp-2')}>{it.quantity > 1 ? `${it.quantity}× ` : ''}{it.product_title}</div>
                      )) : <div className="text-sm text-slate-400 mt-0.5">—</div>}
                      <div className="text-[11px] text-slate-400 truncate">{o.customer_name} · {fmtDate(o.order_date)}</div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <div className="text-sm font-semibold tabular-nums">{tl2(o.total_amount)}</div>
                      {left ? <span className={cx('inline-block text-[10px] font-medium rounded-full px-1.5 py-0.5', left.cls)}>{left.text}</span> : <StatusBadge status={o.status} />}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* En çok satanlar (son 30 gün) */}
        <Card className="overflow-hidden shadow-sm">
          <CardHead title="En Çok Satanlar" href="/reports" link="Raporlar" icon={<Trophy className="w-4 h-4" />} tone="amber" />
          <div className="px-4 sm:px-5 pt-2 text-[11px] text-slate-400">Son 30 gün · iptal ve iadeler hariç</div>
          {!data.top.length && <p className="px-5 py-10 text-sm text-slate-500 text-center">Son 30 günde satış yok.</p>}
          <ul className="divide-y divide-slate-100">
            {data.top.map((p, i) => (
              <li key={p.id}>
                <Link href={`/products/${p.id}`} className="flex items-center gap-3 px-4 sm:px-5 py-2.5 hover:bg-slate-50">
                  <span className={cx('w-6 h-6 rounded-full text-xs font-bold grid place-items-center shrink-0', i === 0 ? 'bg-amber-400 text-white' : i === 1 ? 'bg-slate-300 text-white' : i === 2 ? 'bg-orange-300 text-white' : 'text-slate-400')}>{i + 1}</span>
                  <Thumb src={p.image_url} small />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm line-clamp-2">{p.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      <span className="text-indigo-700 font-semibold">{p.units} satış</span>
                      <span className={cx('ml-2 inline-flex items-center gap-0.5', p.total_stock <= 0 ? 'text-rose-600 font-semibold' : '')}><Boxes className="w-3 h-3" />stok {p.total_stock}</span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <SuggestionsCard />
    </div>
  );
}

function leftText(deadline: string): { text: string; cls: string } {
  const ms = new Date(deadline).getTime() - Date.now();
  const hours = Math.floor(Math.abs(ms) / 3_600_000);
  const mins = Math.floor((Math.abs(ms) % 3_600_000) / 60_000);
  const span = hours >= 24 ? `${Math.floor(hours / 24)} gün ${hours % 24} sa ${mins} dk` : hours > 0 ? `${hours} sa ${mins} dk` : `${Math.max(1, mins)} dk`;
  if (ms < 0) return { text: `${span} gecikti`, cls: 'bg-rose-100 text-rose-700' };
  return { text: `${span} kaldı`, cls: ms < 24 * 3_600_000 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700' };
}

const TONES = {
  indigo: { icon: 'bg-indigo-600 text-white', tile: 'bg-indigo-50/70 border-indigo-100 hover:border-indigo-300', num: 'text-indigo-700', head: 'from-indigo-50 text-indigo-800', dot: 'bg-indigo-500' },
  sky: { icon: 'bg-sky-500 text-white', tile: 'bg-sky-50/70 border-sky-100 hover:border-sky-300', num: 'text-sky-700', head: 'from-sky-50 text-sky-800', dot: 'bg-sky-500' },
  amber: { icon: 'bg-amber-500 text-white', tile: 'bg-amber-50/70 border-amber-100 hover:border-amber-300', num: 'text-amber-700', head: 'from-amber-50 text-amber-800', dot: 'bg-amber-500' },
  rose: { icon: 'bg-rose-500 text-white', tile: 'bg-rose-50/70 border-rose-100 hover:border-rose-300', num: 'text-rose-700', head: 'from-rose-50 text-rose-800', dot: 'bg-rose-500' },
  violet: { icon: 'bg-violet-500 text-white', tile: 'bg-violet-50/70 border-violet-100 hover:border-violet-300', num: 'text-violet-700', head: 'from-violet-50 text-violet-800', dot: 'bg-violet-500' },
  fuchsia: { icon: 'bg-fuchsia-500 text-white', tile: 'bg-fuchsia-50/70 border-fuchsia-100 hover:border-fuchsia-300', num: 'text-fuchsia-700', head: 'from-fuchsia-50 text-fuchsia-800', dot: 'bg-fuchsia-500' },
  emerald: { icon: 'bg-emerald-500 text-white', tile: 'bg-emerald-50/70 border-emerald-100 hover:border-emerald-300', num: 'text-emerald-700', head: 'from-emerald-50 text-emerald-800', dot: 'bg-emerald-500' },
};

/** Aksiyon grubu: renkli başlık şeridi olan kart (aynı konudaki kutular bir arada) */
function ActionGroup({ title, icon, tone, children }: { title: string; icon: ReactNode; tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      <div className={cx('flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r to-white text-sm font-semibold', TONES[tone].head)}>
        <span className={cx('w-1.5 h-4 rounded-full', TONES[tone].dot)} />{icon}{title}
      </div>
      <div className="flex-1 grid grid-cols-2 auto-rows-fr gap-2 p-2.5 [&>*:last-child:nth-child(odd)]:col-span-2">{children}</div>
    </div>
  );
}

function Action({ href, icon, label, value, tone }: { href: string; icon: ReactNode; label: string; value: number; tone: keyof typeof TONES }) {
  const urgent = value > 0 && tone === 'rose';
  const t = TONES[tone];
  return (
    <Link href={href} className={cx('group rounded-xl border p-3 flex items-center gap-3 transition-all hover:shadow-md',
      urgent ? 'bg-gradient-to-br from-rose-500 to-rose-600 border-rose-600 text-white shadow-rose-200 shadow-md' : value ? t.tile : 'bg-slate-50/60 border-slate-100 hover:border-slate-200')}>
      <span className={cx('w-9 h-9 rounded-xl grid place-items-center shrink-0', urgent ? 'bg-white/20 text-white' : value ? t.icon : 'bg-slate-200/70 text-slate-400')}>{icon}</span>
      <span className="min-w-0">
        <span className={cx('block text-2xl font-bold tabular-nums leading-none', urgent ? 'text-white' : value ? t.num : 'text-slate-300')}>{value.toLocaleString('tr-TR')}</span>
        <span className={cx('block text-xs leading-tight mt-1', urgent ? 'text-rose-50' : 'text-slate-600')}>{label}</span>
      </span>
    </Link>
  );
}

function SectionTitle({ title, hint, href, link }: { title: string; hint?: string; href?: string; link?: string }) {
  return (
    <div className="flex items-end justify-between gap-2 mb-2.5">
      <div><h2 className="font-semibold text-slate-900">{title}</h2>{hint && <p className="text-xs text-slate-500">{hint}</p>}</div>
      {href && <Link href={href} className="text-sm text-indigo-600 whitespace-nowrap">{link} →</Link>}
    </div>
  );
}

function CardHead({ title, href, link, icon, tone = 'indigo' }: { title: string; href: string; link: string; icon?: ReactNode; tone?: keyof typeof TONES }) {
  return (
    <div className={cx('px-4 sm:px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r to-white', TONES[tone].head)}>
      <h3 className="font-semibold inline-flex items-center gap-2">{icon && <span className={cx('w-7 h-7 rounded-lg grid place-items-center', TONES[tone].icon)}>{icon}</span>}<span className="text-slate-900">{title}</span></h3>
      <Link href={href} className="text-sm text-indigo-600">{link} →</Link>
    </div>
  );
}

function Thumb({ src, more = 0, small }: { src?: string | null; more?: number; small?: boolean }) {
  return (
    <span className="relative shrink-0">
      <ProductImage src={src} px={small ? 160 : 240} className={cx('rounded-lg border border-slate-200', small ? 'w-14 h-[72px]' : 'w-14 h-[72px] sm:w-[72px] sm:h-24')} />
      {more > 0 && <span className="absolute bottom-0 right-0 bg-slate-900/70 text-white text-[10px] font-semibold px-1 rounded-tl rounded-br-lg">+{more}</span>}
    </span>
  );
}

/** Satış Performansım: bugün / 7 gün / 30 gün satış tutarı (iptal-iade hariç) ve önceki döneme göre değişim. Göz düğmesiyle gizlenebilir. */
function SalesPerformance({ s }: { s: { today: Period; week: Period; month: Period } }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem('kervan.hideSales') === '1'); } catch { /* yok */ } }, []);
  const toggle = () => { const n = !hidden; setHidden(n); try { localStorage.setItem('kervan.hideSales', n ? '1' : '0'); } catch { /* yok */ } };
  const items: Array<[string, string, Period]> = [['Bugünkü Satış', 'düne göre', s.today], ['Son 7 Gün', 'önceki 7 güne göre', s.week], ['Son 30 Gün', 'önceki 30 güne göre', s.month]];
  return (
    <div className="relative overflow-hidden rounded-2xl p-4 sm:p-6 text-white shadow-lg bg-gradient-to-br from-indigo-600 via-indigo-700 to-indigo-900">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/10" />
      <div aria-hidden className="pointer-events-none absolute right-40 -bottom-24 w-56 h-56 rounded-full bg-white/5" />
      <div className="relative flex items-center gap-2 mb-4">
        <h2 className="font-semibold">Satış Performansım</h2>
        <button onClick={toggle} className="p-1 rounded hover:bg-white/15 text-white/80" title={hidden ? 'Tutarları göster' : 'Tutarları gizle'} aria-label={hidden ? 'Tutarları göster' : 'Tutarları gizle'}>
          {hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
        <Link href="/profit" className="ml-auto text-sm text-white/90 hover:text-white whitespace-nowrap">Kârlılık →</Link>
      </div>
      <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
        {items.map(([label, vs, p]) => (
          <div key={label} className="flex sm:block items-baseline justify-between gap-2 rounded-xl bg-white/10 backdrop-blur-sm ring-1 ring-white/15 px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-white/75">
              {label}
              {p.change !== null && !hidden && (
                <span className={cx('inline-flex items-center text-[11px] font-semibold rounded-full px-1.5 py-0.5', p.change >= 0 ? 'bg-emerald-400/25 text-emerald-50' : 'bg-rose-400/30 text-rose-50')} title={vs}>
                  {p.change >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}%{Math.abs(p.change * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}
                </span>
              )}
            </div>
            <div className="text-right sm:text-left">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">{hidden ? '••••• ₺' : tl(p.revenue)}</div>
              <div className="text-[11px] text-white/60">{hidden ? '' : `${p.orders.toLocaleString('tr-TR')} sipariş`}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Üstte kısa selamlama ve tarih */
function Greeting() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  if (!now) return null;
  const h = Number(now.toLocaleString('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }));
  const hi = h < 6 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
  return (
    <div className="flex flex-wrap items-end justify-between gap-2 -mb-1">
      <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{hi}</h1>
      <span className="text-sm text-slate-500">{now.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', weekday: 'long', day: 'numeric', month: 'long' })}</span>
    </div>
  );
}
