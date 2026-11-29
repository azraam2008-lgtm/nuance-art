'use client';
import { useMemo, useState } from 'react';
import { Clock, Download, MessageCircleQuestion, Pencil, Plus, Send, Target, Trash2, Zap } from 'lucide-react';
import { api, useLiveData, useToast } from '@/components/live';
import { Button, Card, Empty, ErrorBox, MarketplaceBadge, PageLoader, ProductImage, cx, fmtDate, inputClass } from '@/components/ui';
import { useMarketplaceShortName } from '@/components/useMarketplaces';
import { MARKETPLACE_META, type MarketplaceName } from '@/lib/marketplaces/meta';
import { answerStats, formatDuration } from '@/lib/questions-stats';

interface Q {
  marketplace: MarketplaceName; id: string; text: string; customerName: string; productTitle: string;
  imageUrl: string | null; productUrl: string | null; createdAt: string | null; answered: boolean; answer: string | null; answeredAt?: string | null;
}
interface Res { questions: Q[]; unsupported: MarketplaceName[]; errors: Array<{ marketplace: MarketplaceName; message: string }> }
interface Reply { id: string; title: string; text: string }

type Tab = 'waiting' | 'answered' | 'replies';
const EMPTY_F = { q: '', store: '', from: '', to: '' };

/** Müşteri soruları: pazaryerinden çekilir, buradan cevaplanır; hazır cevaplar ve cevaplama istatistikleri */
export default function QuestionsPage() {
  const [tab, setTab] = useState<Tab>('waiting');
  const [f, setF] = useState(EMPTY_F);
  const waiting = useLiveData<Res>('/api/questions');
  const answered = useLiveData<Res>('/api/questions?answered=1');
  const replies = useLiveData<{ replies: Reply[] }>('/api/questions/replies');
  const shortName = useMarketplaceShortName();

  const cur = tab === 'answered' ? answered : waiting;
  const all = cur.data?.questions ?? [];
  const stores = [...new Set([...(waiting.data?.questions ?? []), ...(answered.data?.questions ?? [])].map((q) => q.marketplace))];
  const list = useMemo(() => all.filter((q) => {
    const kw = f.q.trim().toLocaleLowerCase('tr');
    if (kw && !`${q.productTitle} ${q.text} ${q.customerName}`.toLocaleLowerCase('tr').includes(kw)) return false;
    if (f.store && q.marketplace !== f.store) return false;
    const d = q.createdAt ? q.createdAt.slice(0, 10) : '';
    if (f.from && d && d < f.from) return false;
    if (f.to && d && d > f.to) return false;
    return true;
  }), [all, f]);
  const stats = answerStats(answered.data?.questions ?? []);

  function exportCsv() {
    const head = ['Tarih', 'Mağaza', 'Ürün', 'Müşteri', 'Soru', 'Cevap', 'Cevap tarihi'];
    const esc = (s: string | null | undefined) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const rows = list.map((q) => [fmtDate(q.createdAt), shortName(q.marketplace), q.productTitle, q.customerName, q.text, q.answer ?? '', q.answeredAt ? fmtDate(q.answeredAt) : ''].map(esc).join(';'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + [head.join(';'), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `musteri-sorulari-${tab === 'answered' ? 'cevaplanan' : 'bekleyen'}.csv`;
    a.click();
  }

  const tabs: Array<[Tab, string, number | null]> = [
    ['waiting', 'Cevap Bekleyenler', waiting.data?.questions.length ?? null],
    ['answered', 'Cevaplananlar', answered.data?.questions.length ?? null],
    ['replies', 'Hazır Cevaplarım', replies.data?.replies.length ?? null],
  ];

  return (
    <div className="space-y-4 fade-in max-w-5xl">
      <div className="bg-white rounded-xl border border-slate-200 flex overflow-x-auto scroll-thin">
        {tabs.map(([k, l, n]) => (
          <button key={k} onClick={() => setTab(k)} className={cx('px-4 py-3 text-sm whitespace-nowrap border-b-2 -mb-px', tab === k ? 'border-indigo-600 text-indigo-700 font-semibold' : 'border-transparent text-slate-600 hover:text-slate-900')}>
            {l}{n != null && <span className={cx('ml-1.5 text-xs rounded-full px-1.5 py-0.5', tab === k ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500')}>{n}</span>}
          </button>
        ))}
      </div>

      {tab === 'replies' ? <RepliesEditor data={replies.data?.replies ?? null} onSaved={replies.reload} /> : (
        <>
          {/* İstatistikler (son 2 haftada cevaplanan sorulardan) */}
          <Card className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
            <StatBox icon={<Target className="w-5 h-5 text-emerald-600" />} label="1 saat içinde cevaplama oranı" value={stats.withinHour == null ? '—' : `%${Math.round(stats.withinHour * 100)}`}
              bar={stats.withinHour} />
            <StatBox icon={<Clock className="w-5 h-5 text-slate-500" />} label="Ortalama cevaplama süresi" value={stats.avgMinutes == null ? '—' : formatDuration(stats.avgMinutes)} />
            <StatBox icon={<MessageCircleQuestion className="w-5 h-5 text-indigo-500" />} label="Cevap bekleyen soru" value={String(waiting.data?.questions.length ?? '—')} />
          </Card>
          <p className="text-[11px] text-slate-400 -mt-2">İstatistikler son 2 haftada cevaplanan {stats.counted} sorudan hesaplanır. Memnuniyet skoru pazaryerinin API&apos;sinde verilmediği için gösterilemiyor.</p>

          {/* Filtre */}
          <Card className="p-3 sm:p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block"><span className="block text-[11px] font-medium text-slate-500 mb-1">Ürün adı / anahtar kelime</span>
                <input className={`${inputClass} py-1.5`} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="ör. kırlent, kargo" /></label>
              <label className="block"><span className="block text-[11px] font-medium text-slate-500 mb-1">Mağaza</span>
                <select className={`${inputClass} py-1.5`} value={f.store} onChange={(e) => setF({ ...f, store: e.target.value })}>
                  <option value="">Tüm mağazalar</option>
                  {stores.map((m) => <option key={m} value={m}>{shortName(m)}</option>)}
                </select></label>
              <label className="block"><span className="block text-[11px] font-medium text-slate-500 mb-1">Başlangıç tarihi</span>
                <input type="date" className={`${inputClass} py-1.5`} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
              <label className="block"><span className="block text-[11px] font-medium text-slate-500 mb-1">Bitiş tarihi</span>
                <input type="date" className={`${inputClass} py-1.5`} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className="text-xs text-slate-500">{list.length} soru</span>
              <span className="flex-1" />
              <Button variant="ghost" onClick={() => setF(EMPTY_F)}>Temizle</Button>
              <Button variant="secondary" onClick={exportCsv} disabled={!list.length}><Download className="w-4 h-4" /> Excel ile indir</Button>
            </div>
          </Card>

          {cur.data?.errors.map((e) => (
            <div key={e.marketplace} className="text-sm rounded-xl border border-rose-200 bg-rose-50 text-rose-800 px-4 py-2.5">
              <b>{MARKETPLACE_META[e.marketplace].label}</b> soruları alınamadı: {e.message}
            </div>
          ))}
          {!!cur.data?.unsupported.length && (
            <p className="text-xs text-slate-500">Soru-cevap şimdilik yalnızca Trendyol&apos;da var. {cur.data.unsupported.map((m) => shortName(m)).join(', ')} için soruları o pazaryerinin panelinden cevaplayın.</p>
          )}

          {cur.loading ? <PageLoader /> : cur.error || !cur.data ? <ErrorBox error={cur.error ?? ''} onRetry={cur.reload} /> : !list.length ? (
            <Card><Empty>{all.length ? 'Filtreye uyan soru yok.' : tab === 'answered' ? 'Son iki haftada cevaplanan soru yok.' : 'Tüm soruları cevapladınız! 👍'}</Empty></Card>
          ) : (
            <div className="space-y-3">
              {list.map((q) => <QuestionCard key={`${q.marketplace}-${q.id}`} q={q} replies={replies.data?.replies ?? []} onDone={() => { waiting.reload(); answered.reload(); }} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatBox({ icon, label, value, bar }: { icon: React.ReactNode; label: string; value: string; bar?: number | null }) {
  return (
    <div className="p-4 flex items-center gap-3">
      <span className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-xs text-slate-500">{label}</div>
        <div className="text-lg font-bold tabular-nums">{value}</div>
        {bar != null && <div className="h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${Math.round(bar * 100)}%` }} /></div>}
      </div>
    </div>
  );
}

function QuestionCard({ q, replies, onDone }: { q: Q; replies: Reply[]; onDone: () => void }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try {
      const r = await api<{ message: string }>('/api/questions', { method: 'POST', body: { marketplace: q.marketplace, id: q.id, text } });
      toast(r.message);
      setText('');
      onDone();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  }
  return (
    <Card className="p-4 flex gap-3 sm:gap-4">
      <ProductImage src={q.imageUrl} px={200} className="w-16 h-20 sm:w-20 sm:h-28 rounded-lg border border-slate-200 shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <MarketplaceBadge name={q.marketplace} size="xs" />
          <span>{q.customerName}</span>
          <span>· {fmtDate(q.createdAt)}</span>
        </div>
        {q.productUrl ? <a href={q.productUrl} target="_blank" rel="noreferrer" className="block text-xs text-slate-500 hover:underline truncate">{q.productTitle}</a>
          : <div className="text-xs text-slate-500 truncate">{q.productTitle}</div>}
        <div className="flex gap-2 text-sm text-slate-900"><MessageCircleQuestion className="w-4 h-4 mt-0.5 text-indigo-500 shrink-0" />{q.text}</div>
        {q.answered ? (
          <div className="text-sm bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 text-emerald-900">
            <b className="text-xs block text-emerald-700 mb-0.5">Cevabınız{q.answeredAt ? ` · ${fmtDate(q.answeredAt)}` : ''}</b>{q.answer}
          </div>
        ) : (
          <div className="space-y-2">
            {replies.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400 inline-flex items-center gap-1"><Zap className="w-3 h-3" />Hazır cevap:</span>
                {replies.map((r) => (
                  <button key={r.id} onClick={() => setText((t) => (t.trim() ? `${t.trim()} ${r.text}` : r.text))} title={r.text}
                    className="text-xs rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700 px-2.5 py-1 hover:bg-indigo-100">{r.title}</button>
                ))}
              </div>
            )}
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} placeholder="Cevabınızı yazın (en az 10 karakter)…"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">{text.trim().length}/2000</span>
              <Button loading={busy} onClick={send} disabled={text.trim().length < 10}><Send className="w-4 h-4" /> Cevapla</Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

/** Hazır cevaplar: ekle, düzenle, sil (mağazaya özel) */
function RepliesEditor({ data, onSaved }: { data: Reply[] | null; onSaved: () => void }) {
  const toast = useToast();
  const [edit, setEdit] = useState<Reply | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) return <PageLoader />;
  async function save(list: Reply[], msg: string) {
    setBusy(true);
    try {
      await api('/api/questions/replies', { method: 'PUT', body: { replies: list } });
      toast(msg); setEdit(null); onSaved();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  }
  function submit() {
    if (!edit) return;
    if (!edit.title.trim() || edit.text.trim().length < 10) { toast('Başlık yazın ve cevap en az 10 karakter olsun.', 'err'); return; }
    const exists = data!.some((r) => r.id === edit.id);
    void save(exists ? data!.map((r) => (r.id === edit.id ? edit : r)) : [...data!, edit], exists ? 'Hazır cevap güncellendi.' : 'Hazır cevap eklendi.');
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Sık gelen sorular için cevabınızı bir kez yazın; soruları cevaplarken tek dokunuşla eklenir. Cevaplar yalnızca bu mağazada görünür.</p>
      {edit ? (
        <Card className="p-4 space-y-3">
          <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Başlık (düğmede görünür)</span>
            <input className={inputClass} maxLength={60} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="ör. Kargo süresi" /></label>
          <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Cevap</span>
            <textarea className={`${inputClass} min-h-[90px]`} maxLength={2000} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })}
              placeholder="ör. Merhaba, siparişiniz 1 iş günü içinde kargoya verilir. İyi günler dileriz." /></label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEdit(null)}>Vazgeç</Button>
            <Button loading={busy} onClick={submit}>Kaydet</Button>
          </div>
        </Card>
      ) : (
        <Button onClick={() => setEdit({ id: crypto.randomUUID(), title: '', text: '' })}><Plus className="w-4 h-4" /> Hazır cevap ekle</Button>
      )}
      {!data.length && !edit && <Card><Empty>Henüz hazır cevabınız yok.</Empty></Card>}
      {data.map((r) => (
        <Card key={r.id} className="p-4 flex gap-3">
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm">{r.title}</div>
            <div className="text-sm text-slate-600 mt-0.5 whitespace-pre-wrap">{r.text}</div>
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <button onClick={() => setEdit(r)} className="p-2 rounded-md text-slate-500 hover:bg-slate-100" aria-label="Düzenle"><Pencil className="w-4 h-4" /></button>
            <button onClick={() => window.confirm(`"${r.title}" silinsin mi?`) && save(data.filter((x) => x.id !== r.id), 'Hazır cevap silindi.')} className="p-2 rounded-md text-rose-500 hover:bg-rose-50" aria-label="Sil"><Trash2 className="w-4 h-4" /></button>
          </div>
        </Card>
      ))}
    </div>
  );
}
