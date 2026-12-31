import { effect, signal } from '@preact/signals';
import { render } from 'preact';
import './style.css';
import { tab, toast, workoutOpen, type Tab } from './nav';
import { boot, ready, settings, workouts } from './store';
import { clang, initTimers } from './timer';
import { Layers, Toast } from './ui';
import { Home } from './views/home';
import { Library } from './views/library';
import { Progress } from './views/progress';
import { MiniBar, WorkoutView } from './views/workout';

const TABS: [Tab, string][] = [['home', 'Workout'], ['lib', 'Exercises'], ['prog', 'Progress']];
let reload = false;
const update = signal<ServiceWorker | null>(null);

function App() {
  if (!ready.value) return null;
  const t = tab.value, deep = workoutOpen.value;
  return (
    <>
      <main class={`root ${deep ? 'behind' : ''}`}>
        <div class="views" key={t}>{t === 'home' ? <Home /> : t === 'lib' ? <Library /> : <Progress />}</div>
        <div class="bottom">
          {update.value && !deep && <button type="button" class="mini upd" onClick={() => { reload = true; update.value!.postMessage('skip') }}><span><b>New version ready</b></span><b>Update</b></button>}
          <MiniBar />
          <nav class="tabs">{TABS.map(([k, l]) => <button type="button" key={k} aria-current={k === t ? 'page' : undefined} onClick={() => { if (k === t) document.querySelector('.tabview')?.scrollTo({ top: 0, behavior: 'smooth' }); tab.value = k }}>{l}</button>)}</nav>
        </div>
      </main>
      <WorkoutView /><Layers /><Toast />
    </>
  );
}

/** Açılış: plakalar oturunca ve veriler hazır olunca perde açılır. Dokununca beklemeden geçer. */
const intro = signal(false);
function playIntro() {
  const el = document.getElementById('intro'); if (!el) return;
  const run = el.getAnimations({ subtree: true }); if (!run.length) { el.remove(); return }
  intro.value = true; let opened = false;
  const open = () => {
    if (opened || !ready.value) return; opened = true; el.classList.add('open'); intro.value = false;
    Promise.allSettled(el.getAnimations({ subtree: true }).map(a => a.finished)).then(() => setTimeout(() => el.remove(), 150));
  };
  // Vuruşlar animasyonla aynı saatte: her plakanın oturma anı
  effect(() => { if (!ready.value) return; const hit = run.filter(a => (a as CSSAnimation).animationName === 'i-p').slice(0, 3).map(a => performance.now() - Number(a.currentTime ?? 0) + Number(a.effect!.getComputedTiming().endTime)); if (hit.length === 3) clang(hit) });
  let settled = false;
  Promise.allSettled(run.map(a => a.finished)).then(() => { settled = true; open() });
  el.addEventListener('pointerdown', () => { settled = true; open() });
  effect(() => { if (ready.value && settled) queueMicrotask(open) });
}

effect(() => {
  const m = settings.value.theme, r = document.documentElement;
  if (m === 'auto') delete r.dataset.mode; else r.dataset.mode = m;
  const dark = m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name=theme-color]').forEach(x => x.remove());
  const el = document.createElement('meta'); el.name = 'theme-color'; el.content = dark || intro.value ? '#000000' : '#ffffff'; document.head.append(el);
  try { localStorage.setItem('lyeq-theme', m) } catch { /* önemsiz */ }
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { settings.value = { ...settings.value } });

initTimers();
boot().catch(e => { console.error(e); ready.value = true; toast('Couldn’t open your data. Close the app and open it again.') });
render(<App />, document.getElementById('app')!);
playIntro();

// İlk kayıttan sonra tarayıcıdan verileri kalıcı tutmasını iste
effect(() => { if (workouts.value.length === 1) navigator.storage?.persist?.().catch(() => {}) });

if ('serviceWorker' in navigator && window.top === window && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    const watch = (w: ServiceWorker | null) => { if (w) { const f = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) update.value = w }; f(); w.addEventListener('statechange', f) } };
    watch(reg.waiting); reg.addEventListener('updatefound', () => watch(reg.installing));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}) });
    navigator.serviceWorker.ready.then(r => setTimeout(() => r.active?.postMessage('images'), 3000));
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reload) { reload = false; location.reload() } });
}
