// Строит tests/fixtures/hko-month-starts.json из текстовых таблиц Гонконгской обсерватории
// (https://www.hko.gov.hk/en/gts/time/calendar/text/files/T{год}e.txt).
// Запуск: node scripts/build-hko-fixture.mjs <папка с T*.txt>
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter((f) => /^T\d{4}e\.txt$/.test(f)).sort();
const starts = [];
let prevMonth = null;
let lastDate = null;
for (const f of files) {
  const text = fs.readFileSync(path.join(dir, f), 'latin1');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^(\d{4})\/(\d+)\/(\d+)\s+(\S.*?)\s{2,}/);
    if (!m) continue;
    const date = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    lastDate = date;
    if (/^\d+$/.test(m[4])) continue;
    const n = Number(m[4].match(/^(\d+)/)[1]);
    const leap = n === prevMonth; // в английской таблице HKO високосный месяц повторяет номер
    starts.push({ date, month: n, leap });
    prevMonth = n;
  }
}
const out = { source: 'Hong Kong Observatory, Gregorian-Lunar Calendar Conversion Table (T{year}e.txt)', years: [files[0].slice(1, 5), files.at(-1).slice(1, 5)], lastDate, starts };
fs.writeFileSync('tests/fixtures/hko-month-starts.json', JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{') + '\n');
console.log(starts.length, 'month starts;', starts.filter((s) => s.leap).length, 'leap months; last date', lastDate);
console.log(starts.filter((s) => s.leap).map((s) => s.date + ' leap ' + s.month).join('\n'));
