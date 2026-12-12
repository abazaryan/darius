declare module 'lunar-javascript' {
  export interface Lunar {
    getYear(): number;
    /** Номер месяца; отрицательный — високосный (闰). */
    getMonth(): number;
    getDay(): number;
    getYearInGanZhi(): string;
    getYearShengXiao(): string;
  }
  export interface SolarDate { getLunar(): Lunar; toYmd(): string }
  export const Solar: { fromYmd(y: number, m: number, d: number): SolarDate };
  export interface LunarMonthT { getDayCount(): number }
  export const LunarMonth: { fromYm(year: number, month: number): LunarMonthT };
}
