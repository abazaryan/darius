// Сравнивает версии таблицы цингунбяо из docs/chart-sources/*.txt клетка за клеткой,
// печатает расхождения и итог по большинству голосов.
//   node scripts/compare-charts.mjs          — отчёт в консоль
//   node scripts/compare-charts.mjs --write  — записать src/data/chart.json
// При равенстве голосов в любой клетке скрипт завершается с ошибкой (решает владелец).
import fs from 'node:fs';

export const SOURCES = {
  baike: { name: 'Байду Байкэ, статья «Цингунбяо»', url: 'https://baike.baidu.com/item/%E6%B8%85%E5%AE%AB%E8%A1%A8/1997868', lang: 'zh', how: 'HTML-таблица' },
  k366: { name: 'Хуаи (k366.com), «Таблица Цингун: мальчик или девочка»', url: 'https://m.k366.com/gj/snsn.htm', lang: 'zh', how: 'HTML-текст' },
  udtool: { name: 'UD Toolbox (udtool.com), «Таблица Цингун: мальчик или девочка»', url: 'https://www.udtool.com/toolbox/nannvbiao.html', lang: 'zh', how: 'HTML-таблица' },
  yulu88: { name: 'Чжиминьгуань (88yulu.com), «Таблица Цингун: прогноз пола»', url: 'https://www.88yulu.com/qing-gong-tu/', lang: 'zh', how: 'HTML-таблица' },
  zhouyi: { name: 'Ианьцзюй (zhouyi.cc), «Таблица цингунбяо»', url: 'https://www.zhouyi.cc/zhouyi/snsn/', lang: 'zh', how: 'HTML-таблица (только 19–40)' },
  dajiazhao: { name: 'Дацзячжао (dajiazhao.com), «Расчётная таблица Цингун»', url: 'https://www.dajiazhao.com/yuce/snsn.asp', lang: 'zh', how: 'HTML-таблица (только 19–41)' },
  genderyc: { name: 'gender-yc.com, «Таблица Цингун, версия 2026»', url: 'https://www.gender-yc.com/', lang: 'zh', how: 'HTML-таблица' },
  travelchinaguide: { name: 'Travel China Guide «Chinese Gender Predictor»', url: 'https://www.travelchinaguide.com/intro/chinese-gender-calendar.htm', lang: 'en', how: 'картинка; цвет каждой клетки считан программно' },
  asianparent: { name: 'theAsianparent (SG) «Predicting the gender of your baby»', url: 'https://sg.theasianparent.com/predicting_gender_of_baby', lang: 'en', how: 'текст, транспонированная таблица' },
};

const dir = new URL('../docs/chart-sources/', import.meta.url);
const versions = {};
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
  const rows = {};
  for (const line of fs.readFileSync(new URL(f, dir), 'utf8').trim().split('\n')) {
    const [age, v] = line.trim().split(/\s+/);
    if (!/^[BG]{12}$/.test(v)) throw new Error(`${f}: плохая строка ${line}`);
    rows[age] = v;
  }
  versions[f.replace('.txt', '')] = rows;
}
const names = Object.keys(versions);
for (const n of names) if (!SOURCES[n]) throw new Error(`нет описания источника ${n}`);

const rows = {};
const disagreements = [];
const ties = [];
for (let age = 18; age <= 45; age++) {
  let row = '';
  for (let m = 0; m < 12; m++) {
    const votes = { B: [], G: [] };
    for (const n of names) { const r = versions[n][age]; if (r) votes[r[m]].push(n); }
    if (votes.B.length === votes.G.length) ties.push({ age, month: m + 1, votes });
    row += votes.B.length > votes.G.length ? 'B' : 'G';
    if (votes.B.length && votes.G.length) disagreements.push({ age, month: m + 1, B: votes.B, G: votes.G });
  }
  rows[age] = row;
}
const diffs = {};
for (const n of names) {
  let diff = 0, cells = 0;
  for (const [age, v] of Object.entries(versions[n])) for (let m = 0; m < 12; m++) { cells++; if (v[m] !== rows[age][m]) diff++; }
  diffs[n] = { cells, diff };
}

console.log('Версии:', names.map((n) => `${n}(${Object.keys(versions[n]).length} строк)`).join(', '));
console.log('Клеток с расхождением:', disagreements.length, 'из 336; ничьих:', ties.length);
for (const d of disagreements) console.log(`  ${d.age}/${d.month}: мальчик=[${d.B}] девочка=[${d.G}]`);
for (const n of names) console.log(`  ${n}: отличий от большинства ${diffs[n].diff} из ${diffs[n].cells}`);
if (ties.length) { console.error('НИЧЬЯ — нужно решение владельца:', JSON.stringify(ties)); process.exit(1); }

if (process.argv.includes('--write')) {
  const out = {
    description: 'Китайская народная таблица цингунбяо (Qinggongbiao). Строки — условный лунный возраст матери (сюйсуй) 18–45, столбцы — лунный месяц зачатия 1–12. B — мальчик, G — девочка. Значение каждой клетки — по большинству из опубликованных версий (см. docs/chart-report.md).',
    ageMin: 18,
    ageMax: 45,
    legend: { B: 'boy', G: 'girl' },
    rows,
    sources: names.map((n) => ({ id: n, ...SOURCES[n], ages: Object.keys(versions[n]).map(Number).sort((a, b) => a - b).filter((_, i, a) => i === 0 || i === a.length - 1).join('–'), cellsDifferentFromResult: diffs[n].diff })),
    collected: '2026-12-12',
  };
  fs.writeFileSync(new URL('../src/data/chart.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
  console.log('Записан src/data/chart.json');
}
