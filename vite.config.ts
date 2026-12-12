/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/**
 * Генерирует dist/sw.js: список всех файлов сборки для офлайн-кэша и версию кэша
 * (хэш содержимого). Любое изменение сборки → новая версия → обновление у пользователя.
 */
function serviceWorker(): Plugin {
  return {
    name: 'darius-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const publicFiles = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icon.svg'];
      const all = ['./', ...files, ...publicFiles].map((f) => (f === './' ? f : `./${f}`));
      const hash = createHash('sha256');
      for (const f of files.sort()) {
        const item = bundle[f];
        hash.update(f);
        hash.update(item.type === 'chunk' ? item.code : item.source);
      }
      for (const f of publicFiles) hash.update(readFileSync(new URL(`./public/${f}`, import.meta.url)));
      const version = hash.digest('hex').slice(0, 12);
      const template = readFileSync(new URL('./src/sw-template.js', import.meta.url), 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(all)),
      });
    },
  };
}

// Относительный base: сайт работает по адресу https://<user>.github.io/darius/.
export default defineConfig({
  base: './',
  plugins: [serviceWorker()],
  build: { target: 'es2022' },
  test: { include: ['tests/**/*.test.ts'] },
});
