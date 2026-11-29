import { handle, HttpError, readJson } from '@/lib/api';
import { audit } from '@/lib/audit';
import { currentStoreId } from '@/lib/tenant';
import { loadAdapters } from '@/lib/sync/engine';
import { isMarketplace, MARKETPLACE_META, type MarketplaceName } from '@/lib/marketplaces/meta';
import type { CustomerQuestion } from '@/lib/marketplaces/types';

export const dynamic = 'force-dynamic';

type Result = {
  questions: Array<CustomerQuestion & { marketplace: MarketplaceName }>;
  /** Bağlı ama soru-cevap desteği olmayan pazaryerleri */
  unsupported: MarketplaceName[];
  errors: Array<{ marketplace: MarketplaceName; message: string }>;
};

// Pazaryerine her sayfa açılışında gitmemek için kısa önbellek (mağaza + cevaplı/cevapsız başına)
const cache = new Map<string, { at: number; data: Result }>();
const TTL = 90_000;

async function collect(answered: boolean): Promise<Result> {
  const key = `${currentStoreId()}:${answered}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const out: Result = { questions: [], unsupported: [], errors: [] };
  const adapters = [...(await loadAdapters()).entries()].filter(([, v]) => v.adapter);
  await Promise.all(adapters.map(async ([mp, { adapter }]) => {
    if (!adapter!.fetchQuestions) { out.unsupported.push(mp); return; }
    try {
      for (const q of await adapter!.fetchQuestions({ answered })) out.questions.push({ ...q, marketplace: mp });
    } catch (e) {
      out.errors.push({ marketplace: mp, message: (e as Error).message.slice(0, 300) });
    }
  }));
  out.questions.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  cache.set(key, { at: Date.now(), data: out });
  return out;
}

/** GET ?answered=1 cevaplananlar; ?count=1 yalnızca bekleyen soru sayısı (ana sayfa) */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const r = await collect(sp.get('answered') === '1');
  if (sp.get('count') === '1') return { waiting: r.questions.length, errors: r.errors.length };
  return r;
});

/** Soruyu pazaryerinde cevapla */
export const POST = handle(async (req: Request) => {
  const b = await readJson<{ marketplace?: string; id?: string; text?: string }>(req);
  if (!isMarketplace(b.marketplace) || !b.id) throw new HttpError(400, 'Geçersiz soru.');
  const text = (b.text ?? '').trim();
  if (text.length < 10) throw new HttpError(400, 'Cevap en az 10 karakter olmalı.');
  if (text.length > 2000) throw new HttpError(400, 'Cevap en fazla 2000 karakter olabilir.');
  const adapter = (await loadAdapters()).get(b.marketplace)?.adapter;
  if (!adapter) throw new HttpError(400, `${MARKETPLACE_META[b.marketplace].label} bağlı değil.`);
  if (!adapter.answerQuestion) throw new HttpError(400, `${MARKETPLACE_META[b.marketplace].label} soru cevaplamayı desteklemiyor.`);
  const r = await adapter.answerQuestion(b.id, text);
  if (!r.ok) throw new HttpError(502, `Cevap gönderilemedi: ${r.message}`);
  for (const k of [...cache.keys()]) if (k.startsWith(`${currentStoreId()}:`)) cache.delete(k);
  await audit('Müşteri sorusu cevaplandı', `${MARKETPLACE_META[b.marketplace].label} #${b.id}`);
  return { ok: true, message: r.message };
});
