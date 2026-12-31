import { describe, expect, it } from 'vitest';
import { BUILTIN, EQUIPS, GALLERY, GROUPS, MODES, guide, loadOf } from './data';
import { MUSCLES } from './muscles';
import { buildEntry, e1rm, finalize, indexHistory, isPR, markPRs, newSet, nextSet, nextTemplate, pickPrev, plates, setText, buildGroup, spread, warmups, stepOf, suggest, volume, weeks, near } from './logic';
import type { Entry, ModeId, SetRow, Workout } from './types';
import { ago, clock, fold, weekStart, dayKey, addDays } from './util';

const ex = (id: string) => BUILTIN.find(e => e.id === id)!;
const S = (w: number | null, r: number | null, p: Partial<SetRow> = {}): SetRow => ({ ...newSet(), w, r, done: true, ...p });
const W = (start: number, exId: string, sets: SetRow[], mode: ModeId = 'std', tpl?: string): Workout => ({ id: 'w' + start, name: 'x', tpl, start, end: start + 36e5, note: '', songs: [], shots: [], entries: [{ id: 'e', ex: exId, mode, note: '', rest: 90, lo: 8, hi: 10, base: 3, sets }] });
const it3 = { sets: 3, lo: 8, hi: 10, rest: 120 };
const H = (ws: Workout[], id: string) => indexHistory(ws).get(id) ?? [];

describe('veri', () => {
  it('140 hareket tutarlı', () => {
    expect(BUILTIN.length).toBe(140); expect(new Set(BUILTIN.map(e => e.id)).size).toBe(140);
    for (const e of BUILTIN) { expect(GROUPS).toContain(e.group); expect(EQUIPS).toContain(e.equip); expect(e.steps.length).toBe(3); expect(e.warn.length).toBeGreaterThan(5); expect(['w', 'b', 't', 'c', 'wt']).toContain(e.kind) }
  });
  it('hazır şablonlar var olan hareketleri kullanır', () => { for (const t of GALLERY) for (const i of t.items) { expect(ex(i.ex), i.ex).toBeTruthy(); expect(i.lo).toBeLessThanOrEqual(i.hi); expect(i.rest).toBeGreaterThan(0) } });
});
describe('öneri', () => {
  it('geçmiş yoksa kilo boş, tekrar alt sınır', () => { const e = buildEntry(ex('bench-press'), it3, 'std', []); expect(e.sets.length).toBe(3); expect(e.sets[0].t).toEqual({ w: null, r: 8 }) });
  it('tüm setler üst sınırdaysa kilo artar', () => { const s = suggest(ex('bench-press'), 8, 10, H([W(1, 'bench-press', [S(60, 10), S(60, 10), S(60, 11)])], 'bench-press'))!; expect(s.rows[0]).toEqual({ w: 62.5, r: 8 }); expect(s.tip).toContain('62.5') });
  it('sınıra ulaşılmadıysa bir tekrar fazlası', () => { const s = suggest(ex('bench-press'), 8, 10, H([W(1, 'bench-press', [S(60, 10), S(60, 8), S(60, 6)])], 'bench-press'))!; expect(s.rows).toEqual([{ w: 60, r: 10 }, { w: 60, r: 9 }, { w: 60, r: 8 }]) });
  it('ısınma ve drop setler artışı etkilemez', () => { const s = suggest(ex('squat'), 6, 8, H([W(1, 'squat', [S(20, 10, { type: 'w' }), S(80, 8), S(80, 8), S(60, 12, { type: 'd' })])], 'squat'))!; expect(s.rows[0].w).toBe(82.5) });
  it('hafif hafta referans alınmaz', () => { const h = H([W(2, 'squat', [S(50, 8), S(50, 8)], 'light'), W(1, 'squat', [S(80, 7), S(80, 7)])], 'squat'); expect(suggest(ex('squat'), 6, 8, h)!.rows[0].w).toBe(80) });
  it('hafif dambıl 1 kg artar', () => { expect(stepOf(ex('lateral-raise'), 8)).toBe(1); expect(stepOf(ex('lateral-raise'), 10)).toBe(2.5); expect(near(6.4, ex('lateral-raise'))).toBe(6) });
});
describe('modlar', () => {
  const h = H([W(1, 'squat', [S(100, 7), S(100, 7), S(100, 7)])], 'squat'), sq = ex('squat'), i = { sets: 4, lo: 6, hi: 8, rest: 150 };
  const one = (id: string, it: any, m: ModeId, hist: any[] = [], old?: Entry) => buildGroup([{ ex: ex(id), it, hist, old }], m)[0];
  it('failure: 3 set, yalnızca son set F, önce iki ısınma', () => {
    const e = one('leg-press', i, 'fail', H([W(1, 'leg-press', [S(100, 7), S(100, 7)])], 'leg-press'));
    expect(e.sets.map(s => s.type)).toEqual(['w', 'w', 'n', 'n', 'f']); expect(e.rest).toBe(180); expect(e.sets.slice(0, 2).map(s => [s.t.w, s.t.r])).toEqual([[40, 6], [80, 6]]);
  });
  it('failure: ağır squat tükenişe götürülmez', () => expect(one('squat', i, 'fail', h).sets.some(s => s.type === 'f')).toBe(false));
  it('hacim: set artar, daha hafif, tekrar yüksek', () => { const e = one('squat', i, 'vol', h), w = e.sets.filter(s => s.type === 'n'); expect(w.length).toBe(5); expect(w[0].t.w!).toBeLessThan(100); expect([e.lo, e.hi]).toEqual([8, 12]) });
  it('hacim toplamı bölge sınırında durur', () => { expect(spread([4, 3], 11)).toEqual([5, 5]); expect(spread([4, 3, 3], 11)).toEqual([5, 3, 3]); expect(spread([3, 3], 9)).toEqual([5, 4]); expect(spread([6, 6], 11)).toEqual([6, 6]) });
  it('güç: 3–5 tekrar, daha ağır, en çok 4 set', () => { const e = one('squat', i, 'str', h), w = e.sets.filter(s => s.type === 'n'); expect([e.lo, e.hi, e.rest, w.length]).toEqual([3, 5, 180, 4]); expect(w[0].t.w!).toBeGreaterThan(100) });
  it('güç izole harekete dokunmaz', () => { const e = one('leg-extension', { sets: 3, lo: 12, hi: 15, rest: 60 }, 'str'); expect([e.lo, e.hi, e.rest]).toEqual([12, 15, 60]) });
  it('hafif: yarı set, %20 hafif, ısınma yok', () => { const e = one('squat', i, 'light', h); expect(e.sets.length).toBe(2); expect(e.sets[0].t.w).toBe(80) });
  it('ısınma bardan hafif olmaz, çalışma kilosuna ulaşmaz', () => { expect(warmups(sq, 40).map(s => s.t.w)).toEqual([20, 32.5]); expect(warmups(sq, 20)).toEqual([]); expect(warmups(ex('leg-press'), null).length).toBe(2) });
  it('ısınma bölgede yalnızca ilk ağırlıklı harekete eklenir', () => { const l = buildGroup(['push-up', 'bench-press', 'db-fly'].map(x => ({ ex: ex(x), it: it3, hist: [] })), 'vol'); expect(l.map(e => e.sets.filter(s => s.type === 'w').length)).toEqual([0, 2, 0]) });
  it('ortada mod değişimi yapılanı korur, gidip gelince set sayısı şişmez', () => {
    let e: Entry = one('squat', i, 'std', h); e.sets[0] = { ...e.sets[0], done: true, w: 100, r: 8 };
    for (const m of ['vol', 'fail', 'light', 'str', 'std'] as ModeId[]) e = one('squat', i, m, h, e);
    expect(e.sets.length).toBe(4); expect(e.sets[0]).toMatchObject({ done: true, w: 100, r: 8 }); expect(e.sets.every(s => s.type === 'n')).toBe(true);
  });
  it('modun eklediği ısınma standarda dönünce gider, elle eklenen kalır', () => {
    let e = one('squat', i, 'vol', h); expect(e.sets.filter(s => s.type === 'w').length).toBe(2); e = one('squat', i, 'std', h, e); expect(e.sets.filter(s => s.type === 'w').length).toBe(0);
    e.sets.unshift(newSet('w', { w: 50, r: 6 })); e = one('squat', i, 'vol', h, e); e = one('squat', i, 'std', h, e); expect(e.sets.filter(s => s.type === 'w').length).toBe(1);
  });
  it('yapılan set hedeften çoksa silinmez', () => { let e = one('squat', i, 'vol', h); const n = e.sets.length; e.sets.forEach(s => { s.done = true }); e = one('squat', i, 'light', h, e); expect(e.sets.length).toBe(n) });
  it('rehber her mod ve bölge için dolu', () => { for (const m of MODES) for (const g of GROUPS) expect(guide(m.id, g).length).toBeGreaterThan(3) });
});
describe('neyle kıyaslanır', () => {
  const D = 864e5, b = 'bench-press', bp = ex(b);
  const F = W(100 * D, b, [S(70, 8), S(70, 7, { type: 'f' })], 'fail'), N = W(107 * D, b, [S(60, 9), S(60, 9)], 'std');
  it('failure son failure ile, standart son standart ile', () => { const h = H([F, N], b); expect(pickPrev(h, 'fail')!.h.w.id).toBe(F.id); expect(pickPrev(h, 'std')!.h.w.id).toBe(N.id); expect(suggest(bp, 8, 10, h, 'fail')!.rows[0]).toEqual({ w: 70, r: 9 }); expect(suggest(bp, 8, 10, h, 'std')!.rows[0]).toEqual({ w: 60, r: 10 }) });
  it('o modda hiç yoksa en son çalışmaya düşer', () => { const p = pickPrev(H([N], b), 'str')!; expect([p.same, p.h.w.id]).toEqual([false, N.id]); expect(suggest(bp, 3, 5, H([N], b), 'str')!.rows[0].w!).toBeGreaterThan(60) });
  it('aynı mod 6 haftadan eskiyse güncel çalışma esas alınır', () => { const old = W(20 * D, b, [S(50, 8), S(50, 8)], 'fail'), h = H([old, N], b); expect(pickPrev(h, 'fail')!.h.w.id).toBe(N.id); expect(suggest(bp, 8, 10, h, 'fail')!.rows[0].w).toBe(60) });
  it('hafif gün kendi üstüne ilerlemez, sonrakileri de düşürmez', () => { const L = W(110 * D, b, [S(47.5, 10), S(47.5, 10)], 'light'), h = H([N, L], b); expect(suggest(bp, 8, 10, h, 'light')!.rows[0].w).toBe(47.5); expect(suggest(bp, 8, 10, h, 'std')!.rows[0].w).toBe(60); expect(pickPrev(h, 'light')!.h.w.id).toBe(L.id) });
  it('yalnızca hafif gün varsa çökmez', () => { const h = H([W(1, b, [S(40, 10)], 'light')], b); for (const m of MODES) expect(() => buildEntry(bp, it3, m.id, h)).not.toThrow() });
});
describe('kas haritası', () => {
  it('140 hareketin hepsinde geçerli bölgeler, ana bölge ve kendi grubu var', () => {
    for (const e of BUILTIN) {
      const l = loadOf(e), k = Object.keys(l); expect(k.length, e.id).toBeGreaterThan(1);
      for (const x of k) { expect(MUSCLES[x], `${e.id} ${x}`).toBeTruthy(); expect(l[x]).toBeGreaterThanOrEqual(1); expect(l[x]).toBeLessThanOrEqual(5) }
      if (e.group !== 'Cardio') { expect(Math.max(...Object.values(l)), e.id).toBe(5); expect(k.some(x => l[x] >= 4 && (MUSCLES[x].group === e.group || ['reverse-curl', 'wrist-curl'].includes(e.id))), e.id).toBe(true) }
    }
  });
  it('kendi eklenen harekette grubun geneli', () => { for (const g of GROUPS) if (g !== 'Cardio') expect(Object.keys(loadOf({ ...ex('squat'), id: 'x-1', group: g })).length).toBeGreaterThan(1) });
  it('her bölge figürde çizili', () => { for (const m of Object.values(MUSCLES)) expect((m.front?.length ?? 0) + (m.back?.length ?? 0)).toBeGreaterThan(0) });
});
describe('rekor', () => {
  const b = ex('bench-press');
  it('ilk antrenmanda rekor yok', () => expect(isPR(b, S(60, 8), [])).toBe(false));
  it('daha iyi 1TM rekordur', () => { expect(isPR(b, S(62.5, 8), [S(60, 8)])).toBe(true); expect(isPR(b, S(60, 8), [S(60, 8)])).toBe(false) });
  it('vücut hareketinde tekrar', () => { expect(isPR(ex('pull-up'), S(null, 9), [S(null, 8)])).toBe(true); expect(isPR(ex('pull-up'), S(10, 5), [S(null, 8)])).toBe(true); expect(isPR(ex('pull-up'), S(null, 7), [S(null, 8)])).toBe(false) });
  it('ısınma rekor olmaz', () => expect(isPR(b, S(100, 8, { type: 'w' }), [S(60, 8)])).toBe(false));
  it('aynı antrenmanda aynı değer iki kez rekor olmaz', () => { const w = W(9, 'bench-press', [S(65, 8), S(65, 8), S(67.5, 8)]); markPRs(w.entries[0], b, H([W(1, 'bench-press', [S(60, 8)])], 'bench-press')); expect(w.entries[0].sets.map(s => !!s.pr)).toEqual([true, false, true]) });
  it('1TM', () => { expect(e1rm(100, 1)).toBe(100); expect(e1rm(100, 10)).toBeCloseTo(133.33, 1); expect(e1rm(0, 10)).toBe(0) });
});
describe('akış', () => {
  it('sıradaki set son çalışılan hareketten devam eder', () => {
    const w = W(1, 'squat', [S(1, 1, { done: false })]); const mk = (id: string, sets: SetRow[]): Entry => ({ ...w.entries[0], id, sets });
    w.entries = [mk('a', [S(1, 1, { done: false })]), mk('b', [S(1, 1, { at: 5 }), S(1, 1, { done: false })]), mk('c', [S(1, 1, { done: false })])];
    expect(nextSet(w)!.e.id).toBe('b'); w.entries[1].sets[1] = S(1, 1, { at: 6 }); expect(nextSet(w)!.e.id).toBe('c');
    w.entries[2].sets[0] = S(1, 1, { at: 7 }); expect(nextSet(w)!.e.id).toBe('a'); w.entries[0].sets[0] = S(1, 1, { at: 8 }); expect(nextSet(w)).toBeNull();
  });
  it('bitirince boş setler atılır, unutulan bitiş geri çekilir', () => { const w = W(1000, 'squat', [S(1, 1, { at: 61000 }), S(1, 1, { done: false })]); const f = finalize(w, 1000 + 9 * 36e5); expect(f.entries[0].sets.length).toBe(1); expect(f.end).toBe(121000) });
  it('sıradaki şablon döner', () => { const t = ['a', 'b', 'c'].map(id => ({ id, name: id, items: [] })); expect(nextTemplate(t, [])!.id).toBe('a'); expect(nextTemplate(t, [W(1, 'squat', [], 'std', 'c')])!.id).toBe('a'); expect(nextTemplate([], [])).toBeNull() });
  it('hacim ısınmayı ve süreyi saymaz', () => { const w = W(1, 'squat', [S(20, 10, { type: 'w' }), S(100, 5)]); expect(volume(w, id => ex(id).kind)).toBe(500) });
});
describe('yardımcılar', () => {
  it('plaka', () => { expect(plates(20)).toBe('empty bar'); expect(plates(72.5)).toBe('25 + 1.25'); expect(plates(100)).toBe('25 + 15'); expect(plates(15)).toBe(''); expect(plates(61)).toBe('') });
  it('süre', () => { expect(clock(95)).toBe('1:35'); expect(clock(3700)).toBe('1:01:40'); expect(clock(-4)).toBe('0:00') });
  it('arama Türkçe karaktere takılmaz', () => { expect(fold('Şınav')).toBe('sinav'); expect(fold('GÖĞÜS')).toBe('gogus'); expect(fold('İp')).toBe('ip'); expect(fold('ISINMA')).toBe('isinma') });
  it('hafta pazartesi başlar', () => { const sun = new Date(2026, 10, 1, 23, 59).getTime(); expect(new Date(weekStart(sun)).getDay()).toBe(1); expect(dayKey(weekStart(sun))).toBe('2026-10-26') });
  it('12 hafta boşluksuz', () => { const now = new Date(2026, 10, 4, 12).getTime(); const w = weeks([W(now, 'squat', []), W(addDays(now, -77), 'squat', [])], 12, now); expect(w.length).toBe(12); expect(w[11].ws.length).toBe(1); expect(w[0].ws.length).toBe(1) });
  it('kaç gün önce', () => { const n = new Date(2026, 5, 10, 1).getTime(); expect(ago(new Date(2026, 5, 9, 23).getTime(), n)).toBe('yesterday'); expect(ago(n - 1000, n)).toBe('today') });
  it('set yazımı', () => { expect(setText(S(62.5, 8), 'w')).toBe('62.5 × 8'); expect(setText(S(null, 12), 'b')).toBe('12 reps'); expect(setText({ ...S(null, null), s: 75 }, 't')).toBe('1:15'); expect(setText({ ...S(null, null), s: 1200, d: 3.2 }, 'c')).toBe('20:00 · 3.2 km') });
});
