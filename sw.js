/* Derlemede doldurulur: SHELL (sürümlü dosyalar) ve IMAGES (hareket fotoğrafları) */
const VERSION = '1.0.0-ef3d3097a9', SHELL = ["./assets/index-C0JK6B8S.js","./assets/index-DiSqscPf.css","./assets/mona-ext-9j65wPm8.woff2","./assets/mona-latin-DK-4eQ1f.woff2","./assets/plate1-Cwoi_kn4.mp3","./assets/plate2-DSopime8.mp3","./assets/plate3-DDJ6LSOF.mp3","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./img/thumbs.webp","./index.html","./manifest.webmanifest"], IMAGES = ["./img/ab-wheel.webp","./img/alternate-curl.webp","./img/arnold-press.webp","./img/back-extension.webp","./img/barbell-curl.webp","./img/barbell-row.webp","./img/barbell-shrug.webp","./img/bench-dip.webp","./img/bench-press.webp","./img/bicycle-crunch.webp","./img/bike.webp","./img/bodyweight-squat.webp","./img/bulgarian-split-squat.webp","./img/cable-crossover.webp","./img/cable-crunch.webp","./img/cable-curl.webp","./img/cable-kickback.webp","./img/cable-lateral-raise.webp","./img/cable-pull-through.webp","./img/cable-rear-fly.webp","./img/chest-dip.webp","./img/chest-press-machine.webp","./img/chest-supported-row.webp","./img/chin-up.webp","./img/close-grip-bench.webp","./img/close-lat-pulldown.webp","./img/concentration-curl.webp","./img/crunch-machine.webp","./img/crunch.webp","./img/db-bench-press.webp","./img/db-calf-raise.webp","./img/db-curl.webp","./img/db-fly.webp","./img/db-lunge.webp","./img/db-overhead-extension.webp","./img/db-rdl.webp","./img/db-row.webp","./img/db-shoulder-press.webp","./img/db-shrug.webp","./img/dead-bug.webp","./img/deadlift.webp","./img/decline-bench-press.webp","./img/decline-crunch.webp","./img/decline-db-press.webp","./img/dip-machine.webp","./img/elliptical.webp","./img/ez-curl.webp","./img/face-pull.webp","./img/farmers-walk.webp","./img/front-raise.webp","./img/front-squat.webp","./img/glute-bridge.webp","./img/glute-ham-raise.webp","./img/glute-kickback.webp","./img/goblet-squat.webp","./img/good-morning.webp","./img/hack-squat.webp","./img/hammer-curl.webp","./img/hanging-leg-raise.webp","./img/high-row-machine.webp","./img/hip-abduction.webp","./img/hip-adduction.webp","./img/hip-thrust.webp","./img/incline-bench-press.webp","./img/incline-curl.webp","./img/incline-db-fly.webp","./img/incline-db-press.webp","./img/incline-machine-press.webp","./img/incline-push-up.webp","./img/incline-walk.webp","./img/inverted-row.webp","./img/jump-rope.webp","./img/kettlebell-swing.webp","./img/kickback.webp","./img/knee-raise.webp","./img/lat-pulldown.webp","./img/lateral-raise.webp","./img/leg-extension.webp","./img/leg-press-calf.webp","./img/leg-press.webp","./img/low-cable-fly.webp","./img/lying-leg-curl.webp","./img/lying-leg-raise.webp","./img/mountain-climber.webp","./img/one-arm-overhead-extension.webp","./img/one-arm-pulldown.webp","./img/one-arm-pushdown.webp","./img/overhead-cable-curl.webp","./img/overhead-press.webp","./img/overhead-rope-extension.webp","./img/pallof-press.webp","./img/pec-deck.webp","./img/plank.webp","./img/plate-raise.webp","./img/preacher-curl.webp","./img/preacher-machine.webp","./img/pull-up.webp","./img/pullover.webp","./img/push-press.webp","./img/push-up.webp","./img/rack-pull.webp","./img/rear-delt-fly.webp","./img/reverse-crunch.webp","./img/reverse-curl.webp","./img/reverse-lunge.webp","./img/reverse-pec-deck.webp","./img/romanian-deadlift.webp","./img/rope-hammer-curl.webp","./img/rope-pushdown.webp","./img/row-machine.webp","./img/rowing.webp","./img/russian-twist.webp","./img/seated-barbell-press.webp","./img/seated-calf-raise.webp","./img/seated-lateral-raise.webp","./img/seated-leg-curl.webp","./img/seated-row.webp","./img/shoulder-press-machine.webp","./img/side-plank.webp","./img/single-leg-bridge.webp","./img/skull-crusher.webp","./img/smith-incline.webp","./img/smith-squat.webp","./img/spider-curl.webp","./img/squat.webp","./img/stairmaster.webp","./img/standing-calf-raise.webp","./img/step-up.webp","./img/straight-arm-pulldown.webp","./img/sumo-deadlift.webp","./img/t-bar-row.webp","./img/trap-bar-deadlift.webp","./img/treadmill.webp","./img/triceps-dip.webp","./img/triceps-pushdown.webp","./img/underhand-pulldown.webp","./img/upright-row.webp","./img/walking-lunge.webp","./img/wood-chop.webp","./img/wrist-curl.webp"];
const A = `lyeq-app-${VERSION}`, I = 'lyeq-img-bf77fe7e70', R = 'lyeq-art';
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
