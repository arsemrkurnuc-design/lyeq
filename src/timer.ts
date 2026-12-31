import { effect, signal } from '@preact/signals';
import { active, mutActive, settings } from './store';
import { workoutOpen } from './nav';
import { audio, play } from './sound';
import p1 from './sounds/plate1.mp3';
import p2 from './sounds/plate2.mp3';
import p3 from './sounds/plate3.mp3';

/** Yalnızca antrenman sürerken akan saat */
export const now = signal(Date.now());
export const flash = signal(false);
let iv: ReturnType<typeof setInterval> | undefined;

export function primeAudio() {
  if (!settings.value.sound) return;
  const c = audio(); if (c && c.state !== 'running') c.resume().catch(() => {});
}
const PLATES = [p1, p2, p3];
export const clang = (at: number[]) => { if (settings.value.clang) play(PLATES, at, () => settings.value.sound) };
export const clangNow = () => { const t = performance.now() + 60; clang([t, t + 170, t + 340]) };
export function beep() {
  const ctx = settings.value.sound ? audio() : null; if (!ctx || ctx.state !== 'running') return;
  [0, .18, .36].forEach((d, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + d;
    o.frequency.value = i === 2 ? 1175 : 880; o.connect(g).connect(ctx.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .15);
    o.start(t); o.stop(t + .16);
  });
}

function tick() {
  now.value = Date.now();
  const t = active.value?.timer;
  if (t?.k === 'rest' && !t.rung && now.value >= t.end) {
    const late = now.value - t.end > 3000; // telefon kilitliyken bitmişse geç kalan uyarıyı çalma
    mutActive(a => { if (a.timer?.k === 'rest') a.timer.rung = true });
    if (!late) {
      beep(); try { navigator.vibrate?.([120, 80, 120]) } catch { /* iOS'ta yok */ }
      flash.value = true; setTimeout(() => { flash.value = false }, 900);
    }
  }
}

// Ekranı açık tut
let lock: any = null, want = false, busy = false;
async function wake(on: boolean) {
  want = on; if (busy) return;
  busy = true;
  try {
    if (want && !lock && document.visibilityState === 'visible') {
      const l = await (navigator as any).wakeLock?.request('screen');
      if (l) { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null }) }
    }
    if (!want && lock) { const l = lock; lock = null; await l.release() }
  } catch { lock = null } finally { busy = false }
}
export function initTimers() {
  effect(() => {
    const on = !!active.value;
    if (on && !iv) { tick(); iv = setInterval(tick, 250) }
    if (!on && iv) { clearInterval(iv); iv = undefined }
  });
  effect(() => { wake(!!active.value && workoutOpen.value && settings.value.awake) });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (iv) tick();
    wake(!!active.value && workoutOpen.value && settings.value.awake);
  });
}
