// Японская таблица. Даты вымышленные; используются только месяцы рождения.
import { describe, expect, it } from 'vitest';
import data from '../src/data/japanese-chart.json';
import { ymd } from '../src/core/dates';
import { japaneseMonths, jpFit, marks, pairCode, predictJapanese, strength } from '../src/core/japanese';

describe('данные', () => {
  it('таблица 1 — 12 × 12, коды 1–12', () => {
    expect(data.table1).toHaveLength(12);
    for (const row of data.table1) {
      expect(row).toHaveLength(12);
      for (const v of row) expect(v >= 1 && v <= 12 && Number.isInteger(v)).toBe(true);
    }
  });
  it('таблица 2 — для каждого кода 12 месяцев, у каждой клетки хотя бы по отметке с обеих сторон', () => {
    for (let k = 1; k <= 12; k++) {
      const row = (data.table2 as Record<string, number[][]>)[k];
      expect(row).toHaveLength(12);
      for (const [b, g] of row) expect(b >= 1 && g >= 1 && Math.min(b, g) === 1).toBe(true);
    }
  });
  it('у каждой версии-источника есть ссылка', () => {
    expect(data.sources.length).toBeGreaterThanOrEqual(4);
    for (const s of data.sources) expect(s.url).toMatch(/^https?:\/\//);
  });
});

describe('таблица 1: мать — март, все 12 месяцев отца', () => {
  it('коды по порядку январь…декабрь', () => {
    // Строка «март» во всех HTML-версиях: 7 11 3 7 11 3 7 11 3 7 11 3.
    expect(Array.from({ length: 12 }, (_, i) => pairCode(3, i + 1))).toEqual([7, 11, 3, 7, 11, 3, 7, 11, 3, 7, 11, 3]);
  });
  it('мать и отец не взаимозаменяемы', () => {
    // Пример с pandaland: мать — июнь, отец — февраль → 2. Наоборот (мать — февраль, отец — июнь) → 6.
    expect(pairCode(6, 2)).toBe(2);
    expect(pairCode(2, 6)).toBe(6);
  });
  it('пример canondriverhp: мать — июль, отец — август → 11', () => {
    expect(pairCode(7, 8)).toBe(11);
  });
});

describe('таблица 2 и сила перевеса', () => {
  it('код 2: май — девочка (1 : 2), июнь — мальчик (10 : 1)', () => {
    expect(marks(2, 5)).toEqual([1, 2]);
    expect(marks(2, 6)).toEqual([10, 1]);
  });
  it('шкала: поровну / небольшой / большой', () => {
    expect(strength(1, 1)).toBe('even');
    expect(strength(2, 1)).toBe('slight');
    expect(strength(1, 3)).toBe('slight');
    expect(strength(5, 1)).toBe('strong');
    expect(strength(1, 9)).toBe('strong');
  });
});

describe('граница месяцев', () => {
  // Отец — май, мать — июнь → код 2: январь 2 : 1, февраль 1 : 1.
  it('31 января — январь, 1 февраля — февраль', () => {
    expect(predictJapanese(5, 6, ymd(2027, 1, 31))).toEqual({ code: 2, month: 1, year: 2027, boy: 2, girl: 1, lean: 'boy', strength: 'slight' });
    expect(predictJapanese(5, 6, ymd(2027, 2, 1))).toEqual({ code: 2, month: 2, year: 2027, boy: 1, girl: 1, lean: 'even', strength: 'even' });
  });
  it('31 декабря и 1 января — разные годы и месяцы', () => {
    expect(predictJapanese(5, 6, ymd(2026, 12, 31))).toMatchObject({ month: 12, year: 2026, lean: 'boy', boy: 3, girl: 1 });
    expect(predictJapanese(5, 6, ymd(2027, 1, 1))).toMatchObject({ month: 1, year: 2027 });
  });
  it('день месяца не влияет', () => {
    for (const d of [1, 15, 28, 29]) expect(predictJapanese(11, 3, ymd(2028, 2, d))).toEqual(predictJapanese(11, 3, ymd(2028, 2, 1)));
  });
});

describe('недопустимый ввод', () => {
  it('месяцы вне 1–12 и не целые', () => {
    for (const bad of [0, 13, -1, 1.5, NaN]) {
      expect(() => predictJapanese(bad, 5, ymd(2027, 1, 1))).toThrow(RangeError);
      expect(() => predictJapanese(5, bad, ymd(2027, 1, 1))).toThrow(RangeError);
      expect(() => marks(bad, 1)).toThrow(RangeError);
      expect(() => marks(1, bad)).toThrow(RangeError);
    }
  });
  it('несуществующая дата', () => {
    expect(() => predictJapanese(5, 6, ymd(2027, 2, 30))).toThrow(RangeError);
    expect(() => predictJapanese(5, 6, ymd(2027, 13, 1))).toThrow(RangeError);
  });
});

describe('24 месяца вперёд', () => {
  it('с текущего месяца, через смену года', () => {
    const list = japaneseMonths(ymd(2026, 12, 13), 5, 6);
    expect(list).toHaveLength(24);
    expect(list[0]).toMatchObject({ year: 2026, month: 12, current: true });
    expect(list[1]).toMatchObject({ year: 2027, month: 1, current: false });
    expect(list[23]).toMatchObject({ year: 2028, month: 11 });
    expect(list.every((m) => m.prediction?.code === 2)).toBe(true);
  });
  it('без месяца мужа или жены — без прогноза', () => {
    expect(japaneseMonths(ymd(2027, 1, 1), null, 6).every((m) => m.prediction === null)).toBe(true);
    expect(japaneseMonths(ymd(2027, 1, 1), 5, null).every((m) => m.prediction === null)).toBe(true);
  });
  it('фильтр «Хотим»', () => {
    const [dec, jan, feb, mar] = japaneseMonths(ymd(2026, 12, 1), 5, 6, 4); // код 2: 3:1, 2:1, 1:1, 1:2
    expect(jpFit(dec, 'boy')).toBe('match');
    expect(jpFit(jan, 'girl')).toBe('none');
    expect(jpFit(feb, 'boy')).toBe('even');
    expect(jpFit(mar, 'girl')).toBe('match');
    expect(jpFit(mar, 'all')).toBe('neutral');
  });
});
