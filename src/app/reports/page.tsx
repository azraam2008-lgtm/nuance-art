'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Download, Minus, Package, ShoppingBag, ShoppingCart, Users, Wallet } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useLiveData } from '@/components/live';
import TrendyolShortcuts from '@/components/TrendyolShortcuts';
import { DistributionTab, OperationsTab, ProductsTab } from '@/components/ReportDetails';
import { useIsStaff } from '@/components/role';
import { useConnectedMarketplaces, useMarketplaceShortName } from '@/components/useMarketplaces';
import { Card, ErrorBox, PageLoader, ProductImage, cx, tl, tl2 } from '@/components/ui';
import { BASE_MARKETPLACES, MARKETPLACE_META, baseOf, isSecondAccount, mixHex, type MarketplaceName } from '@/lib/marketplaces/meta';

type Totals = { netRevenue: number; netUnits: number; netOrders: number; avgOrder: number; cancelled: number; commissionRate?: number | null; netProfit?: number };
type Top = { productId: string | null; title: string; units: number; revenue: number; imageUrl: string | null; stock: number | null };
interface Report {
  range: { from: string; to: string; prevFrom: string; prevTo: string; days: number };
  sixMonths?: { from: string; to: string; revenue: number; orders: number; updatedAt: string };
  live: { today: Totals; yesterday: Totals; changes: Record<string, number | null>; hourlyToday: number[]; hourlyYesterday: number[]; topToday: Top[]; topTodayRevenue?: Top[];
    customers?: { today: number; yesterday: number }; hourly?: Record<string, { today: number[]; yesterday: number[] }> };
  metrics: Totals; previous: Totals; changes: Record<string, number | null>;
  series: Array<{ day: string } & Totals>;
  topRange: Top[];
}

type MetricKey = 'netRevenue' | 'netUnits' | 'netOrders' | 'avgOrder' | 'commissionRate' | 'cancelled' | 'netProfit';
const METRIC_DEFS: Array<{ key: MetricKey; label: string; hint: string; fmt: (v: number) => string; lowerIsBetter?: boolean; owner?: boolean; color: string }> = [
  { key: 'netRevenue', label: 'Net Ciro', hint: 'İptal ve iadeler hariç satış tutarı (KDV dahil)', fmt: (v) => tl(v), color: '#E07A3F' },
  { key: 'netUnits', label: 'Net Satış Adedi', hint: 'Satılan ürün adedi (iptal/iade hariç)', fmt: (v) => v.toLocaleString('tr-TR'), color: '#3FA36B' },
  { key: 'netOrders', label: 'Net Sipariş Adedi', hint: 'Sipariş sayısı (iptal/iade hariç)', fmt: (v) => v.toLocaleString('tr-TR'), color: '#5B7FC7' },
  { key: 'avgOrder', label: 'Ortalama Sipariş Tutarı', hint: 'Net ciro ÷ net sipariş', fmt: (v) => tl2(v), color: '#9A6FC4' },
  { key: 'commissionRate', label: 'Ortalama Komisyon Oranı', hint: 'Ödenen komisyon ÷ KDV hariç ciro', fmt: (v) => `%${(v * 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`, lowerIsBetter: true, owner: true, color: '#C9A13B' },
  { key: 'cancelled', label: 'İptal + İade', hint: 'İptal edilen ve iade gelen sipariş', fmt: (v) => v.toLocaleString('tr-TR'), lowerIsBetter: true, color: '#D0607A' },
  { key: 'netProfit', label: 'Net Kâr', hint: 'Komisyon, kargo, bedeller ve ürün maliyeti sonrası', fmt: (v) => tl(v), owner: true, color: '#2F8F83' },
];

const iso = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
function preset(p: string): [string, string] {
  const now = new Date();
  const ist = new Date(now.getTime() + 3 * 3600_000);
  const y = ist.getUTCFullYear(), m = ist.getUTCMonth();
  if (p === 'this_month') return [`${y}-${String(m + 1).padStart(2, '0')}-01`, iso(now)];
  if (p === 'last_month') return [new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10), new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
  const days = p === 'last_30' ? 30 : p === 'last_90' ? 90 : 7;
  return [iso(new Date(now.getTime() - (days - 1) * 86_400_000)), iso(now)];
}
const dm = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;

/** Rapor Özeti: Trendyol "Raporlar Ana Sayfa" düzeninde genel performans, ürün performansı ve temel metrikler */
export default function ReportsPage() {
  const staff = useIsStaff();
  const connected = useConnectedMarketplaces();
  const shortName = useMarketplaceShortName();
  const [stores, setStores] = useState<string[]>([]);
  const [p, setP] = useState('last_7');
  const [custom, setCustom] = useState<[string, string] | null>(null);
  const [from, to] = useMemo(() => custom ?? preset(p), [p, custom]);
  const [selected, setSelected] = useState<MetricKey[]>(['netRevenue', 'netUnits']);
  const [tab, setTab] = useState<'summary' | 'distribution' | 'products' | 'operations'>('summary');
  const q = new URLSearchParams({ from, to, ...(stores.length && { marketplace: stores.join(',') }) });
  const { data, error, loading, reload } = useLiveData<Report>(`/api/reports?${q}`);
  const defs = METRIC_DEFS.filter((m) => !(m.owner && staff));
  const chips = [...connected].sort((a, b) => BASE_MARKETPLACES.indexOf(baseOf(a)) - BASE_MARKETPLACES.indexOf(baseOf(b)) || Number(isSecondAccount(a)) - Number(isSecondAccount(b)));

  function toggleMetric(k: MetricKey) {
    setSelected((s) => (s.includes(k) ? (s.length > 1 ? s.filter((x) => x !== k) : s) : [...s.slice(-1), k]));
  }

  function exportCsv() {
    if (!data) return;
    const cols = defs.map((d) => d.key);
    const head = ['Tarih', ...defs.map((d) => d.label)];
    const rows = data.series.map((r) => [r.day, ...cols.map((c) => String((r as unknown as Record<string, number | null>)[c] ?? '').replace('.', ','))]);
    const csv = '﻿' + [head, ...rows].map((r) => r.join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `rapor-${from}-${to}.csv`;
    a.click();
  }

  return (
    <div className="space-y-5 fade-in">
      {/* Mağaza seçimi */}
      {chips.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Mağaza:</span>
          <button onClick={() => setStores([])} className={cx('rounded-full border px-3 py-1.5 text-sm', !stores.length ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-600')}>Tümü</button>
          {chips.map((m) => {
            const on = stores.includes(m);
            const color = MARKETPLACE_META[m as MarketplaceName].chart;
            return (
              <button key={m} onClick={() => setStores(on ? stores.filter((x) => x !== m) : [...stores, m])} aria-pressed={on}
                className={cx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm', on ? 'text-white' : 'bg-white text-slate-700', isSecondAccount(m) && !on && 'border-dashed')}
                style={on ? { background: color, borderColor: color } : { borderColor: mixHex(color, '#FFFFFF', 0.4) }}>
                <span className="w-2 h-2 rounded-full" style={{ background: on ? '#fff' : color }} />{shortName(m)}
              </button>
            );
          })}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 flex overflow-x-auto scroll-thin">
        {([['summary', 'Özet'], ['distribution', 'Sipariş & Müşteri Dağılımı'], ['products', 'Ürün Bazlı Satış'], ['operations', 'Operasyon']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cx('px-4 py-3 text-sm whitespace-nowrap border-b-2 -mb-px', tab === k ? 'border-indigo-600 text-indigo-700 font-semibold' : 'border-transparent text-slate-600 hover:text-slate-900')}>{l}</button>
        ))}
      </div>

      {tab === 'distribution' ? <DistributionTab stores={stores} /> : tab === 'products' ? <ProductsTab stores={stores} /> : tab === 'operations' ? <OperationsTab stores={stores} /> :
      loading ? <PageLoader /> : error || !data ? <ErrorBox error={error ?? ''} onRetry={reload} /> : (
        <>
          {data.sixMonths && <SixMonthStrip s={data.sixMonths} />}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
            <LivePerformance live={data.live} />
            <TodayProducts live={data.live} />
          </div>

          {/* Temel Metriklerim */}
          <Card className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-slate-900 mr-2">Temel Metriklerim</h2>
              <div className="inline-flex flex-wrap bg-slate-100 rounded-lg p-0.5 text-sm">
                {[['last_7', '7 gün'], ['last_30', '30 gün'], ['this_month', 'Bu ay'], ['last_month', 'Geçen ay'], ['last_90', '90 gün']].map(([k, l]) => (
                  <button key={k} onClick={() => { setCustom(null); setP(k); }} className={cx('px-3 py-1.5 rounded-md', !custom && p === k && 'bg-white shadow-sm font-medium')}>{l}</button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-sm">
                <input type="date" value={from} max={to} onChange={(e) => e.target.value && setCustom([e.target.value, to])} className="border border-slate-300 rounded-lg px-2 py-1.5 bg-white" />
                <span className="text-slate-400">–</span>
                <input type="date" value={to} min={from} onChange={(e) => e.target.value && setCustom([from, e.target.value])} className="border border-slate-300 rounded-lg px-2 py-1.5 bg-white" />
              </div>
              <button onClick={exportCsv} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"><Download className="w-4 h-4" /> Excel ile indir</button>
            </div>
            <p className="text-xs text-slate-500">{dm(data.range.from)} – {dm(data.range.to)} · değişimler önceki eş döneme göre ({dm(data.range.prevFrom)} – {dm(data.range.prevTo)}). Grafikte görmek için en fazla 2 metrik seçin.</p>

            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
              {defs.map((d) => {
                const v = data.metrics[d.key];
                const on = selected.includes(d.key);
                return (
                  <button key={d.key} onClick={() => toggleMetric(d.key)} title={d.hint}
                    className={cx('text-left rounded-xl border p-3 transition-colors', on ? 'bg-white' : 'bg-slate-50/60 border-slate-200 hover:border-slate-300')}
                    style={on ? { borderColor: d.color, boxShadow: `inset 0 0 0 1px ${d.color}` } : undefined}>
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-xs font-medium text-slate-600 leading-tight">{d.label}</span>
                      <span className={cx('w-3.5 h-3.5 rounded border shrink-0 mt-0.5')} style={on ? { background: d.color, borderColor: d.color } : { borderColor: '#cbd5e1' }} />
                    </div>
                    <div className="text-lg font-bold tabular-nums mt-1">{v == null ? '—' : d.fmt(Number(v))}</div>
                    <Change value={data.changes[d.key]} lowerIsBetter={d.lowerIsBetter} />
                  </button>
                );
              })}
            </div>

            <div className="h-64 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.series.map((r) => ({ ...r, label: dm(r.day) }))} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={16} />
                  {selected.map((k, i) => {
                    const d = METRIC_DEFS.find((x) => x.key === k)!;
                    return <YAxis key={k} yAxisId={k} orientation={i === 0 ? 'left' : 'right'} tick={{ fontSize: 11, fill: d.color }} width={56}
                      tickFormatter={(v: number) => (k === 'commissionRate' ? `%${Math.round(v * 100)}` : new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 }).format(v))} />;
                  })}
                  <Tooltip formatter={(v: number, n: string) => { const d = METRIC_DEFS.find((x) => x.key === n); return [d ? d.fmt(Number(v)) : v, d?.label ?? n]; }} />
                  <Legend formatter={(v: string) => METRIC_DEFS.find((x) => x.key === v)?.label ?? v} wrapperStyle={{ fontSize: 12 }} />
                  {selected.map((k) => {
                    const d = METRIC_DEFS.find((x) => x.key === k)!;
                    return <Line key={k} yAxisId={k} type="monotone" dataKey={k} stroke={d.color} strokeWidth={2.5} dot={data.series.length <= 31} connectNulls />;
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Aralıkta en çok satanlar */}
          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-slate-900">En Çok Satanlar <span className="text-xs font-normal text-slate-400">{dm(data.range.from)} – {dm(data.range.to)}</span></h2>
              {!staff && <Link href="/profit" className="text-sm text-indigo-600">Ürün kârlılığı →</Link>}
            </div>
            {!data.topRange.length ? <p className="text-sm text-slate-500 py-6 text-center">Bu aralıkta satış yok.</p> : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                {data.topRange.map((t, i) => <TopRow key={`${t.productId}-${i}`} t={t} rank={i + 1} />)}
              </ul>
            )}
          </Card>

          <TrendyolShortcuts />

          <div className="flex flex-wrap gap-2 text-sm">
            {!staff && <Link href="/profit" className="rounded-lg border border-slate-200 bg-white px-3 py-2 hover:bg-slate-50">Kârlılık raporu →</Link>}
            {!staff && <Link href="/insights" className="rounded-lg border border-slate-200 bg-white px-3 py-2 hover:bg-slate-50">Öneriler →</Link>}
            <Link href="/orders" className="rounded-lg border border-slate-200 bg-white px-3 py-2 hover:bg-slate-50">Siparişler →</Link>
          </div>
        </>
      )}
    </div>
  );
}

function Change({ value, lowerIsBetter }: { value: number | null | undefined; lowerIsBetter?: boolean }) {
  if (value == null) return <div className="text-[11px] text-slate-400 mt-0.5 inline-flex items-center gap-0.5"><Minus className="w-3 h-3" /> önceki dönem yok</div>;
  const good = lowerIsBetter ? value <= 0 : value >= 0;
  return (
    <div className={cx('text-xs font-semibold mt-0.5 inline-flex items-center gap-0.5', value === 0 ? 'text-slate-400' : good ? 'text-emerald-600' : 'text-rose-600')}>
      {value > 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : value < 0 ? <ArrowDownRight className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
      %{Math.abs(value * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}
    </div>
  );
}

type LiveKey = 'netRevenue' | 'netOrders' | 'netUnits' | 'customers';
const LIVE_CARDS: Array<{ key: LiveKey; label: string; icon: typeof ShoppingCart; money?: boolean; href?: string; link?: string }> = [
  { key: 'netRevenue', label: 'Net Ciro', icon: Wallet, money: true },
  { key: 'netOrders', label: 'Net Sipariş Adedi', icon: ShoppingCart, href: '/orders', link: 'Siparişleri gör' },
  { key: 'netUnits', label: 'Net Satış Adedi', icon: Package },
  { key: 'customers', label: 'Müşteri Adedi', icon: Users },
];

/** Genel Performansım (Trendyol "Canlı Performansım" gibi): kutuya dokununca grafik o metriği bugün/dün saat saat gösterir */
function LivePerformance({ live }: { live: Report['live'] }) {
  const [metric, setMetric] = useState<LiveKey>('netRevenue');
  const hour = Number(new Date(Date.now() + 3 * 3600_000).toISOString().slice(11, 13));
  const val = (k: LiveKey, day: 'today' | 'yesterday') => (k === 'customers' ? live.customers?.[day] ?? 0 : Number(live[day][k]));
  const series = live.hourly?.[metric] ?? { today: live.hourlyToday, yesterday: live.hourlyYesterday };
  const card = LIVE_CARDS.find((c) => c.key === metric)!;
  const fmt = (v: number) => (card.money ? tl(v) : v.toLocaleString('tr-TR'));
  const chart = series.today.map((v, h) => ({ label: `${String(h).padStart(2, '0')}:00`, today: h <= hour ? v : null, yesterday: series.yesterday[h] }));
  return (
    <Card className="lg:col-span-2 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-semibold text-slate-900">Genel Performansım</h2>
        <span className="text-[11px] text-slate-400">Bugün, düne göre</span>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-5">
        <div className="min-w-0 order-2 xl:order-1">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">Bugünkü {card.label.toLocaleLowerCase('tr')}</div>
              <div className="flex items-center gap-2"><span className="text-3xl font-bold tabular-nums">{fmt(val(metric, 'today'))}</span><Change value={live.changes[metric]} /></div>
            </div>
            <div className="text-sm rounded-lg bg-slate-50 px-3 py-1.5">Dün: <b className="tabular-nums">{fmt(val(metric, 'yesterday'))}</b></div>
          </div>
          <div className="h-48 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ left: 0, right: 4, top: 6 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={2} />
                <YAxis tick={{ fontSize: 10 }} width={44} allowDecimals={!!card.money} tickFormatter={(v: number) => new Intl.NumberFormat('tr-TR', { notation: 'compact' }).format(v)} />
                <Tooltip formatter={(v: number, n: string) => [fmt(v), n === 'today' ? 'Bugün' : 'Dün']} />
                <Area type="monotone" dataKey="yesterday" stroke="#94a3b8" fill="#f1f5f9" strokeWidth={1.5} isAnimationActive={false} />
                <Area type="monotone" dataKey="today" stroke="#E07A3F" fill="#fdebdc" strokeWidth={2.5} connectNulls isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex gap-4 text-[11px] text-slate-500"><span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#E07A3F]" />Bugün (birikimli)</span><span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-400" />Dün</span></div>
        </div>
        <div className="grid grid-cols-2 gap-2 order-1 xl:order-2 content-start">
          {LIVE_CARDS.map((c) => {
            const on = metric === c.key;
            const v = val(c.key, 'today');
            return (
              <button key={c.key} onClick={() => setMetric(c.key)} aria-pressed={on}
                className={cx('text-left rounded-xl border p-3 transition-colors', on ? 'border-orange-300 bg-orange-50/70' : 'border-slate-200 hover:border-slate-300')}>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span className={cx('w-3 h-3 rounded-full border-2 shrink-0', on ? 'border-orange-500 bg-white ring-2 ring-orange-200' : 'border-slate-300')} />
                  <c.icon className="w-3.5 h-3.5 text-slate-400" />{c.label}
                </div>
                <div className="text-lg font-bold tabular-nums mt-1">{c.money ? tl(v) : v.toLocaleString('tr-TR')}</div>
                <Change value={live.changes[c.key]} />
              </button>
            );
          })}
          <Link href="/orders" className="col-span-2 text-xs text-indigo-600 text-right">Siparişleri gör →</Link>
        </div>
      </div>
      <p className="text-[11px] text-slate-400 mt-3">Görüntülenme ve satışa dönüş oranı pazaryerlerinin API&apos;sinde verilmediği için gösterilemiyor. Müşteri adedi isimle sayılır.</p>
    </Card>
  );
}

function TopRow({ t, rank }: { t: Top; rank: number }) {
  const body = (
    <>
      <span className="w-5 text-xs font-bold text-slate-400 text-center shrink-0">{rank}</span>
      <ProductImage src={t.imageUrl} px={160} className="w-12 h-16 rounded-lg border border-slate-200 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-sm text-slate-800 line-clamp-2">{t.title}</div>
        <div className="text-[11px] text-slate-500 mt-0.5">{t.units} adet · {tl(t.revenue)}{t.stock != null && <span className={cx('ml-1', t.stock <= 0 ? 'text-rose-600' : '')}>· stok {t.stock}</span>}</div>
      </div>
    </>
  );
  return <li>{t.productId ? <Link href={`/products/${t.productId}`} className="flex items-center gap-3 hover:bg-slate-50 rounded-lg -mx-1 px-1 py-0.5">{body}</Link> : <div className="flex items-center gap-3">{body}</div>}</li>;
}

/** Trendyol "Ticari Seviye" satırı gibi: 6 aylık net ciro ve net sipariş (seçili mağazalara göre) */
function SixMonthStrip({ s }: { s: NonNullable<Report['sixMonths']> }) {
  const at = new Date(s.updatedAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <Card className="px-4 sm:px-5 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
      <div className="text-sm"><span className="text-slate-500">6 Aylık Net Ciro:</span> <b className="tabular-nums">{tl(s.revenue)}</b></div>
      <div className="text-sm"><span className="text-slate-500">6 Aylık Net Sipariş:</span> <b className="tabular-nums">{s.orders.toLocaleString('tr-TR')} Adet</b></div>
      <div className="text-[11px] text-slate-400 sm:ml-auto">{dm(s.from)}.{s.from.slice(0, 4)} – bugün · iptal/iade hariç · Son güncelleme: {at}</div>
    </Card>
  );
}

/** Ürün Performansım (bugün): Trendyol gibi "Net Ciro Bazlı" ve "Net Satış Adedi Bazlı" çok satanlar */
function TodayProducts({ live }: { live: Report['live'] }) {
  const [by, setBy] = useState<'revenue' | 'units'>('revenue');
  const list = by === 'revenue' ? live.topTodayRevenue ?? live.topToday : live.topToday;
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="font-semibold text-slate-900">Ürün Performansım <span className="text-xs font-normal text-slate-400">bugün</span></h2>
      <div className="flex border-b border-slate-200 mt-2 mb-3 text-sm">
        {([['revenue', 'Net Ciro Bazlı'], ['units', 'Net Satış Adedi Bazlı']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setBy(k)} className={cx('px-2.5 py-2 -mb-px border-b-2 whitespace-nowrap', by === k ? 'border-orange-500 text-orange-600 font-semibold' : 'border-transparent text-slate-600')}>{l}</button>
        ))}
      </div>
      {!list.length ? (
        <div className="py-10 text-center text-sm text-slate-500"><ShoppingBag className="w-10 h-10 mx-auto text-slate-300 mb-2" />Bugün içinde gerçekleşen satışınız bulunmuyor.</div>
      ) : (
        <ul className="space-y-3">
          {list.map((t, i) => <TopRow key={`${t.productId}-${i}`} t={t} rank={i + 1} />)}
        </ul>
      )}
      <p className="text-[11px] text-slate-400 mt-3">&quot;En çok sepete eklenen&quot; ve &quot;en çok görüntülenen&quot; pazaryeri API&apos;sinde yok.</p>
    </Card>
  );
}
