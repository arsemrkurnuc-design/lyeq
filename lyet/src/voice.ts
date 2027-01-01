import { signal } from '@preact/signals';
import { audio } from '../../src/sound';
import index from './audio.json';
import { stretch } from './stretch';
import { UNITS } from './course';

/**
 * Seslendirme. Her ünitenin sesleri tek dosyada, sırayla durur: dersler (kelimeler, cümleler), sonra diyalog.
 * Dosya ilk gerektiğinde iner, telefonda kalır ve internetsiz çalışır.
 */
const IX = index as Record<string, { f: string; n: number[] }>;
export const TOTAL = Object.values(IX).reduce((a, u) => a + u.n.reduce((x, y) => x + y, 0), 0);
const spot = (() => { const m = new Map<string, [number, number, number]>(); return () => { if (!m.size) for (const u of UNITS) { const n = IX[u.n]?.n ?? []; let i = 0, at = 0; const add = (id: string) => { m.set(id, [u.n, at, n[i] ?? 0]); at += n[i++] ?? 0 }; u.lessons.forEach((l, k) => { l.words.forEach((_, j) => add(`w.${u.n}.${k}.${j}`)); l.lines.forEach((_, j) => add(`s.${u.n}.${k}.${j}`)) }); u.talk.turns.forEach((_, j) => add(`t.${u.n}.${j}`)) } return m } })();

const KEEP = 'lyet-voice', mem = new Map<number, Promise<ArrayBuffer>>(), url = (u: number) => `audio/${IX[u].f}`;
/** İnen ünite sayısı */
export const have = signal<Set<number>>(new Set());
export const pulling = signal(false);
const box = () => ('caches' in window ? caches.open(KEEP).catch(() => null) : Promise.resolve(null));
async function fetchUnit(u: number) {
  const c = await box(), hit = await c?.match(url(u)); if (hit) { mark(u); return hit.arrayBuffer() }
  const r = await fetch(url(u)); if (!r.ok) throw new Error(String(r.status));
  const copy = r.clone(), b = await r.arrayBuffer(); if (c) await c.put(url(u), copy).then(() => mark(u), () => {}); return b;
}
const mark = (u: number) => { if (!have.value.has(u)) have.value = new Set([...have.value, u]) };
export function load(u: number): Promise<ArrayBuffer> {
  if (!IX[u]) return Promise.reject(new Error('yok'));
  let p = mem.get(u); if (!p) { p = fetchUnit(u); mem.set(u, p); p.catch(() => mem.delete(u)); if (mem.size > 8) mem.delete(mem.keys().next().value!) } return p;
}
/** Telefonda hangi üniteler var; eski sürümün dosyalarını at */
export async function scan() {
  const c = await box(); if (!c) return; const names = new Map(Object.entries(IX).map(([u, x]) => [x.f, Number(u)])), s = new Set<number>();
  for (const k of await c.keys()) { const u = names.get(k.url.split('/').at(-1)!); if (u) s.add(u); else await c.delete(k) } have.value = s;
}
export async function pull(list: number[], onFail?: () => void) {
  if (pulling.value) return; pulling.value = true;
  try { const q = list.filter(u => IX[u] && !have.value.has(u)); await Promise.all([0, 1, 2].map(async () => { for (let u = q.shift(); u && pulling.value; u = q.shift()) await fetchUnit(u) })) } catch { onFail?.() } finally { pulling.value = false }
}
export async function forget() { pulling.value = false; await caches.delete(KEEP); mem.clear(); have.value = new Set() }

let own: AudioContext | null = null, mix = () => false, node: AudioBufferSourceNode | null = null, turn = 0;
export const setMix = (f: () => boolean) => { mix = f };
/** iOS'ta 'playback' sessiz tuşu kapalıyken de duyulur ama müziği durdurur; karışsın denirse 'ambient' */
function ctx() {
  const s = (navigator as any).audioSession, c = audio() ?? (() => { try { return own ??= new AudioContext() } catch { return null } })();
  try { if (s) s.type = mix() ? 'ambient' : 'playback' } catch { /* eski sürüm */ } return c;
}
/** Dokunuşun içinde çağrılmalı: iOS sesi ancak o zaman açar */
export function prime() { const c = ctx(); if (c && c.state !== 'running') c.resume().catch(() => {}) }
/** Ders bitti: sesi bırak ki telefondaki müzik geri gelebilsin */
export function rest() { stop(); const c = ctx(); setTimeout(() => { if (!node) c?.suspend().catch(() => {}) }, 700) }
export const playing = signal<string | null>(null);
export const mute = signal<string | null>(null);
export function stop() { turn++; const n = node; node = null; playing.value = null; try { n?.stop() } catch { /* bitmiş */ } }
const bufs = new Map<string, AudioBuffer>();
async function decode(c: AudioContext, id: string) {
  let b = bufs.get(id); if (b) return b;
  const at = spot().get(id); if (!at || !at[2]) throw new Error('yok'); const f = await load(at[0]);
  b = await c.decodeAudioData(f.slice(at[1], at[1] + at[2])); bufs.set(id, b); if (bufs.size > 60) bufs.delete(bufs.keys().next().value!); return b;
}
/** Bitince çözülür. Ses çalınamazsa false */
export async function say(id: string, slow = false): Promise<boolean> {
  stop(); const me = turn, c = ctx(); if (!c) { mute.value = id; return false }
  playing.value = id;
  try {
    if (c.state !== 'running') await Promise.race([c.resume(), new Promise((_, no) => setTimeout(() => no(new Error('izin')), 1200))]);
    let b = await decode(c, id); if (me !== turn) return false;
    if (slow) { const d = stretch(b.getChannelData(0), b.sampleRate, 1.45), x = c.createBuffer(1, d.length, b.sampleRate); x.copyToChannel(d, 0); b = x }
    return await new Promise<boolean>(ok => { const n = c.createBufferSource(); n.buffer = b; n.connect(c.destination); n.onended = () => { if (node === n) { node = null; playing.value = null } ok(me === turn) }; node = n; mute.value = null; n.start() });
  } catch (e: any) { if (me === turn) { playing.value = null; mute.value = e?.message !== 'izin' ? id : null } return false }
}
/** Sonraki sorunun sesi beklemeden çalsın */
export const ready = (id: string) => { const at = spot().get(id); if (at) load(at[0]).catch(() => {}) };
export async function chime(good: boolean) {
  const c = ctx(); if (!c || c.state !== 'running') return;
  const t = c.currentTime, tone = (f: number, at: number, len: number, v: number) => { const o = c.createOscillator(), h = c.createOscillator(), g = c.createGain(), k = c.createGain(); o.frequency.value = f; h.frequency.value = f * 3.01; k.gain.value = .12; o.connect(g); h.connect(k).connect(g); g.connect(c.destination); g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(v, t + at + .006); g.gain.exponentialRampToValueAtTime(.0008, t + at + len); o.start(t + at); h.start(t + at); o.stop(t + at + len); h.stop(t + at + len) };
  if (good) { tone(784, 0, .28, .1); tone(1175, .075, .42, .1) } else tone(196, 0, .24, .14);
}
