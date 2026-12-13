import type { ChartResult } from '../core/chart';
import type { YMD } from '../core/dates';

const dayMonth = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const dayMonthYear = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const asDate = (v: YMD) => new Date(Date.UTC(v.y, v.m - 1, v.d));
/** «21 марта 1992» (без «г.»). */
export function fullDate(v: YMD): string {
  return dayMonthYear.format(asDate(v)).replace(/\s*г\.?$/, '');
}

/** «9 декабря» */
export function shortDate(v: YMD): string {
  return dayMonth.format(asDate(v));
}

/** «с 17 февраля по 18 марта 2026», «с 8 по 21 июля 2028», «с 9 декабря 2026 по 7 января 2027». */
export function range(a: YMD, b: YMD): string {
  if (a.y !== b.y) return `с ${fullDate(a)} по ${fullDate(b)}`;
  if (a.m === b.m) return `с ${a.d} по ${fullDate(b)}`;
  return `с ${shortDate(a)} по ${fullDate(b)}`;
}

/** «9–31 декабря», «1–7 января» — для частей одного периода. */
export function shortRange(a: YMD, b: YMD): string {
  if (a.m === b.m) return `${a.d}–${shortDate(b)}`;
  return `${shortDate(a)} – ${shortDate(b)}`;
}

/** «33 года», «21 год», «35 лет». */
export function years(n: number): string {
  const d10 = n % 10, d100 = n % 100;
  const w = d10 === 1 && d100 !== 11 ? 'год' : d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14) ? 'года' : 'лет';
  return `${n} ${w}`;
}

export const MONTH_NAMES = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

/** «январь 2027» */
export function monthYear(y: number, m: number): string {
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** Число дней в месяце обычного календаря. */
export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function resultText(r: ChartResult): string {
  return r === 'boy' ? 'Мальчик' : r === 'girl' ? 'Девочка' : 'Вне таблицы';
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
