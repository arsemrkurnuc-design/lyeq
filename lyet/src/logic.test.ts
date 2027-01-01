import { describe, expect, it } from 'vitest';
import { DAYS, lesson, line, lineIds, meaning, split, steps, UNITS, word, wordIds } from './course';
import { answer, ask, buildCheck, buildLesson, check, clash, dueList, finished, gapText, grade, keyOf, newTest, nextQuestion, nextStep, others, rng, shift, startUnit, streak, tokens, twin, weekKey, weekPts } from './logic';
import type { Card, Day, Item } from './types';

const real = steps.filter(s => !s.endsWith('.5'));
describe('müfredat', () => {
  it('360 gün', () => { expect(DAYS).toBe(360); expect(UNITS.map(u => u.level).join('')).toMatch(/^(A1)+(A2)+(B1)+(B2)+$/) });
  it('boşluk cümledeki yerinde', () => { for (const s of real) for (const id of lineIds(s)) { const l = line(id); if (l.gap) { expect(gapText(l).length).toBeGreaterThan(0); expect(l.gap.no).not.toContain(gapText(l)) } } });
  it('cümledeki neredeyse her kelimenin anlamı var', () => {
    const miss = new Set<string>(); for (const u of UNITS) for (const t of [...u.lessons.flatMap(l => l.lines.map(x => x.it)), ...u.talk.turns.map(x => x.it)]) for (const w of split(t)) if (/^\p{L}/u.test(w) && !meaning(w)) miss.add(w);
    expect([...miss]).toEqual([]);
  });
});
describe('cevap denetimi', () => {
  const t: [string, string, string, boolean?][] = [
    ['il nome', 'il nome', 'ok'], ['Il Nome ', 'il nome', 'ok'], ['nome', 'il nome', 'article', true], ['la nome', 'il nome', 'no', true], ['acqua', "l'acqua", 'article', true],
    ['perche', 'perché', 'accent'], ["perche'", 'perché', 'ok'], ["e' tardi", 'è tardi', 'ok'], ['citta', 'la città', 'article', true],
    ['Io sono Marco', 'Sono Marco.', 'ok'], ['sono marco', 'Io sono Marco.', 'ok'], ['Domani vado a Roma', 'Vado a Roma domani.', 'order'], ['Domani io vado a Roma', 'Vado a Roma domani.', 'order'],
    ['vado a roma', 'Vado a Roma domani.', 'no'], ['parla italiano', 'Parlo italiano.', 'no'], ['la colazoine', 'la colazione', 'typo', true], ['studiari', 'studiare', 'no', true], ['studare', 'studiare', 'typo', true], ['', 'ciao', 'no'], ['cena', 'cane', 'no', true], ['un po’ di pane', "Un po' di pane.", 'ok'], ['di’ la verita', "Di' la verità!", 'accent'],
  ];
  for (const [g, w, m, word] of t) it(`${g || '∅'} / ${w}`, () => expect(check(g, w, { word })).toBe(m));
  it('eş anlamlısı da doğru', () => { const id = real.flatMap(wordIds).find(w => word(w).it === 'girare')!; expect(twin('tornare', id)).toBe(true); expect(twin('andare', id)).toBe(false) });
  it('başka gerçek kelime yanlıştır', () => { expect(check('il mare', 'il male', { known: () => true })).toBe('no'); expect(check('prendiamo il mele', 'prendiamo il miele', { known: w => !!meaning(w) })).not.toBe('ok') });
  it('bütün cümleler kendi karolarıyla kurulur', () => { for (const s of real) for (const id of lineIds(s)) { const l = line(id), k = tokens(l.it); expect(check(k.join(' '), l.it), l.it).toBe('ok'); expect(k.length).toBeLessThanOrEqual(9) } });
  it('bütün kelimeler kendine eşit', () => { for (const s of real) for (const w of wordIds(s)) expect(check(word(w).it, word(w).it, { word: true })).toBe('ok') });
});
describe('dersler', () => {
  const opt = (i: Item) => { if ('o' in i && 'w' in i) { expect(i.o).toContain(i.w); expect(new Set(i.o).size).toBe(4); for (const o of i.o) if (o !== i.w) expect(clash(word(o), word(i.w)), `${word(o).it} ~ ${word(i.w).it}`).toBe(false) } if (i.k === 'gap') { expect(i.o).toContain(gapText(line(i.s))); expect(new Set(i.o).size).toBe(3) } if (i.k === 'tiles' || i.k === 'hearTiles') { const b = [...i.o]; for (const t of tokens(line(i.s).it)) { const j = b.indexOf(t); expect(j, `${t} ∈ ${b}`).toBeGreaterThanOrEqual(0); b.splice(j, 1) } expect(b.length).toBeGreaterThan(0) } };
  it('300 ders geçerli ve makul uzunlukta', () => { for (const s of real) for (const seed of [1, 2]) { const l = buildLesson(s, rng(seed)); l.forEach(opt); expect(l.filter(i => i.k === 'meet').length).toBe(7); expect(l.length, s).toBeGreaterThan(19); expect(l.length, s).toBeLessThan(30); const used = new Set(l.flatMap(i => ('s' in i ? [i.s] : []))); expect(used.size, s).toBeGreaterThanOrEqual(4) } });
  it('60 tekrar günü', () => { for (const u of UNITS) { const l = buildCheck(u.n, new Map(), rng(u.n)); l.forEach(opt); expect(l.length).toBe(15); const m = l[0]; if (m.k === 'match') expect(m.ws.length).toBe(4) } });
  it('her kart her sağlamlıkta sorulabilir', () => { const r = rng(5); for (const s of real) for (const id of [...wordIds(s), `g.${s}`]) for (const n of [0, 1, 2, 5]) opt(ask(id, { n } as Card, r)) });
  it('yanlış seçenekler anlamca çakışmaz', () => { const r = rng(9); for (const s of real) for (const w of wordIds(s)) expect(others(w, r).length).toBe(3) });
  it('notlar kalın işaretli', () => { for (const s of real) { expect(lesson(s).note.length).toBeGreaterThan(30); expect((lesson(s).note.match(/\*\*/g) ?? []).length % 2).toBe(0) } });
});
describe('tekrar', () => {
  const t0 = new Date(2027, 0, 4, 21).getTime(), D = 864e5;
  it('bilinen uzar, bilinmeyen yarına gelir', () => {
    let c = grade('w.1.0.0', undefined, 'ok', t0), last = 0; expect(c.due).toBeGreaterThan(t0); expect(keyOf(c.due) >= shift(keyOf(t0), 1)).toBe(true);
    for (let i = 0; i < 6; i++) { const t = c.due + 6 * 36e5, gap = (c.due - c.at) / D; expect(gap).toBeGreaterThan(last * .8); last = gap; c = grade(c.id, c, 'ok', t) } expect(last).toBeGreaterThan(60);
    const b = grade(c.id, c, 'no', c.due); expect((b.due - b.at) / D).toBeLessThan(8); expect(b.miss).toBe(1); expect(b.n).toBeGreaterThan(5);
  });
  it('yeni yanlış kart ertesi gün', () => { const c = grade('w', undefined, 'no', t0); expect(keyOf(c.due)).toBe(shift(keyOf(t0), 1)) });
  it('sırada en çok unutulan önce', () => { const m = (id: string, s: number): Card => ({ id, s, due: 0, d: 5, n: 1, miss: 0, at: t0 - 10 * D, st: 2 }); expect(dueList([m('a', 20), m('b', 2)], t0).map(c => c.id)).toEqual(['b', 'a']) });
  it('360 gün boyunca günlük tekrar yükü taşınabilir', () => {
    const r = rng(3), cards = new Map<string, Card>(), load: number[] = [];
    for (let d = 0; d < 360; d++) { const now = new Date(2027, 0, 1 + d, 20).getTime(), due = dueList(cards.values(), now); load.push(due.length); for (const c of due) cards.set(c.id, grade(c.id, c, r() < .9 ? 'ok' : 'no', now)); if (!steps[d].endsWith('.5')) for (const id of [...wordIds(steps[d]), `g.${steps[d]}`]) cards.set(id, grade(id, undefined, r() < .8 ? 'ok' : 'no', now)) }
    const avg = load.slice(180).reduce((a, b) => a + b) / 180; console.log('günlük tekrar', avg.toFixed(0), 'en çok', Math.max(...load)); expect(avg).toBeLessThan(60);
  });
});
describe('seviye testi', () => {
  it('gerçek seviyeyi bulur', () => {
    const r = rng(11), rows: string[] = [];
    for (const lv of [0, 3, 8, 15, 22, 30, 40, 50, 60]) {
      const e: number[] = [], n: number[] = [];
      for (let k = 0; k < 60; k++) { let t = newTest(); while (!finished(t)) { const q = nextQuestion(t, r), p = lv === 0 ? 0 : 1 / (1 + Math.exp(-(lv - q.u + .5) / 2.6)); const good = r() < p * .95 || r() < .2 * (1 - p); t = answer(t, q, good) } e.push(startUnit(t) - Math.min(60, lv + 1)); n.push(t.n) }
      const m = e.reduce((a, b) => a + b) / 60, sd = Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / 60); rows.push(`${lv}: fark ${m.toFixed(1)} ±${sd.toFixed(1)}, soru ${(n.reduce((a, b) => a + b) / 60).toFixed(0)}`);
      expect(Math.abs(m)).toBeLessThan(3.5); expect(sd).toBeLessThan(5);
    }
    console.log(rows.join('\n'));
  });
  it('hep bilmiyorum diyen baştan, hep bilen sondan', () => { for (const g of [false, true]) { let t = newTest(); while (!finished(t)) t = answer(t, nextQuestion(t, rng(1)), g); expect(startUnit(t))[g ? 'toBeGreaterThan' : 'toBe'](g ? 57 : 1) } });
});
describe('rota ve seri', () => {
  const d = (k: string, pts = 10): [string, Day] => [k, { d: k, pts, sec: 60, ok: 1, no: 0, less: 1 }];
  it('seri', () => { const m = new Map([d('2027-01-01'), d('2026-12-31'), d('2026-12-30'), d('2026-12-28')]); expect(streak(m, '2027-01-01')).toBe(3); expect(streak(m, '2027-01-02')).toBe(3); expect(streak(m, '2027-01-03')).toBe(0) });
  it('hafta pazartesi başlar', () => { expect(weekKey('2027-01-03')).toBe('2026-12-28'); expect(weekKey('2027-01-04')).toBe('2027-01-04'); expect(weekPts(new Map([d('2026-12-28', 5), d('2026-12-27', 9), d('2027-01-01', 7)]), '2027-01-01')).toBe(12) });
  it('sıradaki gün', () => { const x = (id: string) => [id, { id, t: 0, ok: 1 }] as const; expect(nextStep(new Map(), 1)).toBe('1.0'); expect(nextStep(new Map([x('1.0')]), 1)).toBe('1.1'); expect(nextStep(new Map(), 12)).toBe('12.0'); expect(nextStep(new Map(steps.filter(s => Number(s.split('.')[0]) >= 12).map(x)), 12)).toBe('1.0'); expect(nextStep(new Map(steps.map(x)), 1)).toBe(null) });
});
