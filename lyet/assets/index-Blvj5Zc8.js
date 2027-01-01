/* Lyeq'in eski sürümü bu adreste kendi sayfasını açıyordu; onun istediği dosyanın yerinde bu var: Lyeq'i güncelle, sayfayı yeniden aç. */
(async () => {
  const again = () => { let n = 0; try { n = +sessionStorage.getItem('lyet-shim') || 0; sessionStorage.setItem('lyet-shim', n + 1) } catch { /* sayaçsız */ } if (n < 3) location.reload() };
  const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(new URL('../', new URL('./', location.href)).href);
  if (!r) return again();
  const over = setTimeout(async () => { await r.unregister(); again() }, 2e4);
  navigator.serviceWorker.addEventListener('controllerchange', () => { clearTimeout(over); again() });
  const go = w => { if (!w) return; const f = () => w.state === 'installed' && w.postMessage('skip'); f(); w.addEventListener('statechange', f) };
  r.addEventListener('updatefound', () => go(r.installing)); go(r.waiting); go(r.installing); r.update().catch(() => {});
})();
