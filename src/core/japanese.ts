// Японская народная таблица пола ребёнка. Отдельно от китайской: ни данных, ни логики не делит.
// Только месяцы рождения отца и матери и обычный (григорианский) месяц зачатия — лунного календаря нет.
import data from '../data/japanese-chart.json';
import { parseISO, toISO, type YMD } from './dates';

/** В какую сторону перевес отметок: мальчик, девочка или поровну. */
export type JpLean = 'boy' | 'girl' | 'even';
/** Сила перевеса: поровну (1 : 1), небольшой (2–3 : 1), большой (5 и больше : 1). */
export type JpStrength = 'even' | 'slight' | 'strong';

/** С какого соотношения отметок перевес считается большим (в данных бывает 1, 2, 3, 5, 6, 8, 9, 10). */
export const STRONG_RATIO = 4;

const table1: number[][] = data.table1;
const table2 = data.table2 as unknown as Record<string, [number, number][]>;

function checkMonth(m: number, what: string): void {
  if (!Number.isInteger(m) || m < 1 || m > 12) throw new RangeError(`${what}: ${m}`);
}

/** Таблица 1: код пары (1–12) по месяцам рождения матери и отца. */
export function pairCode(motherMonth: number, fatherMonth: number): number {
  checkMonth(motherMonth, 'месяц рождения матери');
  checkMonth(fatherMonth, 'месяц рождения отца');
  return table1[motherMonth - 1][fatherMonth - 1];
}

/** Таблица 2: отметки [мальчик, девочка] для кода пары и месяца зачатия. */
export function marks(code: number, month: number): [boy: number, girl: number] {
  checkMonth(code, 'код пары');
  checkMonth(month, 'месяц зачатия');
  const [b, g] = table2[String(code)][month - 1];
  return [b, g];
}

export function lean(boy: number, girl: number): JpLean {
  return boy > girl ? 'boy' : girl > boy ? 'girl' : 'even';
}

export function strength(boy: number, girl: number): JpStrength {
  if (boy === girl) return 'even';
  return Math.max(boy, girl) / Math.min(boy, girl) >= STRONG_RATIO ? 'strong' : 'slight';
}

export interface JpPrediction {
  /** Код пары из таблицы 1. */
  code: number;
  /** Месяц зачатия 1–12 и его год (обычный календарь). */
  month: number;
  year: number;
  boy: number;
  girl: number;
  lean: JpLean;
  strength: JpStrength;
}

/** Месяц рождения отца + месяц рождения матери + дата зачатия → код, месяц, результат и его сила. */
export function predictJapanese(fatherMonth: number, motherMonth: number, date: YMD): JpPrediction {
  if (!date || parseISO(toISO(date)) === null) throw new RangeError(`дата: ${JSON.stringify(date)}`);
  const code = pairCode(motherMonth, fatherMonth);
  const [boy, girl] = marks(code, date.m);
  return { code, month: date.m, year: date.y, boy, girl, lean: lean(boy, girl), strength: strength(boy, girl) };
}

export interface JpMonth {
  year: number;
  month: number;
  current: boolean;
  /** null — нет месяца рождения мужа или жены. */
  prediction: JpPrediction | null;
}

/** `count` календарных месяцев вперёд, начиная с месяца, в котором `from`. */
export function japaneseMonths(from: YMD, fatherMonth: number | null, motherMonth: number | null, count = 24): JpMonth[] {
  const out: JpMonth[] = [];
  for (let i = 0; i < count; i++) {
    const idx = from.m - 1 + i;
    const year = from.y + Math.floor(idx / 12);
    const month = (idx % 12) + 1;
    out.push({
      year,
      month,
      current: i === 0,
      prediction: fatherMonth && motherMonth ? predictJapanese(fatherMonth, motherMonth, { y: year, m: month, d: 1 }) : null,
    });
  }
  return out;
}

export type JpWant = 'boy' | 'girl' | 'all';
/** Совпадает ли месяц с выбором: да / поровну / нет / выбор «показать всё». */
export type JpFit = 'match' | 'even' | 'none' | 'neutral';

export function jpFit(m: JpMonth, want: JpWant): JpFit {
  if (want === 'all' || !m.prediction) return 'neutral';
  if (m.prediction.lean === 'even') return 'even';
  return m.prediction.lean === want ? 'match' : 'none';
}
