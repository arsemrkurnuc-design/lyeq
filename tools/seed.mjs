// Test verisi: 12 haftalık gerçekçi geçmiş, yedek dosyası biçiminde
export function seed(now = Date.now(), weeks = 12) {
  const D = 864e5, P = {
    push: ['Push', [['bench-press', 60, 8, 4], ['incline-db-press', 20, 10, 3], ['db-shoulder-press', 16, 10, 3], ['lateral-raise', 8, 14, 4], ['rope-pushdown', 20, 12, 3]]],
    pull: ['Pull', [['lat-pulldown', 50, 10, 4], ['barbell-row', 50, 8, 3], ['seated-row', 45, 10, 3], ['face-pull', 15, 15, 3], ['ez-curl', 25, 10, 3]]],
    legs: ['Legs', [['squat', 80, 7, 4], ['romanian-deadlift', 70, 9, 3], ['leg-press', 140, 11, 3], ['lying-leg-curl', 35, 12, 3], ['standing-calf-raise', 60, 14, 4]]],
  };
  const ws = []; let k = 0; const base = new Date(now); base.setHours(18, 30, 0, 0);
  for (let d = weeks * 7 - 1; d >= 1; d--) {
    if (![0, 2, 4].includes(d % 7) || d % 23 === 0) continue;
    const id = Object.keys(P)[k % 3], wk = Math.floor((weeks * 7 - d) / 7), t = base.getTime() - d * D; k++;
    ws.push({ id: `s${d}`, name: P[id][0], tpl: id, start: t, end: t + (52 + (k * 7) % 21) * 6e4, note: k % 5 ? '' : 'Slept badly, still a good one.', shots: [],
      songs: k % 2 ? [{ id: `a${k}`, title: 'Till I Collapse', artist: 'Eminem' }, { id: `b${k}`, title: 'Islak Islak', artist: 'Barış Manço' }] : [],
      entries: P[id][1].map(([ex, w, r, n], i) => ({ id: `e${d}${i}`, ex, mode: 'std', note: ex === 'bench-press' && k % 4 === 1 ? 'Feet back, grip two fingers wider' : '', rest: 120, lo: r - 2, hi: r, base: n,
        sets: Array.from({ length: n }, (_, j) => ({ id: `z${d}${i}${j}`, type: 'n', done: true, w: Math.round((w + Math.floor(wk * (w > 40 ? .9 : .3)) * 2.5 * .6) / 2.5) * 2.5, r: r - (j > 1 ? 1 : 0), s: null, d: null, t: {}, at: t + (i * 9 + j * 3) * 6e4, dur: 35 })) })) });
  }
  const T = Object.entries(P).map(([id, [name, l]]) => ({ id, name, items: l.map(([ex, , r, n], i) => ({ id: `${id}${i}`, ex, sets: n, lo: r - 2, hi: r, rest: 120 })) }));
  return JSON.stringify({ app: 'lyeq', v: 1, at: now, workouts: ws, templates: T, exercises: [], images: {} });
}
