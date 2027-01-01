/* Derlemede doldurulur: SHELL (sürümlü dosyalar). Sesler burada değil, uygulama ünite ünite indirir (src/voice.ts). */
const A = 'lyet-app-1.0.0-dfaa494c93', SHELL = ["./assets/index-8bVnR65k.js","./assets/index-BuNZa5xn.css","./assets/mona-ext-9j65wPm8.woff2","./assets/mona-latin-DK-4eQ1f.woff2","./assets/tower-DOKyFQM1.mp3","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./licenses.txt","./manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(A).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('lyet-app-') && k !== A) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting() });
self.addEventListener('fetch', e => {
  const { request: q } = e, u = new URL(q.url);
  if (q.method !== 'GET' || !u.href.startsWith(self.registration.scope) || u.href.startsWith(self.registration.scope + 'audio/')) return;
  e.respondWith((async () => {
    const c = await caches.open(A);
    return (await c.match(q.mode === 'navigate' ? './index.html' : q, { ignoreSearch: true, ignoreVary: true })) || fetch(q);
  })());
});
