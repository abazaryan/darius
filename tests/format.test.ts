import { describe, expect, it } from 'vitest';
import { ymd } from '../src/core/dates';
import { fullDate, range, years } from '../src/ui/format';

describe('форматы ru-RU', () => {
  it('дата рождения — «21 марта 1992»', () => {
    expect(fullDate(ymd(1992, 3, 21))).toBe('21 марта 1992');
  });
  it('диапазоны', () => {
    expect(range(ymd(2027, 2, 6), ymd(2027, 3, 7))).toBe('с 6 февраля по 7 марта 2027');
    expect(range(ymd(2028, 7, 8), ymd(2028, 7, 21))).toBe('с 8 по 21 июля 2028');
    expect(range(ymd(2026, 12, 9), ymd(2027, 1, 7))).toBe('с 9 декабря 2026 по 7 января 2027');
  });
  it('годы', () => {
    expect([21, 22, 25, 31, 33, 38, 41, 44, 45].map(years)).toEqual(['21 год', '22 года', '25 лет', '31 год', '33 года', '38 лет', '41 год', '44 года', '45 лет']);
  });
});
