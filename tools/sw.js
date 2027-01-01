/* Derlemede doldurulur: SHELL (sürümlü dosyalar) ve IMAGES (hareket fotoğrafları) */
const VERSION = '__VERSION__', SHELL = __SHELL__, IMAGES = __IMAGES__;
const A = `lyeq-app-${VERSION}`, I = 'lyeq-img-__IMGHASH__', R = 'lyeq-art';
self.addEventListener('install', e => e.waitUntil(caches.open(A).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('lyeq-') && ![A, I, R].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));
let filling = false;
async function fill() {
  if (filling) return; filling = true;
  try {
    const c = await caches.open(I), have = new Set((await c.keys()).map(r => r.url));
    const todo = IMAGES.filter(u => !have.has(new URL(u, self.registration.scope).href));
    const next = async () => { let u; while ((u = todo.shift())) { const r = await fetch(u).catch(() => null); if (r && r.ok) await c.put(u, r); else if (!r) return } };
    await Promise.all([next(), next(), next(), next()]);
  } finally { filling = false }
}
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); if (e.data === 'images') e.waitUntil(fill()) });
self.addEventListener('fetch', e => {
  const { request: q } = e; if (q.method !== 'GET') return;
  const u = new URL(q.url); if (/^(lyew|lyet)\//.test(u.href.slice(self.registration.scope.length))) return; // kardeş uygulamaların kendi katmanı var
  if (u.origin === location.origin && u.href.startsWith(self.registration.scope)) {
    e.respondWith((async () => {
      if (q.mode === 'navigate') return (await caches.match('./index.html', { cacheName: A, ignoreVary: true })) || fetch(q);
      const hit = await caches.match(q, { ignoreSearch: true, ignoreVary: true }); if (hit) return hit;
      const r = await fetch(q);
      if (r.ok && r.status === 200 && u.pathname.includes('/img/')) { const c = r.clone(); e.waitUntil(caches.open(I).then(x => x.put(q, c)).catch(() => {})) }
      return r;
    })());
  } else if (q.destination === 'image' && /mzstatic\.com$|scdn\.co$|spotifycdn\.com$|ytimg\.com$/.test(u.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(R), hit = await c.match(q); if (hit) return hit;
      const r = await fetch(q); if (r.ok || r.type === 'opaque') e.waitUntil(c.put(q, r.clone()).catch(() => {})); return r;
    })());
  }
});
