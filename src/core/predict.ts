import { lookup, type ChartResult } from './chart';
import { addDays, cmp, type YMD } from './dates';
import { lunarMonthStart, tableMonth, toLunar, LEAP_SPLIT_DAY } from './lunar';

export interface Prediction {
  lunarYear: number;
  lunarMonth: number;
  leap: boolean;
  lunarDay: number;
  /** Номер месяца, по которому смотрим в таблицу (учтено правило високосного месяца). */
  tableMonth: number;
  /** Способ A: лунный год даты − лунный год рождения + 1. */
  ageA: number;
  /** Способ B: григорианский год даты − григорианский год рождения + 1. */
  ageB: number;
  resultA: ChartResult;
  resultB: ChartResult;
  /** Возраст или результат по A и B различаются. */
  diverge: boolean;
}

/** Возраст сюйсуй матери на дату и результат по таблице — двумя способами. */
export function predict(birth: YMD, date: YMD): Prediction {
  const lb = toLunar(birth);
  const l = toLunar(date);
  const tm = tableMonth(l);
  const ageA = l.year - lb.year + 1;
  const ageB = date.y - birth.y + 1;
  const resultA = lookup(ageA, tm);
  const resultB = lookup(ageB, tm);
  return {
    lunarYear: l.year,
    lunarMonth: l.month,
    leap: l.leap,
    lunarDay: l.day,
    tableMonth: tm,
    ageA,
    ageB,
    resultA,
    resultB,
    diverge: ageA !== ageB || resultA !== resultB,
  };
}

/** Часть периода внутри одного григорианского года (для способа B). */
export interface Segment {
  start: YMD;
  end: YMD;
  prediction: Prediction | null;
}

/** Период для карточки: лунный месяц, а високосный — каждая его половина отдельно. */
export interface Period {
  start: YMD;
  end: YMD;
  lunarYear: number;
  lunarMonth: number;
  leap: boolean;
  /** Для високосного месяца: 1 — дни 1–15, 2 — дни 16–конец. */
  half: 1 | 2 | null;
  tableMonth: number;
  ganzhi: string;
  animal: string;
  current: boolean;
  /** 1 или 2 части (если период пересекает 1 января). Без даты рождения — prediction null. */
  segments: Segment[];
}

/**
 * Периоды на `months` лунных месяцев вперёд, начиная с месяца, в котором `from`.
 * Високосный месяц даёт две карточки (две половины).
 */
export function periods(from: YMD, birth: YMD | null, months = 24): Period[] {
  const out: Period[] = [];
  let monthStart = lunarMonthStart(from);
  for (let i = 0; i < months; i++) {
    const l = toLunar(monthStart);
    const monthEnd = addDays(monthStart, l.monthDays - 1);
    const parts: [YMD, YMD, 1 | 2 | null][] = l.leap
      ? [
          [monthStart, addDays(monthStart, LEAP_SPLIT_DAY - 1), 1],
          [addDays(monthStart, LEAP_SPLIT_DAY), monthEnd, 2],
        ]
      : [[monthStart, monthEnd, null]];
    for (const [start, end, half] of parts) {
      const segs: [YMD, YMD][] = start.y === end.y ? [[start, end]] : [[start, { y: start.y, m: 12, d: 31 }], [{ y: end.y, m: 1, d: 1 }, end]];
      out.push({
        start,
        end,
        lunarYear: l.year,
        lunarMonth: l.month,
        leap: l.leap,
        half,
        tableMonth: tableMonth({ ...l, day: half === 2 ? LEAP_SPLIT_DAY + 1 : 1 }),
        ganzhi: l.ganzhi,
        animal: l.animal,
        current: cmp(start, from) <= 0 && cmp(from, end) <= 0,
        segments: segs.map(([s, e]) => ({ start: s, end: e, prediction: birth ? predict(birth, s) : null })),
      });
    }
    monthStart = addDays(monthEnd, 1);
  }
  return out;
}

export type Want = 'boy' | 'girl' | 'all';
/** Насколько период подходит под выбор: все способы — да / по одному из способов / нет. */
export type Fit = 'match' | 'partial' | 'none' | 'neutral';

export function fit(p: Period, want: Want): Fit {
  if (want === 'all') return 'neutral';
  const results = p.segments.flatMap((s) => (s.prediction ? [s.prediction.resultA, s.prediction.resultB] : []));
  if (!results.length) return 'neutral';
  const hits = results.filter((r) => r === want).length;
  return hits === results.length ? 'match' : hits > 0 ? 'partial' : 'none';
}
