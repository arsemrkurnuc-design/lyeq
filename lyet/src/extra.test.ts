import { expect, it } from 'vitest';
import { stretch } from './stretch';

it('yavaşlatma perdeyi bozmaz', () => {
  const R = 22050, f = 220, x = Float32Array.from({ length: R }, (_, i) => .5 * Math.sin((2 * Math.PI * f * i) / R) + .2 * Math.sin((2 * Math.PI * f * 3 * i) / R)), y = stretch(x, R, 1.45);
  expect(y.length / x.length).toBeGreaterThan(1.42); expect(y.length / x.length).toBeLessThan(1.5);
  const mid = y.subarray(5000, 25000); let z = 0; for (let i = 1; i < mid.length; i++) if (mid[i - 1] < 0 && mid[i] >= 0) z++; expect(Math.abs(z / (mid.length / R) - f)).toBeLessThan(8);
  let lo = 1; for (let i = 0; i + 200 < mid.length; i += 200) lo = Math.min(lo, Math.max(...mid.subarray(i, i + 200))); expect(lo).toBeGreaterThan(.3);
});
