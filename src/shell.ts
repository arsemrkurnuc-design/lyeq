import { effect, signal, type Signal } from '@preact/signals';

/** Açılış: perde animasyonu ve veriler hazır olunca açılır. Dokununca beklemeden geçer. */
const intro = signal(false);
export function playIntro(ready: Signal<boolean>, hits: number, clang: (at: number[]) => void) {
  const el = document.getElementById('intro'); if (!el) return;
  const run = el.getAnimations({ subtree: true }); if (!run.length) { el.remove(); return }
  intro.value = true; let opened = false;
  const open = () => {
    if (opened || !ready.value) return; opened = true; el.classList.add('open'); intro.value = false;
    Promise.allSettled(el.getAnimations({ subtree: true }).map(a => a.finished)).then(() => setTimeout(() => el.remove(), 150));
  };
  // Vuruşlar animasyonla aynı saatte: her parçanın oturma anı
  effect(() => { if (!ready.value) return; const hit = run.filter(a => (a as CSSAnimation).animationName === 'i-p').slice(0, hits).map(a => performance.now() - Number(a.currentTime ?? 0) + Number(a.effect!.getComputedTiming().endTime)); if (hit.length === hits) clang(hit) });
  let settled = false;
  Promise.allSettled(run.map(a => a.finished)).then(() => { settled = true; open() });
  el.addEventListener('pointerdown', () => { settled = true; open() });
  effect(() => { if (ready.value && settled) queueMicrotask(open) });
}

export type Theme = 'auto' | 'light' | 'dark';
export function syncTheme(theme: () => Theme, key: string) {
  const mq = matchMedia('(prefers-color-scheme: dark)'), sys = signal(mq.matches);
  mq.addEventListener('change', () => { sys.value = mq.matches });
  effect(() => {
    const m = theme(), r = document.documentElement;
    if (m === 'auto') delete r.dataset.mode; else r.dataset.mode = m;
    const dark = m === 'dark' || (m === 'auto' && sys.value);
    document.querySelectorAll('meta[name=theme-color]').forEach(x => x.remove());
    const el = document.createElement('meta'); el.name = 'theme-color'; el.content = dark || intro.value ? '#000000' : '#ffffff'; document.head.append(el);
    try { localStorage.setItem(key, m) } catch { /* önemsiz */ }
  });
}

let reload = false;
export const update = signal<ServiceWorker | null>(null);
export const applyUpdate = () => { reload = true; update.value!.postMessage('skip') };
export function registerSw(then?: (w: ServiceWorker | null) => void) {
  if (!('serviceWorker' in navigator) || window.top !== window || !(location.protocol === 'https:' || location.hostname === 'localhost')) return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const watch = (w: ServiceWorker | null) => { if (w) { const f = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) update.value = w }; f(); w.addEventListener('statechange', f) } };
    watch(reg.waiting); reg.addEventListener('updatefound', () => watch(reg.installing));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}) });
    if (then) navigator.serviceWorker.ready.then(r => setTimeout(() => then(r.active), 3000));
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reload) { reload = false; location.reload() } });
}
