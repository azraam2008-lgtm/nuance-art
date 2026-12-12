// Satış takvimi: Türkiye'de e-ticarette önemli günler. Sabit liste (API yok, yapay zekâ yok).
// Dini bayramlar ay takvimine göre değişir; yıllara göre elle yazıldı (Diyanet takvimi). 2027 ve sonrası tahminidir (±1 gün).

export type EventKind = 'shopping' | 'holiday' | 'religious';
export interface SpecialDay { date: string; title: string; kind: EventKind; tip?: string; days?: number; approx?: boolean }

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Ayın n. haftanın günü (weekday: 0=Pazar … 6=Cumartesi) */
export function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const day = 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
  return ymd(year, month, day);
}

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

// Ramazan başlangıcı, Ramazan Bayramı (1. gün), Kurban Bayramı (1. gün)
const LUNAR: Record<number, { ramadan: string; fitr: string; adha: string; approx?: boolean }> = {
  2025: { ramadan: '2025-03-01', fitr: '2025-03-30', adha: '2025-06-06' },
  2026: { ramadan: '2026-02-19', fitr: '2026-03-20', adha: '2026-05-27' },
  2027: { ramadan: '2027-02-08', fitr: '2027-03-09', adha: '2027-05-16', approx: true },
  2028: { ramadan: '2028-01-28', fitr: '2028-02-26', adha: '2028-05-05', approx: true },
  2029: { ramadan: '2029-01-16', fitr: '2029-02-14', adha: '2029-04-24', approx: true },
};

const SHIP_TIP = 'Bayram öncesi kargo yoğunlaşır; siparişleri erken kargolayın, stokları önceden hazırlayın.';

export function specialDays(year: number): SpecialDay[] {
  // Black Friday: Kasım'ın 4. perşembesinden sonraki cuma
  const thanksgiving = nthWeekday(year, 11, 4, 4);
  const blackFriday = addDays(thanksgiving, 1);
  const list: SpecialDay[] = [
    { date: ymd(year, 1, 1), title: 'Yılbaşı', kind: 'holiday' },
    { date: ymd(year, 2, 14), title: 'Sevgililer Günü', kind: 'shopping', tip: 'Hediye talebi 1-2 hafta önce başlar; kargo süresini hesaba katın.' },
    { date: ymd(year, 3, 8), title: 'Dünya Kadınlar Günü', kind: 'shopping' },
    { date: ymd(year, 4, 23), title: 'Ulusal Egemenlik ve Çocuk Bayramı', kind: 'holiday' },
    { date: ymd(year, 5, 1), title: 'Emek ve Dayanışma Günü', kind: 'holiday' },
    { date: nthWeekday(year, 5, 0, 2), title: 'Anneler Günü', kind: 'shopping', tip: 'Yılın en güçlü hediye dönemlerinden; ev tekstili ve el yapımı ürünlerde talep artar.' },
    { date: ymd(year, 5, 19), title: 'Atatürk\'ü Anma, Gençlik ve Spor Bayramı', kind: 'holiday' },
    { date: nthWeekday(year, 6, 0, 3), title: 'Babalar Günü', kind: 'shopping' },
    { date: ymd(year, 7, 15), title: 'Demokrasi ve Millî Birlik Günü', kind: 'holiday' },
    { date: ymd(year, 8, 30), title: 'Zafer Bayramı', kind: 'holiday' },
    { date: ymd(year, 9, 1), title: 'Okula dönüş dönemi', kind: 'shopping', days: 14 },
    { date: ymd(year, 10, 29), title: 'Cumhuriyet Bayramı', kind: 'holiday' },
    { date: ymd(year, 11, 11), title: '11.11 indirim günü', kind: 'shopping', tip: 'Pazaryerleri büyük kampanya yapar; katılım koşullarını satıcı panelinden kontrol edin.' },
    { date: ymd(year, 11, 24), title: 'Öğretmenler Günü', kind: 'shopping' },
    { date: blackFriday, title: 'Black Friday (Efsane Cuma)', kind: 'shopping', tip: 'Kasım boyunca kampanyalar sürer; stok ve kargo kapasitesini önceden planlayın.' },
    { date: addDays(blackFriday, 3), title: 'Cyber Monday', kind: 'shopping' },
    { date: ymd(year, 12, 31), title: 'Yılbaşı gecesi', kind: 'shopping', tip: 'Yılbaşı hediyeleri için son kargo tarihini mağazanızda duyurun.' },
  ];
  const l = LUNAR[year];
  if (l) {
    list.push(
      { date: l.ramadan, title: 'Ramazan başlangıcı', kind: 'religious', approx: l.approx },
      { date: l.fitr, title: 'Ramazan Bayramı', kind: 'religious', days: 3, approx: l.approx, tip: SHIP_TIP },
      { date: l.adha, title: 'Kurban Bayramı', kind: 'religious', days: 4, approx: l.approx, tip: SHIP_TIP },
    );
  }
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

/** Verilen ayda görünen günler (çok günlü etkinlikler her güne yayılır) → { 'YYYY-MM-DD': SpecialDay[] } */
export function eventsByDay(year: number, month: number): Record<string, SpecialDay[]> {
  const prefix = `${year}-${pad(month)}`;
  const out: Record<string, SpecialDay[]> = {};
  for (const y of [year - 1, year]) {
    for (const e of specialDays(y)) {
      for (let i = 0; i < (e.days ?? 1); i++) {
        const d = addDays(e.date, i);
        if (d.startsWith(prefix)) (out[d] ??= []).push(e);
      }
    }
  }
  return out;
}

/** Bugünden itibaren en yakın etkinlikler */
export function upcoming(today: string, limit = 6, horizonDays = 120): Array<SpecialDay & { inDays: number }> {
  const y = Number(today.slice(0, 4));
  const end = addDays(today, horizonDays);
  return [...specialDays(y), ...specialDays(y + 1)]
    .filter((e) => addDays(e.date, (e.days ?? 1) - 1) >= today && e.date <= end)
    .map((e) => ({ ...e, inDays: Math.round((Date.parse(e.date) - Date.parse(today)) / 86_400_000) }))
    .slice(0, limit);
}

/** Pazartesi ile başlayan takvim ızgarası: null = ay dışı boşluk */
export function monthGrid(year: number, month: number): Array<string | null> {
  const first = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<string | null> = Array(first).fill(null);
  for (let d = 1; d <= days; d++) cells.push(ymd(year, month, d));
  while (cells.length % 7) cells.push(null);
  return cells;
}
