import { effect, signal } from '@preact/signals';
import { active, mutActive, settings } from './store';
import { workoutOpen } from './nav';
import p1 from './sounds/plate1.mp3';
import p2 from './sounds/plate2.mp3';
import p3 from './sounds/plate3.mp3';

/** Yalnızca antrenman sürerken akan saat */
export const now = signal(Date.now());
export const flash = signal(false);
let iv: ReturnType<typeof setInterval> | undefined;

/**
 * Sesler. iOS'ta 'ambient' oturumu başka uygulamanın sesiyle karışır, onu durdurmaz.
 * Medya öğesi ya da Media Session kullanılmaz. Sesler kapalıyken hiç ses oturumu açılmaz;
 * müziği kesmeyeceği garanti edilemeyen eski iOS sürümlerinde de hiç çalmaz.
 */
let ctx: AudioContext | null = null;
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function audio() {
  const s = (navigator as any).audioSession; if (!s && ios) return null;
  try { if (s && !ctx) s.type = 'ambient'; return ctx ??= new AudioContext() } catch { return ctx = null }
}
export function primeAudio() {
  if (!settings.value.sound) return;
  const c = audio(); if (c && c.state !== 'running') c.resume().catch(() => {});
}
let hits: Promise<AudioBuffer[]> | null = null;
const loadHits = (c: AudioContext) => hits ??= Promise.all([p1, p2, p3].map(async u => c.decodeAudioData(await (await fetch(u)).arrayBuffer()))).catch(e => { hits = null; throw e });
/** Baştaki sessizliği atla ki vuruş tam plaka otururken duyulsun */
const lead = (b: AudioBuffer) => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .04) i++; return Math.max(0, i / b.sampleRate - .002) };
/**
 * Üç plakanın bara oturma sesi. at: her vuruşun performance.now() anı.
 * Tarayıcı dokunuş olmadan sese izin vermiyorsa sessizce geçer; geç kalan vuruşlar atlanır.
 */
export async function clang(at: number[]) {
  if (!settings.value.clang) return;
  const c = audio(); if (!c) return;
  try {
    const [bufs] = await Promise.all([loadHits(c), c.state === 'running' ? null : Promise.race([c.resume(), new Promise((_, no) => setTimeout(no, 900))])]);
    if (c.state !== 'running') return;
    bufs.forEach((b, i) => {
      const dt = (at[i] - performance.now()) / 1000; if (dt < -.05) return;
      const n = c.createBufferSource(), g = c.createGain(); n.buffer = b; g.gain.value = .8; n.connect(g).connect(c.destination); n.start(c.currentTime + Math.max(0, dt), lead(b));
    });
    // Bip açık değilse ses oturumunu iş bitince bırak
    setTimeout(() => { if (!settings.value.sound) c.suspend().catch(() => {}) }, Math.max(0, at[2] - performance.now()) + 1100);
  } catch { /* ses olmadan devam */ }
}
export const clangNow = () => { const t = performance.now() + 60; clang([t, t + 170, t + 340]) };
export function beep() {
  if (!settings.value.sound || !ctx || ctx.state !== 'running') return;
  [0, .18, .36].forEach((d, i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + d;
    o.frequency.value = i === 2 ? 1175 : 880; o.connect(g).connect(ctx!.destination);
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
