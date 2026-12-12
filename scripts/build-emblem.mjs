// Строит эмблему Darius: восьмиконечная звезда (руб аль-хизб) с полной луной «Бадр»
// и имя «داریوش» (Дариуш) шрифтом Aref Ruqaa Bold (OFL-1.1), переведённое в кривые.
// Текст складывается HarfBuzz (правильные соединения букв), поэтому на устройстве шрифт не нужен.
//
// Пишет: public/icon.svg (скруглённая, purpose any), public/icons/maskable.svg (в безопасной зоне),
// src/ui/emblem.ts (та же эмблема для шапки приложения). Затем: npm run icons → PNG.
// Запуск: npm run emblem
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as hb from 'harfbuzzjs';

const require = createRequire(import.meta.url);
const FONT = require.resolve('@expo-google-fonts/aref-ruqaa/700Bold/ArefRuqaa_700Bold.ttf');
const NAME = 'داریوش';
const BG = '#1F2A44';
const GOLD = '#E0BE55';

/** Текст → один SVG-путь, вписанный в рамку maxW×maxH с центром (cx, cy), в координатах 0–96. */
function textPath(text, cx, cy, maxW, maxH) {
  const data = readFileSync(FONT);
  const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
  const font = new hb.Font(face);
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(font, buf);
  const infos = buf.getGlyphInfos();
  const pos = buf.getGlyphPositions();
  const glyphs = [];
  const pts = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < infos.length; i++) {
    const ox = x + pos[i].xOffset;
    const oy = y + pos[i].yOffset;
    const cmds = [];
    for (const [, cmd, args] of font.glyphToPath(infos[i].codepoint).matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
      const nums = args.trim() ? args.trim().split(/[\s,]+/).map(Number) : [];
      const xy = [];
      for (let k = 0; k < nums.length; k += 2) {
        xy.push([nums[k] + ox, nums[k + 1] + oy]);
        pts.push(xy.at(-1));
      }
      cmds.push([cmd, xy]);
    }
    glyphs.push(cmds);
    x += pos[i].xAdvance;
    y += pos[i].yAdvance;
  }
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min(maxW / (maxX - minX), maxH / (maxY - minY));
  const tx = cx - ((minX + maxX) / 2) * s;
  const ty = cy + ((minY + maxY) / 2) * s; // ось Y шрифта направлена вверх
  const r = (v) => Math.round(v * 10) / 10;
  return glyphs
    .flat()
    .map(([cmd, xy]) => cmd + xy.map(([px, py]) => `${r(px * s + tx)} ${r(-py * s + ty)}`).join(' '))
    .join('');
}

const name = textPath(NAME, 48, 76, 62, 23);
// Звезда из двух квадратов и Бадр в центре; имя под звездой.
const art = `<g fill="none" stroke="${GOLD}" stroke-width="2.2" stroke-linejoin="round"><rect x="32" y="19" width="32" height="32"/><rect x="32" y="19" width="32" height="32" transform="rotate(45 48 35)"/></g><circle cx="48" cy="35" r="9" fill="${GOLD}"/><path fill="${GOLD}" d="${name}"/>`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="21" fill="${BG}"/>${art}</svg>\n`;
// Maskable: фон на весь квадрат, рисунок уменьшен в круг безопасной зоны (радиус 40%).
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${BG}"/><g transform="translate(48 48) scale(.7) translate(-48 -50.5)">${art}</g></svg>\n`;

writeFileSync(new URL('../public/icon.svg', import.meta.url), icon);
writeFileSync(new URL('../public/icons/maskable.svg', import.meta.url), maskable);
writeFileSync(
  new URL('../src/ui/emblem.ts', import.meta.url),
  `// Сгенерировано scripts/build-emblem.mjs — не править вручную.\n` +
    `// Эмблема: звезда руб аль-хизб с полной луной и имя «Дариуш» (Aref Ruqaa, OFL-1.1) в кривых.\n` +
    `export const emblem = ${JSON.stringify(icon.trim().replace('<svg ', '<svg aria-hidden="true" focusable="false" '))};\n`,
);
console.log(`Эмблема записана: путь имени ${name.length} символов`);
