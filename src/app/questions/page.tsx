'use client';
import { useState } from 'react';
import { MessageCircleQuestion, Send } from 'lucide-react';
import { api, useLiveData, useToast } from '@/components/live';
import { Button, Card, Empty, ErrorBox, MarketplaceBadge, PageLoader, ProductImage, cx, fmtDate } from '@/components/ui';
import { MARKETPLACE_META, type MarketplaceName } from '@/lib/marketplaces/meta';

interface Q {
  marketplace: MarketplaceName; id: string; text: string; customerName: string; productTitle: string;
  imageUrl: string | null; productUrl: string | null; createdAt: string | null; answered: boolean; answer: string | null;
}
interface Res { questions: Q[]; unsupported: MarketplaceName[]; errors: Array<{ marketplace: MarketplaceName; message: string }> }

/** Müşterilerin ürün soruları: pazaryerinden çekilir, buradan cevaplanır */
export default function QuestionsPage() {
  const [answered, setAnswered] = useState(false);
  const { data, error, loading, reload } = useLiveData<Res>(`/api/questions${answered ? '?answered=1' : ''}`);
  return (
    <div className="space-y-4 fade-in max-w-4xl">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 text-sm">
          {[[false, 'Cevap bekleyenler'], [true, 'Cevaplananlar (son 2 hafta)']].map(([v, l]) => (
            <button key={String(v)} onClick={() => setAnswered(v as boolean)} className={cx('px-3 py-1.5 rounded-md', answered === v && 'bg-indigo-600 text-white')}>{l as string}</button>
          ))}
        </div>
        {data && !answered && <span className="text-sm text-slate-500">{data.questions.length} soru</span>}
      </div>

      {data?.errors.map((e) => (
        <div key={e.marketplace} className="text-sm rounded-xl border border-rose-200 bg-rose-50 text-rose-800 px-4 py-2.5">
          <b>{MARKETPLACE_META[e.marketplace].label}</b> soruları alınamadı: {e.message}
        </div>
      ))}
      {!!data?.unsupported.length && (
        <p className="text-xs text-slate-500">
          Soru-cevap şimdilik yalnızca Trendyol'da var. {data.unsupported.map((m) => MARKETPLACE_META[m].label).join(', ')} için sorularınızı o pazaryerinin panelinden cevaplayın.
        </p>
      )}

      {loading ? <PageLoader /> : error || !data ? <ErrorBox error={error ?? ''} onRetry={reload} /> : !data.questions.length ? (
        <Card><Empty>{answered ? 'Son iki haftada cevaplanan soru yok.' : 'Cevap bekleyen soru yok. 👍'}</Empty></Card>
      ) : (
        <div className="space-y-3">
          {data.questions.map((q) => <QuestionCard key={`${q.marketplace}-${q.id}`} q={q} onDone={reload} />)}
        </div>
      )}
    </div>
  );
}

function QuestionCard({ q, onDone }: { q: Q; onDone: () => void }) {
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
          <div className="text-sm bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 text-emerald-900"><b className="text-xs block text-emerald-700 mb-0.5">Cevabınız</b>{q.answer}</div>
        ) : (
          <div className="space-y-2">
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
