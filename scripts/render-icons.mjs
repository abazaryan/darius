// Рендерит PNG-иконки манифеста из SVG через headless Microsoft Edge (или BROWSER=путь к Chrome).
// public/icon.svg → icons/icon-192.png, icons/icon-512.png;
// public/icons/maskable.svg → icons/maskable-512.png, icons/apple-touch-icon.png.
// Запуск: npm run icons
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BROWSER = process.env.BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const pub = (p) => fileURLToPath(new URL(`../public/${p}`, import.meta.url));
const TARGETS = [
  { svg: 'icon.svg', size: 192, out: 'icons/icon-192.png' },
  { svg: 'icon.svg', size: 512, out: 'icons/icon-512.png' },
  { svg: 'icons/maskable.svg', size: 512, out: 'icons/maskable-512.png' },
  { svg: 'icons/maskable.svg', size: 180, out: 'icons/apple-touch-icon.png' },
];
const work = mkdtempSync(join(tmpdir(), 'darius-icons-'));
try {
  for (const t of TARGETS) {
    const html = join(work, 'icon.html');
    writeFileSync(html, `<!doctype html><html><body style="margin:0;background:transparent"><img src="${pathToFileURL(pub(t.svg)).href}" width="${t.size}" height="${t.size}" style="display:block"></body></html>`);
    const out = pub(t.out);
    execFileSync(BROWSER, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000', `--window-size=${t.size},${t.size}`, `--screenshot=${out}`, pathToFileURL(html).href], { stdio: 'ignore' });
    const png = readFileSync(out);
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    if (w !== t.size || h !== t.size) throw new Error(`${t.out}: ${w}x${h}, ожидалось ${t.size}`);
    console.log(`${t.out} ${w}x${h}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
