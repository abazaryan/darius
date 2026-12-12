// Иероглифы могут не отображаться (на телефоне, на GitHub) — в репозитории их быть не должно.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ymd } from '../src/core/dates';
import { toLunar } from '../src/core/lunar';

// Иероглифы, знаки CJK, полноширинные формы и знак замены U+FFFD (испорченная кодировка). Только \u-коды, без самих символов.
const BAD = /[\u2E80-\u9FFF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF\uFFFD]|[\uD840-\uD87F][\uDC00-\uDFFF]/;
const tracked = execSync('git ls-files', { encoding: 'utf8' }).trim().split('\n').filter((f) => !/\.(png|ttf|woff2?)$/.test(f));

describe('без иероглифов', () => {
  it('во всех файлах репозитория', () => {
    const bad = tracked.filter((f) => BAD.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('год цикла и животное — кириллицей', () => {
    expect(toLunar(ymd(2026, 12, 12))).toMatchObject({ ganzhi: 'бин-у', animal: 'Лошади' });
    expect(toLunar(ymd(2027, 3, 1))).toMatchObject({ ganzhi: 'дин-вэй', animal: 'Козы' });
    expect(toLunar(ymd(1990, 1, 20))).toMatchObject({ ganzhi: 'цзи-сы', animal: 'Змеи' });
    expect(toLunar(ymd(2028, 7, 1))).toMatchObject({ ganzhi: 'у-шэнь', animal: 'Обезьяны' });
  });
});
