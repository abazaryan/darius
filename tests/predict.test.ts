// Все даты рождения в тестах вымышленные.
import { describe, expect, it } from 'vitest';
import { lookup } from '../src/core/chart';
import { ymd } from '../src/core/dates';
import { tableMonth, toLunar } from '../src/core/lunar';
import { fit, periods, predict } from '../src/core/predict';

describe('случай 1: рождение до китайского Нового года своего года', () => {
  // HKO T1990e.txt: «1990/01/27 1st Lunar Month» — Новый год 1990 наступил 27.01.1990.
  const birth = ymd(1990, 1, 20);
  it('20.01.1990 — ещё лунный 1989 год', () => {
    expect(toLunar(birth).year).toBe(1989);
    expect(toLunar(ymd(1990, 1, 26)).year).toBe(1989);
    expect(toLunar(ymd(1990, 1, 27))).toMatchObject({ year: 1990, month: 1, day: 1, leap: false });
  });
  it('A и B различаются', () => {
    const p = predict(birth, ymd(2027, 3, 10)); // лунный 2027, 2-й месяц
    expect(p.lunarYear).toBe(2027);
    expect(p.ageA).toBe(2027 - 1989 + 1); // 39
    expect(p.ageB).toBe(2027 - 1990 + 1); // 38
    expect(p.diverge).toBe(true);
  });
});

describe('случай 2: зачатие в январе до китайского Нового года', () => {
  it('A и B различаются', () => {
    // Новый год 2027 — 6.02.2027 (HKO). 20.01.2027 — 12-й месяц лунного 2026 года.
    const p = predict(ymd(1995, 6, 15), ymd(2027, 1, 20));
    expect(p).toMatchObject({ lunarYear: 2026, lunarMonth: 12, leap: false, tableMonth: 12 });
    expect(p.ageA).toBe(32);
    expect(p.ageB).toBe(33);
    expect(p.resultA).toBe(lookup(32, 12));
    expect(p.resultB).toBe(lookup(33, 12));
    expect(p.diverge).toBe(true);
  });
});

describe('случай 3: рождение и зачатие после Нового года', () => {
  it('A и B совпадают', () => {
    const p = predict(ymd(1993, 5, 10), ymd(2027, 4, 15));
    expect(p.ageA).toBe(35);
    expect(p.ageB).toBe(35);
    expect(p.resultA).toBe(p.resultB);
    expect(p.diverge).toBe(false);
  });
});

describe('случай 4: високосный 5-й месяц 2028 года (HKO: начало 23.06.2028, 29 дней)', () => {
  const birth = ymd(1994, 8, 1);
  it('дни 1–15 считаются 5-м месяцем', () => {
    for (const d of [ymd(2028, 6, 23), ymd(2028, 7, 7)]) {
      const p = predict(birth, d);
      expect(p).toMatchObject({ lunarMonth: 5, leap: true, tableMonth: 5 });
    }
    expect(predict(birth, ymd(2028, 7, 7)).lunarDay).toBe(15);
  });
  it('дни 16–конец считаются 6-м месяцем', () => {
    for (const d of [ymd(2028, 7, 8), ymd(2028, 7, 21)]) {
      const p = predict(birth, d);
      expect(p).toMatchObject({ lunarMonth: 5, leap: true, tableMonth: 6 });
    }
    expect(predict(birth, ymd(2028, 7, 8)).lunarDay).toBe(16);
    expect(toLunar(ymd(2028, 7, 22))).toMatchObject({ month: 6, leap: false, day: 1 });
  });
  it('результат берётся из соответствующего столбца', () => {
    const a = predict(birth, ymd(2028, 7, 7));
    const b = predict(birth, ymd(2028, 7, 8));
    expect(a.resultA).toBe(lookup(a.ageA, 5));
    expect(b.resultA).toBe(lookup(b.ageA, 6));
  });
  it('правило: после високосного 12-го идёт 1-й', () => {
    expect(tableMonth({ month: 12, leap: true, day: 16 })).toBe(1);
    expect(tableMonth({ month: 12, leap: true, day: 15 })).toBe(12);
    expect(tableMonth({ month: 7, leap: false, day: 30 })).toBe(7);
  });
});

describe('случай 5: возраст вне таблицы', () => {
  it('17 лет — вне таблицы', () => {
    const p = predict(ymd(2010, 3, 1), ymd(2026, 5, 1));
    expect(p.ageA).toBe(17);
    expect(p.ageB).toBe(17);
    expect(p.resultA).toBeNull();
    expect(p.resultB).toBeNull();
  });
  it('46 лет — вне таблицы', () => {
    const p = predict(ymd(1981, 3, 1), ymd(2026, 5, 1));
    expect(p.ageA).toBe(46);
    expect(p.resultA).toBeNull();
  });
  it('граница 18 и 45 — в таблице', () => {
    expect(lookup(18, 1)).not.toBeNull();
    expect(lookup(45, 12)).not.toBeNull();
    expect(lookup(17, 1)).toBeNull();
    expect(lookup(46, 1)).toBeNull();
  });
});

describe('список периодов', () => {
  const birth = ymd(1994, 8, 1);
  const list = periods(ymd(2026, 12, 12), birth, 24);
  it('начинается с текущего лунного месяца и отмечает его', () => {
    expect(list[0]).toMatchObject({ start: ymd(2026, 12, 9), end: ymd(2027, 1, 7), lunarMonth: 11, current: true });
    expect(list.filter((p) => p.current)).toHaveLength(1);
  });
  it('периоды идут подряд без дыр', () => {
    for (let i = 1; i < list.length; i++) {
      const prev = new Date(Date.UTC(list[i - 1].end.y, list[i - 1].end.m - 1, list[i - 1].end.d + 1));
      expect([prev.getUTCFullYear(), prev.getUTCMonth() + 1, prev.getUTCDate()]).toEqual([list[i].start.y, list[i].start.m, list[i].start.d]);
    }
  });
  it('24 месяца + високосный 2028 года разбит на две половины', () => {
    expect(list).toHaveLength(25);
    const leap = list.filter((p) => p.leap);
    expect(leap.map((p) => [p.half, p.tableMonth, p.start, p.end])).toEqual([
      [1, 5, ymd(2028, 6, 23), ymd(2028, 7, 7)],
      [2, 6, ymd(2028, 7, 8), ymd(2028, 7, 21)],
    ]);
  });
  it('месяц через 1 января делится на две части для способа B', () => {
    const first = list[0];
    expect(first.segments.map((s) => s.prediction?.ageB)).toEqual([33, 34]);
    expect(first.segments.map((s) => s.prediction?.ageA)).toEqual([33, 33]);
  });
  it('без даты рождения — без прогноза', () => {
    expect(periods(ymd(2026, 12, 12), null, 2).every((p) => p.segments.every((s) => s.prediction === null))).toBe(true);
  });
  it('выделение по выбору', () => {
    for (const p of list) {
      const rs = p.segments.flatMap((s) => [s.prediction!.resultA, s.prediction!.resultB]);
      const want = rs[0]!;
      expect(fit(p, want)).toBe(rs.every((r) => r === want) ? 'match' : 'partial');
      expect(fit(p, 'all')).toBe('neutral');
    }
  });
});
