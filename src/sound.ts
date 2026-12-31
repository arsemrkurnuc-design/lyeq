/**
 * Sesler. iOS'ta 'ambient' oturumu başka uygulamanın sesiyle karışır, onu durdurmaz.
 * Medya öğesi ya da Media Session kullanılmaz. Sesler kapalıyken hiç ses oturumu açılmaz;
 * müziği kesmeyeceği garanti edilemeyen eski iOS sürümlerinde de hiç çalmaz.
 */
let ctx: AudioContext | null = null;
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export function audio() {
  const s = (navigator as any).audioSession; if (!s && ios) return null;
  try { if (s && !ctx) s.type = 'ambient'; return ctx ??= new AudioContext() } catch { return ctx = null }
}
const cache = new Map<string, Promise<AudioBuffer>>();
const load = (c: AudioContext, u: string) => { let b = cache.get(u); if (!b) { b = fetch(u).then(r => r.arrayBuffer()).then(x => c.decodeAudioData(x)); cache.set(u, b); b.catch(() => cache.delete(u)) } return b };
/** Baştaki sessizliği atla ki vuruş tam yerinde duyulsun */
const lead = (b: AudioBuffer) => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .04) i++; return Math.max(0, i / b.sampleRate - .002) };
/**
 * Sesleri verilen performance.now() anlarında çal.
 * Tarayıcı dokunuş olmadan sese izin vermiyorsa sessizce geçer; geç kalan vuruşlar atlanır.
 */
export async function play(urls: string[], at: number[], keep: () => boolean = () => false) {
  const c = audio(); if (!c) return;
  try {
    const [bufs] = await Promise.all([Promise.all(urls.map(u => load(c, u))), c.state === 'running' ? null : Promise.race([c.resume(), new Promise((_, no) => setTimeout(no, 900))])]);
    if (c.state !== 'running') return;
    bufs.forEach((b, i) => {
      const dt = (at[i] - performance.now()) / 1000; if (dt < -.05) return;
      const n = c.createBufferSource(), g = c.createGain(); n.buffer = b; g.gain.value = .8; n.connect(g).connect(c.destination); n.start(c.currentTime + Math.max(0, dt), lead(b));
    });
    // Başka bir ses beklenmiyorsa oturumu iş bitince bırak
    setTimeout(() => { if (!keep()) c.suspend().catch(() => {}) }, Math.max(0, at.at(-1)! - performance.now()) + 1100);
  } catch { /* ses olmadan devam */ }
}
