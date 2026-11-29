import { handle, HttpError, readJson } from '@/lib/api';
import { db, must } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface QuickReply { id: string; title: string; text: string }
const KEY = 'quick_replies';

/** Hazır cevaplarım: sık sorulan sorulara kayıtlı cevaplar (mağazaya özel, app_settings) */
export const GET = handle(async () => {
  const { data } = await db().from('app_settings').select('value').eq('key', KEY).maybeSingle();
  return { replies: (Array.isArray(data?.value) ? data!.value : []) as QuickReply[] };
});

/** Listeyi bütünüyle kaydeder (ekle / düzenle / sil aynı uçtan) */
export const PUT = handle(async (req: Request) => {
  const b = await readJson<{ replies?: QuickReply[] }>(req);
  if (!Array.isArray(b.replies)) throw new HttpError(400, 'Geçersiz liste.');
  if (b.replies.length > 100) throw new HttpError(400, 'En fazla 100 hazır cevap kaydedilebilir.');
  const replies = b.replies.map((r) => ({
    id: String(r.id || crypto.randomUUID()).slice(0, 40),
    title: String(r.title ?? '').trim().slice(0, 60),
    text: String(r.text ?? '').trim().slice(0, 2000),
  })).filter((r) => r.title && r.text);
  must(await db().from('app_settings').upsert({ key: KEY, value: replies, updated_at: new Date().toISOString() }).select('key'));
  return { replies };
});
