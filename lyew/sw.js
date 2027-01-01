/* Derlemede doldurulur: SHELL (sürümlü dosyalar). Tanıma modeli burada değil, uygulama onu isteyince indirir. */
const A = 'lyew-app-1.0.0-0a71ee1d3f', SHELL = ["./assets/index-BxfZabSC.css","./assets/index-vhhb0ax5.js","./assets/mona-ext-9j65wPm8.woff2","./assets/mona-latin-DK-4eQ1f.woff2","./assets/names-B7Ay-CS6.bin","./assets/see.worker-sH0miNQR.js","./assets/slice-CP4_SVez.mp3","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./licenses.txt","./manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(A).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('lyew-app-') && k !== A) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting() });
self.addEventListener('fetch', e => {
  const { request: q } = e, u = new URL(q.url);
  if (q.method !== 'GET' || !u.href.startsWith(self.registration.scope) || u.href.startsWith(self.registration.scope + 'model/')) return;
  e.respondWith((async () => {
    const c = await caches.open(A);
    return (await c.match(q.mode === 'navigate' ? './index.html' : q, { ignoreSearch: true, ignoreVary: true })) || fetch(q);
  })());
});
