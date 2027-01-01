import { expect, it, vi } from 'vitest';
import { stretch } from './stretch';
vi.stubGlobal('__FIRE__', { apiKey: '', projectId: '' });

it('yavaşlatma perdeyi bozmaz', () => {
  const R = 22050, f = 220, x = Float32Array.from({ length: R }, (_, i) => .5 * Math.sin((2 * Math.PI * f * i) / R) + .2 * Math.sin((2 * Math.PI * f * 3 * i) / R)), y = stretch(x, R, 1.45);
  expect(y.length / x.length).toBeGreaterThan(1.42); expect(y.length / x.length).toBeLessThan(1.5);
  const mid = y.subarray(5000, 25000); let z = 0; for (let i = 1; i < mid.length; i++) if (mid[i - 1] < 0 && mid[i] >= 0) z++; expect(Math.abs(z / (mid.length / R) - f)).toBeLessThan(8);
  let lo = 1; for (let i = 0; i + 200 < mid.length; i += 200) lo = Math.min(lo, Math.max(...mid.subarray(i, i + 200))); expect(lo).toBeGreaterThan(.3);
});
it('haftalık sıralama', async () => {
  const { table, fixCode } = await import('./net'), p = (name: string, week: string, pts: number, prev = 0, streak = 1) => ({ uid: name, name, code: 'AAAAAA', week, pts, prev, streak, day: 3, t: 0 });
  const r = table([p('geçen', '2026-12-28', 90, 5), p('bu', '2027-01-04', 40, 70), p('eski', '2026-12-07', 300), p('eş', '2027-01-04', 40, 0, 4), p('ileri', '2027-01-11', 7, 40)], '2027-01-06');
  expect(r.map(x => [x.name, x.now, x.before, x.place])).toEqual([['eş', 40, 0, 1], ['bu', 40, 70, 1], ['ileri', 7, 40, 3], ['eski', 0, 0, 4], ['geçen', 0, 90, 4]]); expect(fixCode(' ab-c2 3x9')).toBe('ABC23X');
});
