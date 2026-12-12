import { LunarMonth, Solar } from 'lunar-javascript';
import { addDays, type YMD } from './dates';

export interface LunarDate {
  /** Лунный год (границы — китайский Новый год). */
  year: number;
  /** Номер месяца 1–12 (без знака). */
  month: number;
  /** Високосный месяц (жуньюэ). */
  leap: boolean;
  /** День лунного месяца, с 1. */
  day: number;
  /** Число дней в этом лунном месяце (29 или 30). */
  monthDays: number;
  /** Год 60-летнего цикла кириллицей, например «бин-у». */
  ganzhi: string;
  /** Животное года в родительном падеже, например «Лошади». */
  animal: string;
}

/** Перевод григорианской даты в лунную (библиотека lunar-javascript, сверена с HKO). */
export function toLunar(v: YMD): LunarDate {
  const l = Solar.fromYmd(v.y, v.m, v.d).getLunar();
  const m = l.getMonth();
  return {
    year: l.getYear(),
    month: Math.abs(m),
    leap: m < 0,
    day: l.getDay(),
    monthDays: LunarMonth.fromYm(l.getYear(), m).getDayCount(),
    ganzhi: `${STEMS[l.getYearGanIndex()]}-${BRANCHES[l.getYearZhiIndex()]}`,
    animal: ANIMALS[l.getYearZhiIndex()],
  };
}

/** Граница половин високосного месяца: дни 1–15 — номер этого месяца, 16–конец — следующего. */
export const LEAP_SPLIT_DAY = 15;

/**
 * Номер месяца для таблицы. Високосный месяц: дни 1–15 считаются его номером,
 * дни 16–конец — номером следующего месяца (после 12 идёт 1).
 */
export function tableMonth(l: Pick<LunarDate, 'month' | 'leap' | 'day'>): number {
  if (!l.leap || l.day <= LEAP_SPLIT_DAY) return l.month;
  return (l.month % 12) + 1;
}

/** Первый день лунного месяца, в который попадает дата. */
export function lunarMonthStart(v: YMD, l = toLunar(v)): YMD {
  return addDays(v, 1 - l.day);
}

// Названия циклических знаков — транслитерация по системе Палладия (без иероглифов).
const STEMS = ['цзя', 'и', 'бин', 'дин', 'у', 'цзи', 'гэн', 'синь', 'жэнь', 'гуй'];
const BRANCHES = ['цзы', 'чоу', 'инь', 'мао', 'чэнь', 'сы', 'у', 'вэй', 'шэнь', 'ю', 'сюй', 'хай'];
const ANIMALS = ['Крысы', 'Быка', 'Тигра', 'Кролика', 'Дракона', 'Змеи', 'Лошади', 'Козы', 'Обезьяны', 'Петуха', 'Собаки', 'Свиньи'];
