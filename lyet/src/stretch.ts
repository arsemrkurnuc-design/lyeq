/** Perdeyi bozmadan yavaşlatma (WSOLA): kısa parçaları, en iyi oturdukları yerden üst üste bindirir */
export function stretch(x: Float32Array, rate: number, k: number): Float32Array<ArrayBuffer> {
  const N = Math.round(rate * .032) & ~1, H = N >> 1, S = Math.round(rate * .009), n = Math.floor((x.length * k) / H), y = new Float32Array(Math.max(0, n * H + N)), w = new Float32Array(N);
  for (let i = 0; i < N; i++) w[i] = .5 - .5 * Math.cos((2 * Math.PI * i) / N);
  let prev = 0;
  for (let f = 0; f < n; f++) {
    const at = Math.round((f * H) / k); let p = at;
    if (f) { const want = prev + H; let best = -Infinity; for (let d = -S; d <= S; d += 2) { const q = at + d; if (q < 0 || q + H > x.length) continue; let c = 0, e = 1e-6; for (let i = 0; i < H; i += 4) { const a = x[want + i] ?? 0, b = x[q + i]; c += a * b; e += b * b } const v = c / Math.sqrt(e); if (v > best) { best = v; p = q } } }
    for (let i = 0; i < N; i++) y[f * H + i] += (x[p + i] ?? 0) * (f === 0 && i < H ? 1 : w[i]); prev = p;
  }
  return y;
}
