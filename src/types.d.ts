declare module 'lunar-javascript' {
  export interface Lunar {
    getYear(): number;
    /** Номер месяца; отрицательный — високосный. */
    getMonth(): number;
    getDay(): number;
    /** Небесный ствол года, 0–9. */
    getYearGanIndex(): number;
    /** Земная ветвь года, 0–11 (0 — Крыса). */
    getYearZhiIndex(): number;
  }
  export interface SolarDate { getLunar(): Lunar; toYmd(): string }
  export const Solar: { fromYmd(y: number, m: number, d: number): SolarDate };
  export interface LunarMonthT { getDayCount(): number }
  export const LunarMonth: { fromYm(year: number, month: number): LunarMonthT };
}
