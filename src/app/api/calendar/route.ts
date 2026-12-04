import { handle, HttpError, istanbulDate, readJson } from '@/lib/api';
import { db, must } from '@/lib/supabase/server';
import { OPEN_STATUSES } from '@/lib/marketplaces/meta';

export const dynamic = 'force-dynamic';

interface CalendarNote { id: string; date: string; text: string }
const KEY = 'calendar_notes';
const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const istDay = (iso: string) => new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(0, 10);

/**
 * Satış takvimi verisi: ?month=YYYY-MM
 * - deadlines: o ay, kargoya teslim son günü gelen açık (kargolanmamış) siparişlerin gün gün sayısı
 * - notes: kullanıcının kendi notları (kampanya başlangıcı vb.; app_settings, şema değişikliği yok)
 */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const today = istanbulDate();
  const month = /^\d{4}-\d{2}$/.test(sp.get('month') ?? '') ? sp.get('month')! : today.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${month}-01T00:00:00+03:00`;
  const to = `${month}-${String(last).padStart(2, '0')}T23:59:59.999+03:00`;

  const deadlines: Record<string, number> = {};
  for (let off = 0; off < 20_000; off += 1000) {
    const page = must(await db().from('orders').select('id, order_costs!inner(deadline)')
      .in('status', OPEN_STATUSES).is('shipped_at', null)
      .gte('order_costs.deadline', from).lte('order_costs.deadline', to)
      .order('id').range(off, off + 999)) as unknown as Array<{ order_costs: { deadline: string } | Array<{ deadline: string }> }>;
    for (const r of page) {
      const dl = (Array.isArray(r.order_costs) ? r.order_costs[0] : r.order_costs)?.deadline;
      if (dl) { const d = istDay(dl); deadlines[d] = (deadlines[d] ?? 0) + 1; }
    }
    if (page.length < 1000) break;
  }

  const { data } = await db().from('app_settings').select('value').eq('key', KEY).maybeSingle();
  const notes = (Array.isArray(data?.value) ? data!.value : []) as CalendarNote[];
  return { month, today, deadlines, notes };
});

/** Notların tamamını kaydeder (ekle / sil aynı uçtan) */
export const PUT = handle(async (req: Request) => {
  const b = await readJson<{ notes?: CalendarNote[] }>(req);
  if (!Array.isArray(b.notes)) throw new HttpError(400, 'Geçersiz liste.');
  if (b.notes.length > 500) throw new HttpError(400, 'En fazla 500 not kaydedilebilir.');
  const notes = b.notes.map((n) => ({
    id: String(n.id || crypto.randomUUID()).slice(0, 40),
    date: isDay(n.date) ? n.date : '',
    text: String(n.text ?? '').trim().slice(0, 200),
  })).filter((n) => n.date && n.text).sort((a, b) => a.date.localeCompare(b.date));
  must(await db().from('app_settings').upsert({ key: KEY, value: notes, updated_at: new Date().toISOString() }).select('key'));
  return { notes };
});
