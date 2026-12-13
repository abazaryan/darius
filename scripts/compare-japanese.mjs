// Сравнивает версии японской таблицы из docs/japanese-chart-sources/*.txt клетка за клеткой,
// печатает расхождения и итог по большинству голосов.
//   node scripts/compare-japanese.mjs          — отчёт в консоль
//   node scripts/compare-japanese.mjs --write  — записать src/data/japanese-chart.json
// Голос — у сайта, а не у копии: если на одной странице две копии таблицы расходятся в клетке,
// сайт по этой клетке не голосует. При равенстве голосов скрипт завершается с ошибкой (решает владелец).
import fs from 'node:fs';

export const SOURCES = {
  findh: { site: 'findh', name: 'FindHow (findh.org), «Калькулятор пола ребёнка по японскому календарю»', url: 'https://findh.org/5053-kalkulyator-pola-rebenka.html?op=japan', lang: 'ru', how: 'HTML-таблицы 1 и 2' },
  sberemennost: { site: 'sberemennost', name: 'sberemennost.ru, «Японский календарь (таблица) определения пола»', url: 'https://sberemennost.ru/planirovanie/methods/yaponskaya-tablica', lang: 'ru', how: 'HTML-таблицы 1 и 2' },
  '37dent-plus': { site: '37dent', name: '37dent.ru, «Японский календарь определения пола ребёнка» (первая копия, отметки «+»)', url: 'https://37dent.ru/pregnancy/aponskaa-tablica-opredelenia-pola-rebenka.html', lang: 'ru', how: 'HTML-таблицы 1 и 2' },
  '37dent-x': { site: '37dent', name: '37dent.ru, та же статья (вторая копия, отметки «x»)', url: 'https://37dent.ru/pregnancy/aponskaa-tablica-opredelenia-pola-rebenka.html', lang: 'ru', how: 'HTML-таблицы 1 и 2' },
  mama12: { site: 'mama12', name: 'mama12.ru, «Таблица определения пола ребёнка»', url: 'http://mama12.ru/opredelenie-pola-rebenka/tablitsa-opredeleniya-pola-rebenka', lang: 'ru', how: 'HTML-таблицы 1 и 2' },
  probirka: { site: 'probirka', name: 'Пробирка (probirka.org), «Мальчик или девочка?»', url: 'https://www.probirka.org/biblio/polezno/4923-malchik-ili-devochka', lang: 'ru', how: 'HTML-таблица 1 (картинка таблицы 2 на сайте не открывается)' },
  pandaland: { site: 'pandaland', name: 'Pandaland (pandaland.kz), «Японский календарь определения пола ребёнка» (картинки из babyben.ru)', url: 'https://pandaland.kz/articles/beremennost-i-rody/planirovanie-i-uhod/yaponskij-kalendar-zachatiya-rebenka-na-2017-god', lang: 'ru', how: 'картинка: упрощённая таблица 2 «код × месяц → мальчик/девочка», цвет каждой клетки считан программно' },
  canondriverhp: { site: 'canondriverhp', name: 'canondriverhp.com, «Japanese Baby Gender Predictor»', url: 'https://www.canondriverhp.com/2019/12/japanese-baby-gender-predictor.html', lang: 'en', how: 'картинки: таблица 1 (прочитана с картинки) и упрощённая таблица 2 «код × месяц → B/G» (цвет клеток считан программно)' },
};

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
// Латиница, похожая на кириллицу (встречается в копиях таблиц), → кириллица.
const LOOKALIKE = { a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', x: 'х', m: 'м', k: 'к', y: 'у', h: 'н', b: 'в', t: 'т' };
function month(cell) {
  const s = cell.trim().toLowerCase();
  if (!s) return 0;
  const en = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(s.slice(0, 3));
  if (en >= 0) return en + 1;
  const ru = [...s].map((ch) => LOOKALIKE[ch] ?? ch).join('');
  const pref = [['ян', 1], ['фе', 2], ['май', 5], ['ма', 3], ['ап', 4], ['июн', 6], ['июл', 7], ['ав', 8], ['се', 9], ['ок', 10], ['но', 11], ['де', 12]];
  for (const [p, n] of pref) if (ru.startsWith(p)) return n;
  throw new Error(`не месяц: «${cell}»`);
}
const marks = (cell) => (cell.match(/[xх×+]/gi) ?? []).length;

function parse(file) {
  const sections = {};
  let cur = null;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('# ')) sections[(cur = line.slice(2).trim())] = [];
    else if (cur && line.trim()) sections[cur].push(line);
  }
  const out = {};
  if (sections.table1) {
    const [title, , ...rows] = sections.table1;
    if (!/мам|матер|женщ|mother/i.test(title.split('|')[0])) throw new Error(`${file}: строки таблицы 1 — не мать?`);
    if (rows.length !== 12) throw new Error(`${file}: в таблице 1 не 12 строк`);
    out.table1 = rows.map((r, i) => {
      const [m, ...v] = r.split('|');
      if (month(m) !== i + 1 || v.length !== 12) throw new Error(`${file}: плохая строка таблицы 1: ${r}`);
      return v.map(Number);
    });
  }
  if (sections.table2) {
    const [head, ...rows] = sections.table2;
    const h = head.split('|');
    if (!/^(мальчик|м)$/i.test(h[6]) || !/^(девочка|д)$/i.test(h[7])) throw new Error(`${file}: в таблице 2 не «мальчик | девочка» посередине`);
    const codeCol = {};
    h.forEach((c, i) => { if (/^\d+$/.test(c)) codeCol[+c] = i; });
    if (rows.length !== 24) throw new Error(`${file}: в таблице 2 не 24 строки`);
    const t2 = {};
    for (let k = 1; k <= 12; k++) {
      t2[k] = Array(12).fill(null);
      for (const r of rows) {
        const cells = r.split('|');
        const m = month(cells[codeCol[k]] ?? '');
        if (!m) continue;
        if (t2[k][m - 1]) throw new Error(`${file}: код ${k}, месяц ${m} встречается дважды`);
        t2[k][m - 1] = [marks(cells[6]), marks(cells[7])];
      }
      if (t2[k].some((x) => !x)) throw new Error(`${file}: код ${k} — не все месяцы`);
    }
    out.table2 = t2;
  }
  if (sections.binary) {
    out.binary = {};
    for (const line of sections.binary) {
      const [k, v] = line.trim().split(/\s+/);
      if (!/^[BG]{12}$/.test(v)) throw new Error(`${file}: плохая строка ${line}`);
      out.binary[k] = v;
    }
  }
  return out;
}

const dir = new URL('../docs/japanese-chart-sources/', import.meta.url);
const versions = {};
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
  const id = f.replace('.txt', '');
  if (!SOURCES[id]) throw new Error(`нет описания источника ${id}`);
  versions[id] = parse(new URL(f, dir));
}
const NAMES = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

/** Голос сайта по клетке: значение, если все копии сайта согласны, иначе null (воздерживается). */
function siteVotes(get) {
  const bySite = {};
  for (const [id, v] of Object.entries(versions)) {
    const val = get(v);
    if (val === undefined) continue;
    (bySite[SOURCES[id].site] ??= []).push({ id, val: JSON.stringify(val) });
  }
  const votes = {};
  const abstain = [];
  for (const [site, list] of Object.entries(bySite)) {
    if (new Set(list.map((x) => x.val)).size === 1) votes[site] = list[0].val;
    else abstain.push(`${site} (${list.map((x) => `${x.id}: ${x.val}`).join('; ')})`);
  }
  return { votes, abstain };
}

function decide(get, label) {
  const { votes, abstain } = siteVotes(get);
  const tally = {};
  for (const [site, val] of Object.entries(votes)) (tally[val] ??= []).push(site);
  const sorted = Object.entries(tally).sort((a, b) => b[1].length - a[1].length);
  const tie = sorted.length > 1 && sorted[0][1].length === sorted[1][1].length;
  const disagree = sorted.length > 1 || abstain.length > 0;
  return { label, value: JSON.parse(sorted[0][0]), sorted, abstain, tie, disagree };
}

const report = { table1: [], table2: [], ties: [] };
const table1 = [];
for (let mo = 0; mo < 12; mo++) {
  table1.push([]);
  for (let fa = 0; fa < 12; fa++) {
    const d = decide((v) => v.table1?.[mo][fa], `таблица 1: мать — ${NAMES[mo]}, отец — ${NAMES[fa]}`);
    table1[mo].push(d.value);
    if (d.disagree) report.table1.push(d);
    if (d.tie) report.ties.push(d);
  }
}
const table2 = {};
for (let k = 1; k <= 12; k++) {
  table2[k] = [];
  for (let m = 0; m < 12; m++) {
    const d = decide((v) => v.table2?.[k][m], `таблица 2: код ${k}, ${NAMES[m]}`);
    table2[k].push(d.value);
    if (d.disagree) report.table2.push(d);
    if (d.tie) report.ties.push(d);
  }
}

// Отличия каждой версии от итога.
const diffs = {};
for (const [id, v] of Object.entries(versions)) {
  const r = { table1: null, table2: null, binary: null };
  if (v.table1) r.table1 = v.table1.flatMap((row, mo) => row.filter((x, fa) => x !== table1[mo][fa])).length;
  if (v.table2) r.table2 = Object.keys(table2).flatMap((k) => table2[k].filter((x, m) => JSON.stringify(x) !== JSON.stringify(v.table2[k][m]))).length;
  if (v.binary) {
    // Упрощённая версия: сравниваем только направление там, где у итога отметок не поровну.
    let agree = 0, against = 0, tied = 0;
    for (let k = 1; k <= 12; k++) for (let m = 0; m < 12; m++) {
      const [b, g] = table2[k][m];
      if (b === g) { tied++; continue; }
      if ((b > g ? 'B' : 'G') === v.binary[k][m]) agree++; else against++;
    }
    r.binary = { agree, against, tied };
  }
  diffs[id] = r;
}

const fmt = (d) => `${d.label}: ${d.sorted.map(([val, sites]) => `${val} — ${sites.join(', ')}`).join(' | ')}${d.abstain.length ? ` | воздержались: ${d.abstain.join('; ')}` : ''}`;
console.log(`Версий: ${Object.keys(versions).length}`);
for (const [id, r] of Object.entries(diffs)) {
  const parts = [];
  if (r.table1 !== null) parts.push(`таблица 1: отличий ${r.table1} из 144`);
  if (r.table2 !== null) parts.push(`таблица 2: отличий ${r.table2} из 144`);
  if (r.binary) parts.push(`упрощённая таблица 2: совпадает направление ${r.binary.agree}, противоположно ${r.binary.against} (у итога поровну в ${r.binary.tied})`);
  console.log(`  ${id}: ${parts.join('; ')}`);
}
console.log(`\nРасхождения в таблице 1: ${report.table1.length}`);
for (const d of report.table1) console.log('  ' + fmt(d));
console.log(`Расхождения в таблице 2: ${report.table2.length}`);
for (const d of report.table2) console.log('  ' + fmt(d));
if (report.ties.length) {
  console.error(`\nНИЧЬЯ в ${report.ties.length} клетках — решает владелец:`);
  for (const d of report.ties) console.error('  ' + fmt(d));
  process.exit(1);
}
console.log('\nНичьих нет.');

if (process.argv.includes('--write')) {
  const out = {
    description:
      'Японская народная таблица пола ребёнка. table1[мать−1][отец−1] — код пары (1–12) по месяцам рождения матери и отца. ' +
      'table2[код][месяц зачатия−1] — [отметок «мальчик», отметок «девочка»] (шкала из крестиков, как в источниках). ' +
      'Значение каждой клетки — по большинству из опубликованных версий (см. docs/japanese-chart-report.md).',
    collected: '2026-12-13',
    sources: Object.entries(SOURCES).map(([id, s]) => ({ id, name: s.name, url: s.url, lang: s.lang, how: s.how })),
    table1,
    table2,
  };
  fs.writeFileSync(new URL('../src/data/japanese-chart.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
  console.log('Записано: src/data/japanese-chart.json');
}
