/** Регистрирует service worker и показывает плашку, когда готова новая версия. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      const offer = (worker: ServiceWorker) => showUpdate(() => worker.postMessage('skip-waiting'));
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
        });
      });
      // Проверять обновление при каждом возвращении в приложение.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    } catch {
      /* без service worker приложение просто работает онлайн */
    }
  });
}

function showUpdate(apply: () => void): void {
  if (document.querySelector('.update')) return;
  const bar = document.createElement('div');
  bar.className = 'update';
  bar.setAttribute('role', 'status');
  bar.innerHTML = '<span>Доступна новая версия</span><button class="btn" type="button">Обновить</button>';
  bar.querySelector('button')!.addEventListener('click', apply);
  document.body.append(bar);
}
