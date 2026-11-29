'use client';
import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useLiveData } from './live';
import { Card, ErrorBox, PageLoader, ProductImage, cx } from './ui';

type Ops = { key: string; label: string; soldUnits: number; returnedUnits: number; returnRate: number | null; cancelRate: number | null; shipHours: number | null; onTimeRate: number | null; deliveryHours: number | null; fastShare: number | null; fastOnTime: number | null };
interface Details {
  range: { from: string; to: string };
  orders: number;
  dayHour: { weekdays: string[]; slots: string[]; matrix: number[][] };
  itemCounts: Array<{ label: string; count: number; share: number }>;
  averages?: { avgAmount: number; avgUnits: number; orders: number; avgAmountChange: number | null; avgUnitsChange: number | null };
  amounts?: Array<{ label: string; count: number; share: number }>;
  customers?: { newCount: number; existingCount: number; unknown: number };
  cities: { total: number; unknown: number; cities: Array<{ city: string; count: number; share: number; districts: Array<{ name: string; count: number }> }> };
  carriers: Array<{ carrier: string; count: number; share: number }>;
  operations: { columns: Ops[] };
}

const iso = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
const pct = (v: number | null) => (v == null ? '—' : `%${(v * 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`);
const hrs = (v: number | null) => (v == null ? '—' : `${v.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} saat`);
const PALETTE = ['#E07A3F', '#F2B544', '#5B7FC7', '#3FA36B', '#9A6FC4', '#D0607A', '#8A94A6'];

function useDetails(stores: string[], days: number | null) {
  const [from, to] = useMemo(() => [iso(new Date(Date.now() - ((days ?? 30) - 1) * 86_400_000)), iso(new Date())], [days]);
  const q = new URLSearchParams({ from, to, ...(stores.length && { marketplace: stores.join(',') }) });
  return useLiveData<Details>(`/api/reports/details?${q}`);
}

/** Sipariş & Müşteri Dağılımı: gün-saat yoğunluğu, il/ilçe, siparişteki ürün adedi, kargo firması */
export function DistributionTab({ stores }: { stores: string[] }) {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useDetails(stores, days);
  const [openCity, setOpenCity] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 text-sm">
          {[[7, '7 gün'], [30, '30 gün'], [90, '90 gün'], [365, '1 yıl']].map(([d, l]) => (
            <button key={d} onClick={() => setDays(d as number)} className={cx('px-3 py-1.5 rounded-md', days === d && 'bg-indigo-600 text-white')}>{l}</button>
          ))}
        </div>
        {data && <span className="text-xs text-slate-500">{data.orders.toLocaleString('tr-TR')} sipariş (iptal ve iadeler hariç)</span>}
      </div>
      {loading ? <PageLoader /> : error || !data ? <ErrorBox error={error ?? ''} onRetry={reload} /> : (
        <>
          {data.averages && (
            <Card className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
              <Kpi label="Ortalama sipariş tutarı" value={`${data.averages.avgAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`} change={data.averages.avgAmountChange} />
              <Kpi label="Siparişteki ortalama ürün adedi" value={data.averages.avgUnits.toLocaleString('tr-TR')} change={data.averages.avgUnitsChange} />
            </Card>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {data.customers && <CustomerDonut c={data.customers} />}
            {data.amounts && <Bars title="Tutar bazlı dağılım" head="Sipariş tutarı aralığı" rows={data.amounts} color="bg-emerald-500" />}
            <Bars title="Sipariş içindeki ürün adedi" head="Ürün adedi" rows={data.itemCounts} color="bg-violet-500" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-4 sm:p-5">
              <h3 className="font-semibold mb-3">Kargo firması dağılımı</h3>
              {!data.carriers.length ? <p className="text-sm text-slate-500 py-8 text-center">Sipariş yok.</p> : (
                <div className="flex items-center gap-4">
                  <div className="relative w-40 h-40 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data.carriers} dataKey="count" nameKey="carrier" innerRadius="68%" outerRadius="98%" paddingAngle={1} stroke="none" isAnimationActive={false}>
                          {data.carriers.map((c, i) => <Cell key={c.carrier} fill={PALETTE[i % PALETTE.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v: number, n: string) => [`${v} sipariş`, n]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"><b className="text-lg">{data.orders}</b><span className="text-[11px] text-slate-500">sipariş</span></div>
                  </div>
                  <ul className="space-y-1.5 text-sm min-w-0">
                    {data.carriers.map((c, i) => (
                      <li key={c.carrier} className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: PALETTE[i % PALETTE.length] }} />
                        <span className="truncate">{c.carrier}</span>
                        <span className="text-slate-500 whitespace-nowrap">{c.count} (%{Math.round(c.share * 100)})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
            <Card className="p-4 sm:p-5">
              <h3 className="font-semibold mb-1">İl ve ilçe dağılımı</h3>
              <p className="text-[11px] text-slate-400 mb-3">Adresi pazaryerinden gelen siparişler{data.cities.unknown ? ` · ${data.cities.unknown} siparişte adres bilgisi yok` : ''}</p>
              {!data.cities.cities.length ? <p className="text-sm text-slate-500 py-8 text-center">Adres bilgisi olan sipariş yok.</p> : (
                <ul className="space-y-2">
                  {data.cities.cities.map((c) => (
                    <li key={c.city} className="rounded-lg border border-slate-200">
                      <button onClick={() => setOpenCity(openCity === c.city ? null : c.city)} className="w-full p-3 text-left">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-medium flex-1">{c.city}</span>
                          <span className="tabular-nums">{c.count} <span className="text-slate-400 text-xs">(%{Math.round(c.share * 100)})</span></span>
                          <span className="text-xs text-slate-500 inline-flex items-center gap-0.5">{c.districts.length} ilçe <ChevronDown className={cx('w-3.5 h-3.5 transition-transform', openCity === c.city && 'rotate-180')} /></span>
                        </div>
                        <span className="block h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden"><span className="block h-full bg-indigo-600" style={{ width: `${c.share * 100}%` }} /></span>
                      </button>
                      {openCity === c.city && (
                        <ul className="px-3 pb-3 space-y-1 text-xs text-slate-600">
                          {c.districts.map((d) => <li key={d.name} className="flex justify-between"><span>{d.name}</span><span className="tabular-nums">{d.count}</span></li>)}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div>
            <Card className="p-4 sm:p-5 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="font-semibold">Gün ve saat dağılımı</h3>
                <span className="text-[11px] text-slate-500 inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-emerald-50 border border-emerald-100" />Düşük → <span className="w-3 h-3 rounded-sm bg-emerald-500" />Yüksek yoğunluk</span>
              </div>
              <HeatMap d={data.dayHour} />
            </Card>
          </div>
          <p className="text-[11px] text-slate-400">Müşteri yaşı, cinsiyeti, Trendyol Plus üyeliği, görüntülenme ve favori bilgileri pazaryerlerinin API&apos;sinde verilmediği için gösterilemiyor.</p>
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, change }: { label: string; value: string; change: number | null }) {
  return (
    <div className="p-4 flex items-center justify-between gap-3">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="flex items-center gap-2">
        <b className="text-lg tabular-nums">{value}</b>
        {change != null && <span className={cx('text-xs font-semibold rounded px-1.5 py-0.5', change >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}>{change >= 0 ? '+' : '−'}%{Math.abs(change * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</span>}
      </span>
    </div>
  );
}

function Bars({ title, head, rows, color }: { title: string; head: string; rows: Array<{ label: string; share: number; count: number }>; color: string }) {
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="font-semibold mb-2">{title}</h3>
      <div className="flex justify-between text-[11px] text-slate-400 border-b border-slate-100 pb-1.5 mb-2"><span>{head}</span><span>Yüzde dağılımı</span></div>
      <ul className="space-y-2">
        {rows.map((x) => (
          <li key={x.label} className="flex items-center gap-3 text-sm" title={`${x.count} sipariş`}>
            <span className="w-32 shrink-0 text-slate-700 whitespace-nowrap">{x.label}</span>
            <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><span className={cx('block h-full', color)} style={{ width: `${x.share * 100}%` }} /></span>
            <span className="w-11 text-right tabular-nums text-slate-600">%{Math.round(x.share * 100)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function CustomerDonut({ c }: { c: { newCount: number; existingCount: number; unknown: number } }) {
  const data = [{ name: 'Yeni müşteri', value: c.newCount, color: '#2B44B8' }, { name: 'Mevcut müşteri', value: c.existingCount, color: '#6F9BF0' }];
  const total = c.newCount + c.existingCount;
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="font-semibold mb-3">Yeni & mevcut müşteri</h3>
      {!total ? <p className="text-sm text-slate-500 py-8 text-center">Sipariş yok.</p> : (
        <div className="flex items-center gap-4">
          <div className="relative w-32 h-32 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" innerRadius="68%" outerRadius="98%" stroke="none" isAnimationActive={false}>
                  {data.map((d) => <Cell key={d.name} fill={d.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"><b>{total}</b><span className="text-[10px] text-slate-500">sipariş</span></div>
          </div>
          <ul className="space-y-1.5 text-sm">
            {data.map((d) => <li key={d.name} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: d.color }} />{d.name} <span className="text-slate-500">{d.value} (%{Math.round((d.value / total) * 100)})</span></li>)}
          </ul>
        </div>
      )}
      <p className="text-[11px] text-slate-400 mt-3">Daha önce sipariş vermiş müşteri &quot;mevcut&quot; sayılır. Pazaryerleri müşteri numarası vermediği için isimle eşleştirilir (yaklaşık).</p>
    </Card>
  );
}

function HeatMap({ d }: { d: Details['dayHour'] }) {
  const max = Math.max(1, ...d.matrix.flat());
  const totals = d.weekdays.map((_, c) => d.matrix.reduce((s, row) => s + row[c], 0));
  return (
    <table className="w-full text-xs border-separate border-spacing-0.5 min-w-[520px]">
      <thead><tr><th className="text-left font-medium text-slate-500 py-1 pr-2">Saat</th>{d.weekdays.map((w) => <th key={w} className="font-medium text-slate-500">{w}</th>)}</tr></thead>
      <tbody>
        {d.slots.map((s, r) => (
          <tr key={s}>
            <td className="pr-2 py-1.5 text-slate-600 whitespace-nowrap">{s.replace('-', ':00 – ')}:00</td>
            {d.matrix[r].map((v, c) => {
              const k = v / max;
              return (
                <td key={c} className="text-center py-1.5 rounded tabular-nums" title={`${d.weekdays[c]} ${s}: ${v} sipariş`}
                  style={{ background: v ? `rgba(16,185,129,${0.15 + k * 0.75})` : '#f0fdf4', color: k > 0.6 ? '#fff' : '#334155' }}>{v}</td>
              );
            })}
          </tr>
        ))}
        <tr><td className="pr-2 pt-2 text-slate-500">Toplam</td>{totals.map((t, i) => <td key={i} className="text-center pt-2 font-semibold tabular-nums">{t}</td>)}</tr>
      </tbody>
    </table>
  );
}

const ROWS: Array<{ group?: string; key?: keyof Ops; label?: string; fmt?: (o: Ops) => string; hint?: string }> = [
  { group: 'Satış' },
  { key: 'soldUnits', label: 'Satılan ürün adedi', fmt: (o) => o.soldUnits.toLocaleString('tr-TR'), hint: 'İptaller hariç, iadeler dahil' },
  { key: 'cancelRate', label: 'İptal oranı (sipariş)', fmt: (o) => pct(o.cancelRate) },
  { group: 'İade' },
  { key: 'returnRate', label: 'İade oranı (adet)', fmt: (o) => `${pct(o.returnRate)}${o.returnedUnits ? ` (${o.returnedUnits} adet)` : ''}` },
  { group: 'Kargo / hızlı teslimat' },
  { key: 'shipHours', label: 'Kargoya teslim süresi', fmt: (o) => hrs(o.shipHours), hint: 'Sipariş anından kargoya verilene kadar ortalama' },
  { key: 'onTimeRate', label: 'Kargoya zamanında teslim oranı', fmt: (o) => pct(o.onTimeRate), hint: 'Pazaryerinin kargoya verme süresi içinde' },
  { key: 'deliveryHours', label: 'Müşteriye teslim süresi', fmt: (o) => hrs(o.deliveryHours), hint: 'Pazaryeri teslim zamanını bildiriyorsa (Trendyol)' },
  { key: 'fastShare', label: 'Hızlı teslimatla oluşan gönderi oranı', fmt: (o) => pct(o.fastShare) },
  { key: 'fastOnTime', label: 'Hızlı teslimat gönderilerinin zamanında oranı', fmt: (o) => pct(o.fastOnTime) },
];

/** Operasyon metrikleri: bu yıl ve son 4 ay (panel verisinden) */
export function OperationsTab({ stores }: { stores: string[] }) {
  const { data, error, loading, reload } = useDetails(stores, 30);
  if (loading) return <PageLoader />;
  if (error || !data) return <ErrorBox error={error ?? ''} onRetry={reload} />;
  const cols = data.operations.columns;
  return (
    <Card className="overflow-x-auto">
      <div className="p-4 sm:p-5 pb-2">
        <h3 className="font-semibold">Operasyon performans metrikleri</h3>
        <p className="text-xs text-slate-500 mt-0.5">Panelin kendi sipariş kayıtlarından hesaplanır. Pazaryerinin resmi puanıyla küçük farklar olabilir; hedefleri pazaryerinin kendi panelinden kontrol edin.</p>
      </div>
      <table className="w-full text-sm min-w-[720px]">
        <thead className="bg-slate-50 text-slate-500 text-xs">
          <tr><th className="text-left px-4 py-3 font-semibold">Metrik</th>{cols.map((c) => <th key={c.key} className="text-right px-4 py-3 font-semibold whitespace-nowrap">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {ROWS.map((r, i) => r.group ? (
            <tr key={i} className="bg-slate-50/60"><td colSpan={cols.length + 1} className="px-4 py-2 text-xs font-semibold text-slate-600 uppercase tracking-wide">{r.group}</td></tr>
          ) : (
            <tr key={i} className="border-t border-slate-100">
              <td className="px-4 py-3"><div className="font-medium text-slate-800">{r.label}</div>{r.hint && <div className="text-[11px] text-slate-400">{r.hint}</div>}</td>
              {cols.map((c) => <td key={c.key} className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{r.fmt!(c)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

type PRow = { key: string; productId: string | null; sku: string; title: string; barcode: string | null; imageUrl: string | null; variant: Record<string, string> | null; stock: number | null; orders: number; units: number; cancelled: number; returned: number; cancelRate: number; returnRate: number };
const PCOLS: Array<{ key: keyof PRow; label: string; fmt: (r: PRow) => string }> = [
  { key: 'orders', label: 'Brüt sipariş adedi', fmt: (r) => r.orders.toLocaleString('tr-TR') },
  { key: 'units', label: 'Brüt satış adedi', fmt: (r) => r.units.toLocaleString('tr-TR') },
  { key: 'cancelled', label: 'İptal adedi', fmt: (r) => r.cancelled.toLocaleString('tr-TR') },
  { key: 'cancelRate', label: 'İptal oranı', fmt: (r) => pct(r.cancelRate) },
  { key: 'returned', label: 'İade adedi', fmt: (r) => r.returned.toLocaleString('tr-TR') },
  { key: 'returnRate', label: 'İade oranı', fmt: (r) => pct(r.returnRate) },
];

/** Ürün bazlı satış raporu: sıralanabilir tablo + Excel (CSV) */
export function ProductsTab({ stores }: { stores: string[] }) {
  const [days, setDays] = useState(30);
  const [sort, setSort] = useState<{ key: keyof PRow; desc: boolean }>({ key: 'units', desc: true });
  const [q, setQ] = useState('');
  const [from, to] = useMemo(() => [iso(new Date(Date.now() - (days - 1) * 86_400_000)), iso(new Date())], [days]);
  const params = new URLSearchParams({ from, to, ...(stores.length && { marketplace: stores.join(',') }) });
  const { data, error, loading, reload } = useLiveData<{ products: PRow[] }>(`/api/reports/products?${params}`);
  const rows = useMemo(() => {
    const kw = q.trim().toLocaleLowerCase('tr');
    const list = (data?.products ?? []).filter((r) => !kw || `${r.title} ${r.sku} ${r.barcode ?? ''}`.toLocaleLowerCase('tr').includes(kw));
    return [...list].sort((a, b) => (Number(a[sort.key]) - Number(b[sort.key])) * (sort.desc ? -1 : 1));
  }, [data, sort, q]);
  const variantText = (v: Record<string, string> | null) => (v ? Object.entries(v).map(([k, x]) => `${k}: ${x}`).join(' · ') : '');

  function exportCsv() {
    const esc = (x: string) => `"${x.replace(/"/g, '""')}"`;
    const head = ['Ürün', 'Stok kodu', 'Barkod', 'Seçenek', ...PCOLS.map((c) => c.label)];
    const lines = rows.map((r) => [r.title, r.sku, r.barcode ?? '', variantText(r.variant), ...PCOLS.map((c) => c.fmt(r))].map(esc).join(';'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + [head.join(';'), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `urun-satis-raporu-${from}-${to}.csv`;
    a.click();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 text-sm">
          {[[7, '7 gün'], [30, '30 gün'], [90, '90 gün'], [365, '1 yıl']].map(([d, l]) => (
            <button key={d} onClick={() => setDays(d as number)} className={cx('px-3 py-1.5 rounded-md', days === d && 'bg-indigo-600 text-white')}>{l}</button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ürün adı, stok kodu, barkod…" className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm bg-white min-w-0 flex-1 sm:flex-none sm:w-64" />
        <span className="flex-1" />
        <span className="text-xs text-slate-500">{rows.length} ürün</span>
        <button onClick={exportCsv} disabled={!rows.length} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-50">Excel ile indir</button>
      </div>
      {loading ? <PageLoader /> : error || !data ? <ErrorBox error={error ?? ''} onRetry={reload} /> : !rows.length ? (
        <Card className="p-8 text-center text-sm text-slate-500">Bu aralıkta satış yok.</Card>
      ) : (
        <>
          {/* Telefon: kartlar */}
          <div className="md:hidden space-y-2">
            {rows.map((r) => (
              <Card key={r.key} className="p-3 flex gap-3">
                <ProductImage src={r.imageUrl} px={160} className="w-14 h-[72px] rounded-lg border border-slate-200 shrink-0" />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="text-sm font-medium line-clamp-2">{r.title}</div>
                  <div className="text-slate-400">{r.sku}{variantText(r.variant) && ` · ${variantText(r.variant)}`}</div>
                  <div className="grid grid-cols-3 gap-1 mt-1.5">{PCOLS.map((c) => <div key={c.key}><div className="text-[10px] text-slate-400">{c.label}</div><div className="font-semibold tabular-nums">{c.fmt(r)}</div></div>)}</div>
                </div>
              </Card>
            ))}
          </div>
          <Card className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Ürün bilgileri</th>
                  {PCOLS.map((c) => (
                    <th key={c.key} className="text-right px-3 py-3 font-semibold whitespace-nowrap">
                      <button onClick={() => setSort((s) => ({ key: c.key, desc: s.key === c.key ? !s.desc : true }))} className="inline-flex items-center gap-1 hover:text-slate-800">
                        {c.label}<span className={cx('text-[10px]', sort.key === c.key ? 'text-indigo-600' : 'text-slate-300')}>{sort.key === c.key && !sort.desc ? '▲' : '▼'}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.key} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex gap-3 items-center min-w-[280px]">
                        <ProductImage src={r.imageUrl} px={160} className="w-12 h-16 rounded-lg border border-slate-200 shrink-0" />
                        <div className="min-w-0 text-xs">
                          {r.productId ? <a href={`/products/${r.productId}`} className="text-sm font-medium text-slate-800 hover:underline line-clamp-2">{r.title}</a> : <div className="text-sm font-medium line-clamp-2">{r.title}</div>}
                          <div className="text-slate-400">Stok kodu: <span className="font-mono text-slate-500">{r.sku || '—'}</span></div>
                          {r.barcode && <div className="text-slate-400">Barkod: <span className="font-mono text-slate-500">{r.barcode}</span></div>}
                          {variantText(r.variant) && <div className="text-slate-500">{variantText(r.variant)}</div>}
                        </div>
                      </div>
                    </td>
                    {PCOLS.map((c) => <td key={c.key} className={cx('px-3 py-3 text-right tabular-nums', (c.key === 'cancelRate' || c.key === 'returnRate') && Number(r[c.key]) > 0.1 && 'text-rose-600 font-medium')}>{c.fmt(r)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
