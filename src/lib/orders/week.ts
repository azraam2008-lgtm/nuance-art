// "Teslim edilen" sekmesi her pazartesi sıfırlanır: varsayılan olarak yalnızca bu hafta teslim edilenler görünür.
// Hafta Türkiye saatiyle pazartesi 00:00'da başlar (Türkiye yaz saati uygulamaz, sabit +03:00).

/** Verilen anın içinde bulunduğu haftanın pazartesi 00:00'ı (Türkiye saati), ISO metni */
export function weekStartIso(now: Date = new Date()): string {
  const tr = new Date(now.getTime() + 3 * 3600_000); // Türkiye duvar saati (UTC alanlarında)
  const daysSinceMonday = (tr.getUTCDay() + 6) % 7; // pazartesi = 0 … pazar = 6
  const monday = Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), tr.getUTCDate() - daysSinceMonday) - 3 * 3600_000;
  return new Date(monday).toISOString();
}
