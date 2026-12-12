// Kargoya teslim son tarihi: pazaryeri bildiriyorsa onun değeri (saf TypeScript, test edilebilir)
import { parseMarketDate } from '../marketplaces/http';
import { baseOf } from '../marketplaces/meta';

const DAY = 86_400_000;
const TR = 3 * 3600_000;

/**
 * Trendyol son tarih milisaniyesi. Trendyol'un örneklerinde agreedDeliveryDate gerçek UTC'dir ve
 * Türkiye saatiyle günün sonunu gösterir (…20:59:59Z = 23:59:59 TR). Sipariş tarihindeki gibi
 * "Türkiye saati UTC gibi yazılmış" biçimde gelirse (…23:59:59Z) 3 saat geri alınır.
 */
export function trendyolDeadlineMs(n: number): number {
  const tod = ((n % DAY) + DAY) % DAY;
  const endOfDayAsUtc = tod >= DAY - 60_000; // 23:59:00–23:59:59.999 UTC
  return endOfDayAsUtc ? n - TR : n;
}

/**
 * Pazaryerinin kendi bildirdiği kargoya teslim son tarihi (Trendyol: agreedDeliveryDate, Türkiye saatiyle milisaniye).
 * Sipariş tarihinden önce ya da 30 günden sonra çıkan değerler güvenilmez sayılır ve tahmine dönülür.
 */
export type DeadlineFields = { marketplace_name: string; order_date: string; dl0?: string | null; dl1?: string | null; dl2?: string | null; dl3?: string | null; dl4?: string | null; dl5?: string | null };
/** Sorgularda kullanılan JSON yolları (dl0: Trendyol'da süre uzatıldıysa yeni tarih) */
export const DEADLINE_SELECT = 'dl0:raw->>extendedAgreedDeliveryDate, dl1:raw->>agreedDeliveryDate, dl2:raw->>shipmentDeadline, dl3:raw->>cargoDeadline, dl4:raw->>dueDate, dl5:raw->>lastShipmentDate';

export function marketplaceDeadlineOf(o: DeadlineFields): string | null {
  const v = [o.dl0, o.dl1, o.dl2, o.dl3, o.dl4, o.dl5].find((x) => x != null && String(x).trim() !== '' && String(x) !== '0');
  if (v == null) return null;
  let iso: string;
  try {
    if (baseOf(o.marketplace_name) === 'trendyol' && /^\d{12,13}$/.test(String(v))) iso = new Date(trendyolDeadlineMs(Number(v))).toISOString();
    else iso = parseMarketDate(v, { fallback: NaN });
  } catch { return null; } // okunamayan değer
  const t = Date.parse(iso);
  const od = Date.parse(o.order_date);
  if (!Number.isFinite(t) || t < od || t - od > 30 * 86_400_000) return null;
  return iso;
}

