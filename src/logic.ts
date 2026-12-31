import type { Entry, Exercise, Field, ModeId, SetRow, SetType, Template, TplItem, Workout } from './types';
import { SMALL } from './data';
import { addDays, clock, DAY, num, uid, weekStart } from './util';

export const FIELDS: Record<Exercise['kind'], Field[]> = { w: ['w', 'r'], b: ['w', 'r'], t: ['s'], c: ['s', 'd'], wt: ['w', 's'] };
export const LABEL: Record<Field, string> = { w: 'kg', r: 'reps', s: 'time', d: 'km' };

export const e1rm = (w: number, r: number) => (w > 0 && r > 0 ? (r === 1 ? w : w * (1 + Math.min(r, 15) / 30)) : 0);
/** Dambıllar 10 kg altında 1'er, üstünde 2,5'er artar */
export const stepOf = (ex?: Exercise, w = 20) => (ex?.equip === 'Dumbbell' && w < 10 ? 1 : 2.5);
export const roundTo = (w: number, step: number) => Math.max(step, Math.round(w / step) * step);
export const near = (w: number, ex: Exercise) => roundTo(w, stepOf(ex, w));
export const work = (e: Entry) => e.sets.filter(s => s.done && s.type !== 'w');

export type Hist = { w: Workout; e: Entry };
/** Hareket → en yeniden eskiye geçmiş */
export function indexHistory(ws: Workout[]) {
  const m = new Map<string, Hist[]>();
  for (const w of [...ws].sort((a, b) => b.start - a.start)) for (const e of w.entries) {
    if (!e.sets.some(s => s.done)) continue;
    const l = m.get(e.ex); if (l) l.push({ w, e }); else m.set(e.ex, [{ w, e }]);
  }
  return m;
}

export function setText(s: SetRow, kind: Exercise['kind']) {
  const kg = s.w ? num(s.w) : '';
  switch (kind) {
    case 'w': return s.r == null ? '–' : kg ? `${kg} × ${s.r}` : `${s.r} reps`;
    case 'b': return s.r == null ? '–' : kg ? `+${kg} × ${s.r}` : `${s.r} reps`;
    case 't': return s.s == null ? '–' : clock(s.s);
    case 'wt': return [kg && `${kg} kg`, s.s != null && clock(s.s)].filter(Boolean).join(' · ') || '–';
    case 'c': return [s.s != null && clock(s.s), s.d != null && `${num(s.d)} km`].filter(Boolean).join(' · ') || '–';
  }
}

export const newSet = (type: SetType = 'n', t: SetRow['t'] = {}): SetRow => ({ id: uid(), type, done: false, w: null, r: null, s: null, d: null, t });

export type Item = Pick<TplItem, 'sets' | 'lo' | 'hi' | 'rest'>;
const FRESH = 42 * DAY;
/**
 * Neyle kıyaslanacak? Önce aynı moddaki son antrenman (failure ↔ failure, standart ↔ standart).
 * Hiç yoksa ya da en yeniden 6 haftadan eskiyse en son gerçek çalışma; hafif hafta en son çare.
 */
export function pickPrev(hist: Hist[], mode: ModeId): { h: Hist; same: boolean } | null {
  const same = hist.find(h => h.e.mode === mode), real = hist.find(h => h.e.mode !== 'light');
  if (same && (mode === 'light' || !real || real.w.start - same.w.start <= FRESH)) return { h: same, same: true };
  const h = real ?? hist[0]; return h ? { h, same: h.e.mode === mode } : null;
}
const best1 = (h: Hist) => work(h.e).reduce((m, s) => Math.max(m, e1rm(s.w ?? 0, s.r ?? 0)), 0);

/** Kilo/tekrar önerisi. lo–hi: bu moddaki tekrar aralığı */
export function suggest(ex: Exercise, lo: number, hi: number, hist: Hist[], mode: ModeId = 'std') {
  // Hafif hafta her zaman güncel gerçek çalışmadan hesaplanır, kendi üstüne ilerlemez
  const p = mode === 'light' ? pickPrev(hist.filter(h => h.e.mode !== 'light'), 'std') : pickPrev(hist, mode); if (!p) return null;
  const sets = work(p.h.e); if (!sets.length) return null;
  if (ex.kind === 't' || ex.kind === 'wt' || ex.kind === 'c')
    return { rows: sets.map(s => ({ w: s.w, s: s.s, d: s.d })), tip: '' };
  const from = p.h.e.mode, near1 = (m: ModeId) => m === 'std' || m === 'fail';
  const full = sets.filter(s => s.type !== 'd'), main = full.length ? full : sets, w0 = main[0].w ?? 0;
  if (mode === 'light') return { rows: main.map(s => ({ w: s.w && ex.kind === 'w' ? near(s.w * .8, ex) : s.w, r: lo })), tip: '' };
  if (ex.kind === 'w' && !p.same && !(near1(mode) && near1(from))) { // başka tür çalışmadan geliyorsa tahmini maksimumdan çevir
    const b = best1(p.h); return b > 0 ? { rows: [{ w: near(b / (1 + hi / 30) * .97, ex), r: lo }], tip: '' } : null;
  }
  const ready = main.length >= 2 && main.every(s => (s.r ?? 0) >= hi && (s.w ?? 0) === w0);
  if (ready && ex.kind === 'w' && w0 > 0) {
    const w = w0 + stepOf(ex, w0);
    return { rows: [{ w, r: lo }], tip: `You hit ${hi} reps on every set last time. Try ${num(w)} kg.` };
  }
  return { rows: main.map(s => ({ w: s.w, r: Math.min(hi, Math.max(lo, (s.r ?? 0) + 1)) })), tip: '' };
}

export const isBig = (ex: Exercise, hi: number) => ex.kind === 'w' && ex.sec.length > 0 && hi <= 10;
/** Tek başına tükenişe gidilmemesi gereken ağır hareketler */
const NOFAIL = new Set(['squat', 'front-squat', 'deadlift', 'rack-pull', 'trap-bar-deadlift', 'sumo-deadlift', 'romanian-deadlift', 'good-morning', 'barbell-row', 't-bar-row', 'push-press', 'kettlebell-swing']);

export function planOf(ex: Exercise, it: Item, mode: ModeId): Item {
  let { sets, lo, hi, rest } = it; const reps = ex.kind === 'w' || ex.kind === 'b';
  if (ex.kind === 'c') return it;
  if (mode === 'vol') { if (reps) { lo += 2; hi += 4 } rest = Math.max(60, rest) }
  if (mode === 'light') sets = Math.max(1, Math.ceil(sets / 2));
  if (mode === 'fail') { sets = Math.min(sets, 3); rest = Math.max(120, rest + 30) }
  if (mode === 'str' && isBig(ex, hi)) { lo = 3; hi = 5; rest = Math.max(rest, 180); sets = Math.min(4, Math.max(3, sets)) }
  return { sets, lo, hi, rest };
}
/** Hacimde bölgenin toplamını büyük kasta 11, küçükte 9 sete kadar tamamla; hareket başına en çok 5 */
export function spread(sets: number[], cap: number): number[] {
  const out = [...sets];
  for (let round = 0; round < 2; round++) for (let i = 0; i < out.length; i++)
    if (out.reduce((a, b) => a + b, 0) < cap && out[i] < 5) out[i]++;
  return out;
}

export function buildEntry(ex: Exercise, it: Item, mode: ModeId, hist: Hist[], sets?: number, warm = false): Entry {
  const p = planOf(ex, it, mode), n = sets ?? p.sets;
  const sg = suggest(ex, p.lo, p.hi, hist, mode);
  const rows = Array.from({ length: n }, (_, i) => {
    const row: any = sg ? sg.rows[Math.min(i, sg.rows.length - 1)] : {}, w: number | null = row.w ?? null;
    const type: SetType = mode === 'fail' && i === n - 1 && ex.kind !== 'c' && !NOFAIL.has(ex.id) ? 'f' : 'n';
    return newSet(type, ex.kind === 'w' || ex.kind === 'b' ? { w, r: row.r ?? p.lo } : ex.kind === 't' ? { s: Math.max(row.s ?? 0, it.lo) } : { w, s: row.s ?? null, d: row.d ?? null });
  });
  return { id: uid(), ex: ex.id, note: '', rest: p.rest, lo: p.lo, hi: p.hi, base: it.sets, sets: [...(warm ? warmups(ex, rows[0]?.t.w ?? null) : []), ...rows], tip: sg?.tip, mode };
}
/** İki ısınma seti: çalışma kilosunun %40 ve %80'i, 6'şar tekrar. Bar boşken 20 kg'ın altına inmez. */
export function warmups(ex: Exercise, w: number | null): SetRow[] {
  const mk = (x: number | null) => ({ ...newSet('w', { w: x, r: 6 }), auto: true });
  if (!w) return [mk(null), mk(null)];
  return [...new Set([.4, .8].map(k => Math.max(ex.equip === 'Barbell' ? 20 : 0, near(w * k, ex))))].filter(x => x < w).map(mk);
}

/**
 * Bir kas bölgesinin tüm hareketlerini moda göre kur. Antrenman sürerken çağrılırsa
 * yapılmış ya da doldurulmuş setlere dokunmaz, yalnızca kalanları yeniler.
 */
export function buildGroup(l: { ex: Exercise; it: Item; hist: Hist[]; old?: Entry }[], mode: ModeId): Entry[] {
  let sets = l.map(x => planOf(x.ex, x.it, mode).sets);
  if (mode === 'vol') sets = spread(sets, SMALL.has(l[0]?.ex.group) ? 9 : 11);
  const first = mode === 'fail' || mode === 'vol' || mode === 'str' ? l.findIndex(x => x.ex.kind === 'w') : -1;
  return l.map((x, i) => {
    const n = buildEntry(x.ex, x.it, mode, x.hist, sets[i], i === first), e = x.old; if (!e) return n;
    const used = (s: SetRow) => s.done || s.w != null || s.r != null || s.s != null || s.d != null;
    const warm = e.sets.filter(s => s.type === 'w' && (used(s) || !s.auto)), kept = e.sets.filter(s => s.type !== 'w' && used(s));
    const fresh = warm.length || kept.some(s => s.done) ? [] : n.sets.filter(s => s.type === 'w');
    return { ...n, id: e.id, note: e.note, base: x.it.sets, sets: [...warm, ...fresh, ...kept, ...n.sets.filter(s => s.type !== 'w').slice(kept.length)] };
  });
}

export const defaultItem = (ex: Exercise, rest: number): Item =>
  ex.kind === 'c' ? { sets: 1, lo: 0, hi: 0, rest: 0 }
    : ex.kind === 't' || ex.kind === 'wt' ? { sets: 3, lo: 45, hi: 45, rest: Math.min(rest, 60) }
      : { sets: 3, lo: 8, hi: ex.kind === 'b' || ex.sec.length === 0 ? 12 : 10, rest };

/** Sıradaki yapılacak set: en son çalışılan hareketten devam et */
export function nextSet(w: Workout): { e: Entry; s: SetRow; n: number } | null {
  let cur = -1, at = 0;
  w.entries.forEach((e, i) => e.sets.forEach(s => { if (s.done && (s.at ?? 0) >= at) { at = s.at ?? 0; cur = i } }));
  const order = cur < 0 ? w.entries : [...w.entries.slice(cur), ...w.entries.slice(0, cur)];
  for (const e of order) { const i = e.sets.findIndex(s => !s.done); if (i >= 0) return { e, s: e.sets[i], n: setNo(e, i) } }
  return null;
}
export const setNo = (e: Entry, i: number) => e.sets.slice(0, i + 1).filter(s => s.type !== 'w').length;

/** Rekor mu? Geçmişi olmayan harekette rekor sayılmaz. */
export function isPR(ex: Exercise, s: SetRow, before: SetRow[]) {
  if (s.type === 'w' || !before.length) return false;
  const W = s.w ?? 0;
  switch (ex.kind) {
    case 'w': { const v = e1rm(W, s.r ?? 0); return v > 0 && v > Math.max(...before.map(b => e1rm(b.w ?? 0, b.r ?? 0))) + .01 }
    case 'b': return !!s.r && !before.some(b => (b.w ?? 0) >= W && (b.r ?? 0) >= s.r!);
    case 't': return !!s.s && s.s > Math.max(...before.map(b => b.s ?? 0));
    case 'wt': return !!s.s && !before.some(b => (b.w ?? 0) >= W && (b.s ?? 0) >= s.s!);
    case 'c': return !!s.d && s.d > Math.max(...before.map(b => b.d ?? 0));
  }
}
/** Bir hareketteki tüm rekor işaretlerini yeniden hesapla */
export function markPRs(e: Entry, ex: Exercise, hist: Hist[]) {
  const before = hist.flatMap(h => work(h.e));
  const has = before.length > 0;
  for (const s of e.sets) {
    s.pr = has && s.done && isPR(ex, s, before);
    if (s.done && s.type !== 'w') before.push(s);
  }
}

export const volume = (w: Workout, kindOf: (id: string) => string | undefined) =>
  w.entries.reduce((a, e) => { const k = kindOf(e.ex); return k === 'w' || k === 'b' ? a + work(e).reduce((x, s) => x + (s.w ?? 0) * (s.r ?? 0), 0) : a }, 0);
export const setCount = (w: Workout) => w.entries.reduce((a, e) => a + work(e).length, 0);
export const prCount = (w: Workout) => w.entries.reduce((a, e) => a + e.sets.filter(s => s.pr).length, 0);

/** Hareketin tek sayılık gelişim ölçüsü */
export function score(ex: Exercise, e: Entry): number {
  const s = work(e); if (!s.length) return 0;
  const max = (f: (x: SetRow) => number) => Math.max(...s.map(f));
  switch (ex.kind) {
    case 'w': return max(x => e1rm(x.w ?? 0, x.r ?? 0)) || max(x => x.r ?? 0);
    case 'b': return max(x => x.r ?? 0);
    case 't': case 'wt': return max(x => x.s ?? 0);
    case 'c': return s.reduce((a, x) => a + (x.s ?? 0), 0) / 60;
  }
}
export const scoreName = (k: Exercise['kind']) => ({ w: 'Estimated one-rep max', b: 'Most reps', t: 'Longest time', wt: 'Longest time', c: 'Time' })[k];
export const scoreText = (k: Exercise['kind'], v: number) =>
  k === 'w' ? `${num(Math.round(v * 2) / 2)} kg` : k === 'b' ? `${Math.round(v)} reps` : k === 'c' ? `${Math.round(v)} min` : clock(v);

export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
export function plates(total: number, bar = 20): string {
  if (total < bar) return '';
  let side = (total - bar) / 2; const out: number[] = [];
  for (const p of PLATES) while (side >= p - 1e-9) { out.push(p); side -= p }
  if (side > 1e-6) return '';
  return out.length ? out.map(num).join(' + ') : 'empty bar';
}

/** Son n hafta: [hafta başlangıcı, antrenmanlar] eskiden yeniye */
export function weeks(ws: Workout[], n: number, now = Date.now()) {
  const cur = weekStart(now);
  return Array.from({ length: n }, (_, i) => {
    const a = weekStart(addDays(cur, -7 * (n - 1 - i)) + 36e5 * 12), b = addDays(a, 7);
    return { t: a, ws: ws.filter(w => w.start >= a && w.start < b) };
  });
}
export const nextTemplate = (tpls: Template[], ws: Workout[]) => {
  if (!tpls.length) return null;
  const last = ws.find(w => w.tpl && tpls.some(t => t.id === w.tpl));
  return last ? tpls[(tpls.findIndex(t => t.id === last.tpl) + 1) % tpls.length] : tpls[0];
};
/** Kaydetmeden önce: yapılmayan setleri at, unutulmuş bitişi son sete çek */
export function finalize(w: Workout, now = Date.now()): Workout {
  const entries = w.entries.map(e => ({ ...e, tip: undefined, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length);
  const last = Math.max(0, ...entries.flatMap(e => e.sets.map(s => s.at ?? 0)));
  const end = last && now - last > 45 * 6e4 ? last + 6e4 : now;
  return { ...w, entries, end: Math.max(end, w.start + 1000) };
}
