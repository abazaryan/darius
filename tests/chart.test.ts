import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import chart from '../src/data/chart.json';

describe('src/data/chart.json', () => {
  it('28 строк × 12 клеток, только B/G', () => {
    const ages = Object.keys(chart.rows).map(Number);
    expect(ages).toEqual(Array.from({ length: 28 }, (_, i) => 18 + i));
    for (const v of Object.values(chart.rows)) expect(v).toMatch(/^[BG]{12}$/);
  });
  it('совпадает с итогом голосования по docs/chart-sources и указывает источники', () => {
    const out = execFileSync('node', ['scripts/compare-charts.mjs'], { encoding: 'utf8' });
    expect(out).toContain('ничьих: 0');
    expect(chart.sources.length).toBeGreaterThanOrEqual(4);
    expect(chart.sources.some((s) => s.lang === 'zh')).toBe(true);
    expect(chart.sources.some((s) => s.lang === 'en')).toBe(true);
  });
});
