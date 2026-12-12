/** Календарная дата без времени и часового пояса. */
export interface YMD {
  y: number;
  m: number;
  d: number;
}

const DAY = 86_400_000;

export function ymd(y: number, m: number, d: number): YMD {
  return { y, m, d };
}

/** «2026-03-21» → дата; null, если строка не дата. */
export function parseISO(s: string | null | undefined): YMD | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return null;
  const v = ymd(+m[1], +m[2], +m[3]);
  const t = new Date(toUTC(v));
  if (t.getUTCFullYear() !== v.y || t.getUTCMonth() + 1 !== v.m || t.getUTCDate() !== v.d) return null;
  return v;
}

export function toISO(v: YMD): string {
  return `${String(v.y).padStart(4, '0')}-${String(v.m).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`;
}

export function toUTC(v: YMD): number {
  return Date.UTC(v.y, v.m - 1, v.d);
}

export function fromUTC(t: number): YMD {
  const d = new Date(t);
  return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(v: YMD, n: number): YMD {
  return fromUTC(toUTC(v) + n * DAY);
}

/** Сравнение: <0, 0, >0. */
export function cmp(a: YMD, b: YMD): number {
  return toUTC(a) - toUTC(b);
}

export function today(now = new Date()): YMD {
  return ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
