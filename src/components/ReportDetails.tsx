'use client';
import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useLiveData } from './live';
import { Card, ErrorBox, PageLoader, cx } from './ui';

type Ops = { key: string; label: string; soldUnits: number; returnedUnits: number; returnRate: number | null; cancelRate: number | null; shipHours: number | null; onTimeRate: number | null; deliveryHours: number | null; fastShare: number | null; fastOnTime: number | null };
interface Details {
  range: { from: string; to: string };
  orders: number;
  dayHour: { weekdays: string[]; slots: string[]; matrix: number[][] };
  itemCounts: Array<{ label: string; count: number; share: number }>;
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-4 sm:p-5">
              <h3 className="font-semibold mb-3">Kargo firması dağılımı</h3>
              {!data.carriers.length ? <p className="text-sm text-slate-500 py-8 text-center">Sipariş yok.</p> : (
                <div className="flex items-center gap-4">
                  <div className="relative w-40 h-40 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data.carriers} dataKey="count" nameKey="carrier" innerRadius="68%" outerRadius="98%" paddingAngle={1} stroke="none">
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
              <h3 className="font-semibold mb-3">Sipariş içindeki ürün adedi</h3>
              <ul className="space-y-2.5">
                {data.itemCounts.map((x) => (
                  <li key={x.label} className="flex items-center gap-3 text-sm">
                    <span className="w-28 shrink-0 text-slate-700">{x.label}</span>
                    <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-violet-500" style={{ width: `${x.share * 100}%` }} /></span>
                    <span className="w-14 text-right tabular-nums text-slate-600">%{Math.round(x.share * 100)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Card className="xl:col-span-2 p-4 sm:p-5 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="font-semibold">Gün ve saat dağılımı</h3>
                <span className="text-[11px] text-slate-500 inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-emerald-50 border border-emerald-100" />Düşük → <span className="w-3 h-3 rounded-sm bg-emerald-500" />Yüksek yoğunluk</span>
              </div>
              <HeatMap d={data.dayHour} />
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
          <p className="text-[11px] text-slate-400">Müşteri cinsiyeti, görüntülenme ve favori bilgileri pazaryerlerinin API&apos;sinde verilmediği için gösterilemiyor.</p>
        </>
      )}
    </div>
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
