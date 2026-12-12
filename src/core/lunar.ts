import { LunarMonth, Solar } from 'lunar-javascript';
import { addDays, type YMD } from './dates';

export interface LunarDate {
  /** Лунный год (границы — китайский Новый год). */
  year: number;
  /** Номер месяца 1–12 (без знака). */
  month: number;
  /** Високосный месяц (闰月). */
  leap: boolean;
  /** День лунного месяца, с 1. */
  day: number;
  /** Число дней в этом лунном месяце (29 или 30). */
  monthDays: number;
  /** Год в системе 干支, например «丙午». */
  ganzhi: string;
  /** Животное года по-китайски, например «马». */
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
    ganzhi: l.getYearInGanZhi(),
    animal: l.getYearShengXiao(),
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

const ANIMALS_RU: Record<string, string> = {
  鼠: 'Крысы', 牛: 'Быка', 虎: 'Тигра', 兔: 'Кролика', 龙: 'Дракона', 蛇: 'Змеи',
  马: 'Лошади', 羊: 'Козы', 猴: 'Обезьяны', 鸡: 'Петуха', 狗: 'Собаки', 猪: 'Свиньи',
};

export function animalRu(animal: string): string {
  return ANIMALS_RU[animal] ?? animal;
}
