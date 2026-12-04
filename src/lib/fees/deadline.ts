// Kargoya teslim son tarihi: pazaryeri bildiriyorsa onun değeri (saf TypeScript, test edilebilir)
import { parseMarketDate } from '../marketplaces/http';
import { baseOf } from '../marketplaces/meta';

/**
 * Pazaryerinin kendi bildirdiği kargoya teslim son tarihi (Trendyol: agreedDeliveryDate, Türkiye saatiyle milisaniye).
 * Sipariş tarihinden önce ya da 30 günden sonra çıkan değerler güvenilmez sayılır ve tahmine dönülür.
 */
export function marketplaceDeadlineOf(o: { marketplace_name: string; order_date: string; dl1?: string | null; dl2?: string | null; dl3?: string | null; dl4?: string | null; dl5?: string | null }): string | null {
  const v = [o.dl1, o.dl2, o.dl3, o.dl4, o.dl5].find((x) => x != null && String(x).trim() !== '');
  if (v == null) return null;
  let iso: string;
  try { iso = parseMarketDate(v, { localEpoch: baseOf(o.marketplace_name) === 'trendyol', fallback: NaN }); } catch { return null; } // okunamayan değer
  const t = Date.parse(iso);
  const od = Date.parse(o.order_date);
  if (!Number.isFinite(t) || t < od || t - od > 30 * 86_400_000) return null;
  return iso;
}

