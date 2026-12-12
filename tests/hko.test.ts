// Сверка перевода дат с таблицами Гонконгской обсерватории (HKO) день за днём.
// Фикстура строится scripts/build-hko-fixture.mjs из T{год}e.txt.
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/hko-month-starts.json';
import { addDays, cmp, parseISO, type YMD } from '../src/core/dates';
import { toLunar } from '../src/core/lunar';

const starts = fixture.starts.map((s) => ({ ...s, ymd: parseISO(s.date)! }));

describe('lunar-javascript совпадает с HKO', () => {
  it('китайский Новый год 2026–2029', () => {
    const cny: Record<number, string> = {};
    for (const s of starts) if (s.month === 1 && !s.leap) cny[s.ymd.y] = s.date;
    expect([cny[2026], cny[2027], cny[2028], cny[2029]]).toEqual(['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13']);
    for (const y of [2026, 2027, 2028, 2029]) expect(toLunar(parseISO(cny[y])!)).toMatchObject({ year: y, month: 1, day: 1, leap: false });
  });

  it('все високосные месяцы 2026–2029', () => {
    const leaps = starts.filter((s) => s.leap && s.ymd.y >= 2026 && s.ymd.y <= 2029);
    expect(leaps.map((s) => [s.date, s.month])).toEqual([['2028-06-23', 5]]);
    expect(toLunar(leaps[0].ymd)).toMatchObject({ year: 2028, month: 5, leap: true, day: 1, monthDays: 29 });
  });

  it(`каждый день ${fixture.years[0]}–${fixture.years[1]}`, () => {
    const last = parseISO(fixture.lastDate)!;
    let checked = 0;
    const bad: string[] = [];
    for (let i = 0; i < starts.length; i++) {
      const end: YMD = i + 1 < starts.length ? starts[i + 1].ymd : addDays(last, 1);
      for (let d = starts[i].ymd, k = 1; cmp(d, end) < 0; d = addDays(d, 1), k++) {
        const l = toLunar(d);
        checked++;
        if (l.month !== starts[i].month || l.leap !== starts[i].leap || l.day !== k) bad.push(`${d.y}-${d.m}-${d.d}`);
      }
    }
    expect(bad).toEqual([]);
    expect(checked).toBeGreaterThan(26000);
  }, 120_000);
});
