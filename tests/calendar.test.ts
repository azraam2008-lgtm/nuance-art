import assert from 'node:assert/strict';
import { eventsByDay, monthGrid, nthWeekday, specialDays, upcoming } from '../src/lib/calendar/special-days';

assert.equal(nthWeekday(2026, 5, 0, 2), '2026-05-10', 'Anneler Günü 2026');
assert.equal(nthWeekday(2026, 6, 0, 3), '2026-06-21', 'Babalar Günü 2026');
const bf = specialDays(2026).find((e) => e.title.startsWith('Black Friday'))!;
assert.equal(bf.date, '2026-11-27', 'Black Friday 2026');
assert.equal(specialDays(2025).find((e) => e.title.startsWith('Black Friday'))!.date, '2025-11-28');

// Kurban Bayramı 4 gün yayılır
const may = eventsByDay(2026, 5);
assert.ok(may['2026-05-27']?.some((e) => e.title === 'Kurban Bayramı'));
assert.ok(may['2026-05-30']?.some((e) => e.title === 'Kurban Bayramı'));
assert.ok(!may['2026-05-31']?.some((e) => e.title === 'Kurban Bayramı'));

// Aralık 2026: 1 Aralık salı → 1 boş hücre, 7'nin katı
const g = monthGrid(2026, 12);
assert.equal(g[0], null);
assert.equal(g[1], '2026-12-01');
assert.equal(g.length % 7, 0);

const up = upcoming('2026-12-04', 3);
assert.equal(up[0].title, 'Yılbaşı gecesi');
assert.equal(up[0].inDays, 27);
assert.equal(up[1].date, '2027-01-01');
console.log('calendar.test.ts: tüm kontroller geçti');
