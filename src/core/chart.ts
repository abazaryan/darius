import chart from '../data/chart.json';

export type Sex = 'boy' | 'girl';
/** Результат по таблице; null — возраст вне таблицы (18–45). */
export type ChartResult = Sex | null;

export const AGE_MIN: number = chart.ageMin;
export const AGE_MAX: number = chart.ageMax;
const rows: Record<string, string> = chart.rows;

/** Значение клетки таблицы цингунбяо: возраст сюйсуй × лунный месяц зачатия 1–12. */
export function lookup(age: number, month: number): ChartResult {
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new RangeError(`month ${month}`);
  if (age < AGE_MIN || age > AGE_MAX) return null;
  return rows[String(age)][month - 1] === 'B' ? 'boy' : 'girl';
}
