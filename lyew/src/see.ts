import { signal } from '@preact/signals';
import { rank, type Names } from './logic';
import model from './model.json';
import names from './names.json';
import bin from './names.bin?url';

/**
 * Fotoğraf tanıma tamamen telefonda çalışır; fotoğraf hiçbir yere gönderilmez.
 * Model bir kez iner, parça parça saklanır: bağlantı koparsa kaldığı yerden sürer.
 */
const CACHE = `lyew-model-${model.v}`, PARTS = model.parts as [string, number][];
export const TOTAL = PARTS.reduce((a, p) => a + p[1], 0);
export type State = 'unknown' | 'none' | 'loading' | 'ready' | 'failed';
export const state = signal<State>('unknown'), got = signal(0);
const mem = new Map<string, ArrayBuffer>();
const url = (n: string) => new URL(`model/${n}?${model.v}`, document.baseURI).href;
const box = () => caches.open(CACHE);

export async function check() {
  if (state.value !== 'unknown') return;
  try { const c = await box(), have = new Set((await c.keys()).map(r => r.url)); if (state.value === 'unknown') state.value = PARTS.every(([n]) => have.has(url(n))) ? 'ready' : 'none' } catch { state.value = 'none' }
}
let job: Promise<void> | null = null;
export function download() {
  return job ??= (async () => {
    state.value = 'loading'; got.value = 0;
    try {
      const c = await box().catch(() => null), have = new Set(c ? (await c.keys()).map(r => r.url) : []);
      const left = PARTS.filter(([n, z]) => { const h = have.has(url(n)) || mem.has(n); if (h) got.value += z; return !h });
      const next = async () => {
        for (let p; (p = left.shift());) {
          const r = await fetch(url(p[0])); if (!r.ok || !r.body) throw new Error(String(r.status));
          const rd = r.body.getReader(), b = new Uint8Array(p[1]); let o = 0;
          for (let k; !(k = await rd.read()).done;) { if (o + k.value.length > b.length) throw new Error('size'); b.set(k.value, o); o += k.value.length; got.value += k.value.length }
          if (o !== p[1]) throw new Error('size');
          try { await c!.put(url(p[0]), new Response(b)) } catch { mem.set(p[0], b.buffer) } // saklanamıyorsa bu oturumda kullan
        }
      };
      // Biri koparsa ötekiler ellerindeki parçayı bitirsin: sonraki deneme kaldığı yerden sürer
      const bad = (await Promise.allSettled([next(), next(), next()])).find(x => x.status === 'rejected'); if (bad) throw bad.reason;
      navigator.storage?.persist?.().catch(() => {});
      for (const k of await caches.keys().catch(() => [])) if (k.startsWith('lyew-model-') && k !== CACHE) await caches.delete(k);
      state.value = 'ready';
    } catch (e) { console.warn('model', e); state.value = 'failed' } finally { job = null }
  })();
}
export async function forget() { stop(); mem.clear(); await caches.delete(CACHE).catch(() => {}); state.value = 'none'; got.value = 0 }

// —— Çalıştırma ——
let w: Worker | null = null, up: Promise<void> | null = null, idle: ReturnType<typeof setTimeout> | undefined, n = 0;
const wait = new Map<number, { ok: (x: any) => void; no: (e: Error) => void }>();
const call = (m: object, t: Transferable[]) => new Promise<any>((ok, no) => { const id = ++n; wait.set(id, { ok, no }); w!.postMessage({ ...m, id }, t) });
export function stop() { clearTimeout(idle); w?.terminate(); w = null; up = null; wait.forEach(x => x.no(new Error('stopped'))); wait.clear() }
/** Belleği boşuna tutma: iki dakika kullanılmazsa kapat */
const rest = () => { clearTimeout(idle); idle = setTimeout(stop, 12e4) };
async function read(p: string) {
  if (mem.has(p)) return mem.get(p)!;
  const r = await (await box()).match(url(p)); if (!r) { state.value = 'none'; throw new Error('missing') } return r.arrayBuffer();
}
export function warm() {
  rest();
  return up ??= (async () => {
    w = new Worker(new URL('./see.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { const x = wait.get(data.id); wait.delete(data.id); if (data.err) x?.no(new Error(data.err)); else x?.ok(data.out) };
    w.onerror = e => { const er = new Error(e.message); wait.forEach(x => x.no(er)); wait.clear() };
    const join = async (l: [string, number][]) => { const b = new Uint8Array(l.reduce((a, p) => a + p[1], 0)); let o = 0; for (const [p, z] of l) { b.set(new Uint8Array(await read(p)), o); o += z } return b.buffer };
    const zip = await join(PARTS.filter(p => p[0][0] === 'r')), wasm = await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const m = await join(PARTS.filter(p => p[0][0] === 'm'));
    await call({ model: m, wasm }, [m, wasm]);
  })().catch(e => { stop(); throw e });
}
let weights: Promise<Int8Array> | null = null;
export interface Spot { x: number; y: number; s: number }
/** Görüntünün tamamını ya da seçilen karesini tanı. Yemek görünmüyorsa null. */
export async function look(im: HTMLImageElement, c?: Spot) {
  await warm();
  weights ??= fetch(bin).then(r => r.arrayBuffer()).then(b => new Int8Array(b)); weights.catch(() => { weights = null });
  const W = im.naturalWidth, H = im.naturalHeight, z = c ? c.s : 0;
  const r = await call({ x: pixels(im, c ? [c.x - z / 2, c.y - z / 2, z, z] : [0, 0, W, H]) }, []); rest();
  return rank(r, names as Names, await weights);
}
function pixels(im: CanvasImageSource, [x, y, w, h]: number[]) {
  // Yarıya indire indire küçült: tek adımda küçültmek ince ayrıntıyı bozar
  let src = im, sw = w, sh = h, sx = x, sy = y;
  while (sw > 448 && sh > 448) {
    const k = document.createElement('canvas'); k.width = Math.round(sw / 2); k.height = Math.round(sh / 2);
    k.getContext('2d')!.drawImage(src, sx, sy, sw, sh, 0, 0, k.width, k.height); src = k; sx = sy = 0; sw = k.width; sh = k.height;
  }
  const k = document.createElement('canvas'); k.width = k.height = 224; const g = k.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high';
  g.drawImage(src, sx, sy, sw, sh, 0, 0, 224, 224);
  const p = g.getImageData(0, 0, 224, 224).data, N = 224 * 224, o = new Float32Array(3 * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) o[j * N + i] = p[i * 4 + j] / 127.5 - 1;
  return o;
}
