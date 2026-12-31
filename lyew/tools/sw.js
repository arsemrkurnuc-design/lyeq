/* Derlemede doldurulur: SHELL (sürümlü dosyalar). Tanıma modeli burada değil, uygulama onu isteyince indirir. */
const A = 'lyew-app-__VERSION__', SHELL = __SHELL__;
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
