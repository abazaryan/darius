// Иероглифы могут не отображаться на телефоне — в интерфейсе их быть не должно.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ymd } from '../src/core/dates';
import { toLunar } from '../src/core/lunar';

const CJK = /[　-鿿豈-﫿＀-￯]/;
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));

describe('без иероглифов', () => {
  it('в исходниках интерфейса, данных и манифесте', () => {
    const list = [...files('src'), 'index.html', 'public/manifest.webmanifest'].filter((f) => /\.(ts|js|json|css|html|webmanifest)$/.test(f));
    const bad = list.filter((f) => CJK.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('год цикла и животное — кириллицей', () => {
    expect(toLunar(ymd(2026, 12, 12))).toMatchObject({ ganzhi: 'бин-у', animal: 'Лошади' });
    expect(toLunar(ymd(2027, 3, 1))).toMatchObject({ ganzhi: 'дин-вэй', animal: 'Козы' });
    expect(toLunar(ymd(1990, 1, 20))).toMatchObject({ ganzhi: 'цзи-сы', animal: 'Змеи' });
    expect(toLunar(ymd(2028, 7, 1))).toMatchObject({ ganzhi: 'у-шэнь', animal: 'Обезьяны' });
  });
});
