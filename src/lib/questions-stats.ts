// Müşteri sorusu cevaplama istatistikleri (saf TypeScript; tarayıcı ve testte kullanılır)

export interface AnsweredQ { createdAt: string | null; answeredAt?: string | null }

/** 1 saat içinde cevaplanan oranı (0–1) ve ortalama cevaplama süresi (dakika); tarihi olmayanlar sayılmaz */
export function answerStats(list: AnsweredQ[]): { withinHour: number | null; avgMinutes: number | null; counted: number } {
  const mins = list
    .filter((q) => q.createdAt && q.answeredAt)
    .map((q) => (Date.parse(q.answeredAt!) - Date.parse(q.createdAt!)) / 60_000)
    .filter((m) => Number.isFinite(m) && m >= 0);
  if (!mins.length) return { withinHour: null, avgMinutes: null, counted: 0 };
  return {
    withinHour: mins.filter((m) => m <= 60).length / mins.length,
    avgMinutes: Math.round(mins.reduce((a, b) => a + b, 0) / mins.length),
    counted: mins.length,
  };
}

/** "45 dk", "3 sa 10 dk", "2 gün 4 sa" */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} dk`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} sa${min % 60 ? ` ${min % 60} dk` : ''}`;
  return `${Math.floor(h / 24)} gün${h % 24 ? ` ${h % 24} sa` : ''}`;
}
