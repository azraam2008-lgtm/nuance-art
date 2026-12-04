'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, Plus, StickyNote, Trash2, Truck } from 'lucide-react';
import { api, useLiveData, useToast } from '@/components/live';
import { Button, Card, ErrorBox, PageLoader, cx, inputClass } from '@/components/ui';
import { eventsByDay, monthGrid, upcoming, type EventKind } from '@/lib/calendar/special-days';

interface CalendarNote { id: string; date: string; text: string }
interface CalendarData { month: string; today: string; deadlines: Record<string, number>; notes: CalendarNote[] }

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const WEEK = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const KIND: Record<EventKind, { label: string; chip: string; dot: string }> = {
  shopping: { label: 'Satış günü', chip: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' },
  religious: { label: 'Dini bayram', chip: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  holiday: { label: 'Resmî tatil / gün', chip: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500' },
};
const longDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

/** Satış Takvimi (Trendyol "Takvim" gibi): özel günler + kargoya son teslim günleri + kendi notlarınız */
export default function CalendarPage() {
  const [month, setMonth] = useState<string | null>(null);
  const { data, error, loading, reload } = useLiveData<CalendarData>(`/api/calendar${month ? `?month=${month}` : ''}`);
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const cur = month ?? data?.month ?? null;
  const [y, m] = cur ? cur.split('-').map(Number) : [0, 0];
  const events = useMemo(() => (y ? eventsByDay(y, m) : {}), [y, m]);
  const grid = useMemo(() => (y ? monthGrid(y, m) : []), [y, m]);
  if (loading && !data) return <PageLoader />;
  if (error || !data) return <ErrorBox error={error ?? ''} onRetry={reload} />;

  const today = data.today;
  const notesByDay: Record<string, CalendarNote[]> = {};
  for (const n of data.notes) (notesByDay[n.date] ??= []).push(n);
  const next = upcoming(today, 8);
  const day = picked ?? today;
  const shift = (d: number) => { const t = new Date(Date.UTC(y, m - 1 + d, 1)); setMonth(`${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`); setPicked(null); };

  async function saveNotes(notes: CalendarNote[], msg: string) {
    setSaving(true);
    try { await api('/api/calendar', { method: 'PUT', body: { notes } }); toast(msg); setText(''); reload(); }
    catch (e) { toast((e as Error).message, 'err'); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-5 fade-in">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold text-slate-900 mr-auto">Satış Takvimi</h1>
        <div className="flex flex-wrap gap-3 text-xs text-slate-600">
          {(Object.keys(KIND) as EventKind[]).map((k) => <span key={k} className="inline-flex items-center gap-1"><span className={cx('w-2 h-2 rounded-full', KIND[k].dot)} />{KIND[k].label}</span>)}
          <span className="inline-flex items-center gap-1"><Truck className="w-3.5 h-3.5 text-rose-500" />Kargoya son gün</span>
          <span className="inline-flex items-center gap-1"><StickyNote className="w-3.5 h-3.5 text-amber-500" />Notunuz</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 sm:gap-5">
        <Card className="p-3 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => shift(-1)} className="p-2 rounded-lg hover:bg-slate-100" aria-label="Önceki ay"><ChevronLeft className="w-5 h-5" /></button>
            <div className="text-center">
              <div className="font-semibold text-slate-900">{MONTHS[m - 1]} {y}</div>
              {cur !== today.slice(0, 7) && <button onClick={() => { setMonth(null); setPicked(null); }} className="text-xs text-indigo-600">Bugüne dön</button>}
            </div>
            <button onClick={() => shift(1)} className="p-2 rounded-lg hover:bg-slate-100" aria-label="Sonraki ay"><ChevronRight className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-500 mb-1">{WEEK.map((w) => <div key={w} className="py-1">{w}</div>)}</div>
          <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            {grid.map((d, i) => {
              if (!d) return <div key={i} className="bg-slate-50 min-h-[64px] sm:min-h-[96px]" />;
              const ev = events[d] ?? [];
              const due = data.deadlines[d] ?? 0;
              const notes = notesByDay[d] ?? [];
              const isToday = d === today;
              return (
                <button key={d} onClick={() => setPicked(d)} aria-pressed={day === d}
                  className={cx('bg-white min-h-[64px] sm:min-h-[96px] p-1 sm:p-1.5 text-left align-top flex flex-col gap-0.5 hover:bg-slate-50', day === d && 'ring-2 ring-inset ring-indigo-400')}>
                  <span className={cx('text-xs w-6 h-6 grid place-items-center rounded-full shrink-0', isToday ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-700')}>{Number(d.slice(8))}</span>
                  {/* Telefonda yalnızca nokta, geniş ekranda başlık */}
                  <span className="flex sm:hidden flex-wrap gap-0.5 px-0.5">
                    {ev.map((e, k) => <span key={k} className={cx('w-1.5 h-1.5 rounded-full', KIND[e.kind].dot)} />)}
                    {due > 0 && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                    {notes.length > 0 && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                  </span>
                  <span className="hidden sm:flex flex-col gap-0.5 min-w-0 w-full">
                    {ev.slice(0, 2).map((e, k) => <span key={k} className={cx('truncate text-[10px] leading-tight border rounded px-1 py-0.5', KIND[e.kind].chip)}>{e.title}</span>)}
                    {due > 0 && <span className={cx('truncate text-[10px] leading-tight rounded px-1 py-0.5', d < today ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700')}>{due} sipariş son gün</span>}
                    {notes.slice(0, 1).map((n) => <span key={n.id} className="truncate text-[10px] leading-tight rounded px-1 py-0.5 bg-amber-50 text-amber-800">{n.text}</span>)}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="space-y-4">
          {/* Seçili gün */}
          <Card className="p-4 space-y-3">
            <div className="font-semibold text-slate-900">{longDate(day)}{day === today && <span className="ml-2 text-xs font-normal text-indigo-600">bugün</span>}</div>
            {(events[day] ?? []).map((e, k) => (
              <div key={k} className={cx('rounded-lg border px-3 py-2 text-sm', KIND[e.kind].chip)}>
                <div className="font-medium">{e.title}{e.approx && <span className="font-normal text-[11px]"> (tahmini tarih)</span>}</div>
                {e.tip && <div className="text-[12px] opacity-90 mt-0.5">{e.tip}</div>}
              </div>
            ))}
            {(data.deadlines[day] ?? 0) > 0 && (
              <Link href={day < today ? '/orders?deadline=late' : day === today ? '/orders?deadline=today' : '/orders'} className="flex items-center gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-800">
                <Truck className="w-4 h-4" />{data.deadlines[day]} siparişin kargoya teslim son günü →
              </Link>
            )}
            {(notesByDay[day] ?? []).map((n) => (
              <div key={n.id} className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
                <StickyNote className="w-4 h-4 mt-0.5 shrink-0" /><span className="flex-1 break-words">{n.text}</span>
                <button disabled={saving} onClick={() => saveNotes(data.notes.filter((x) => x.id !== n.id), 'Not silindi')} className="text-amber-700 hover:text-rose-600" aria-label="Notu sil"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            {!(events[day] ?? []).length && !(data.deadlines[day] ?? 0) && !(notesByDay[day] ?? []).length && <p className="text-sm text-slate-500">Bu gün için kayıt yok.</p>}
            <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) saveNotes([...data.notes, { id: crypto.randomUUID(), date: day, text: text.trim() }], 'Not eklendi'); }} className="flex gap-2">
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Not ekle (ör. kampanya başlıyor)" className={cx(inputClass, 'flex-1')} />
              <Button type="submit" disabled={saving || !text.trim()}><Plus className="w-4 h-4" /></Button>
            </form>
          </Card>

          {/* En yakın etkinlikler */}
          <Card className="p-4">
            <div className="font-semibold text-slate-900 mb-2">En Yakın Etkinlikler</div>
            <ul className="divide-y divide-slate-100">
              {next.map((e) => (
                <li key={e.date + e.title}>
                  <button onClick={() => { setMonth(e.date.slice(0, 7)); setPicked(e.date); }} className="w-full flex items-center gap-3 py-2 text-left hover:bg-slate-50 rounded">
                    <span className={cx('w-2 h-2 rounded-full shrink-0', KIND[e.kind].dot)} />
                    <span className="flex-1 min-w-0"><span className="block text-sm text-slate-800 truncate">{e.title}</span><span className="block text-[11px] text-slate-400">{longDate(e.date)}{e.approx ? ' · tahmini' : ''}</span></span>
                    <span className="text-xs font-medium text-slate-600 whitespace-nowrap">{e.inDays <= 0 ? 'bugün' : `${e.inDays} gün`}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <p className="text-[11px] text-slate-500 flex gap-1.5"><Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />Pazaryerlerinin kampanya takvimi ve ödeme (hakediş) günleri API&apos;de verilmiyor; bunları satıcı panelinden takip edip buraya not olarak ekleyebilirsiniz. Dini bayram tarihleri 2027&apos;den itibaren tahminidir.</p>
        </div>
      </div>
    </div>
  );
}
