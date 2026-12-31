import { describe, expect, it } from 'vitest';
// @ts-expect-error yalnızca testte, Node ile
import { readFileSync } from 'node:fs';
import { FOODS } from './foods';
import { amount, at, goalFor, index, kcal, matched, mealAt, near, rank, search, sizes, split, total, units, usual, type Names } from './logic';
import names from './names.json';
import type { Body, Food } from './types';

const H = index(FOODS), one = (q: string) => search(H, q)[0]?.n, food = (id: string) => FOODS.find(f => f.id === id)!;
describe('yemek listesi', () => {
  it('kimlikler tek, değerler tutarlı', () => {
    expect(new Set(FOODS.map(f => f.id)).size).toBe(FOODS.length);
    for (const f of FOODS) {
      expect(f.v.length).toBe(4); expect(f.v.every(x => Number.isFinite(x) && x >= 0), f.n).toBe(true); expect(f.v[0], f.n).toBeLessThanOrEqual(902);
      expect(f.v[1] + f.v[2] + f.v[3], f.n).toBeLessThanOrEqual(102); expect(f.g, f.n).toBeGreaterThan(0); expect(f.tr && f.it, f.n).toBeTruthy();
      const m = f.v[1] * 4 + f.v[2] * 4 + f.v[3] * 9; if (!/Drinks|vinegar/.test(f.c!)) expect(Math.abs(m - f.v[0]), `${f.n} ${m}`).toBeLessThan(Math.max(20, f.v[0] * .22));
    }
  });
  it('bir porsiyon makul', () => { for (const f of FOODS) { const k = kcal({ v: f.v, g: usual(f) }); expect(k, f.n).toBeLessThan(1150) } });
  it('fotoğraf listesindeki her ad yemek listesinde', () => {
    const ids = new Set(FOODS.map(f => f.id)); expect(names.food.every(i => ids.has(i))).toBe(true); expect(names.like.every(i => names.food.includes(i))).toBe(true);
    expect(readFileSync(new URL('./names.bin', import.meta.url)).length).toBe((names.food.length + names.not + names.like.length) * names.dim);
    expect(JSON.parse(readFileSync(new URL('../data/labels.json', import.meta.url), 'utf8')).map((x: string[]) => x[0])).toEqual(names.food);
  });
});
describe('arama', () => {
  it.each([['mercimek çorbası', 'Lentil soup'], ['MERCİMEK', 'Lentil soup'], ['kuru fasulye', 'Bean stew'], ['yumurta', 'Fried egg'], ['pilav', 'Turkish rice pilaf'], ['caffè', 'Espresso'], ['pizza', 'Pizza margherita'], ['süt', 'Milk, whole'], ['uova', 'Scrambled eggs'], ['uovo', 'Fried egg'], ['mela', 'Apple'], ['elma', 'Apple'], ['latte', 'Caffè latte'], ['pane', 'Bread'], ['carbonra', 'Spaghetti carbonara'], ['parmigiana', 'Eggplant parmigiana'], ['ızgara tavuk', 'Grilled chicken breast'], ['karpuz', 'Watermelon'], ['su', 'Water'], ['çay', 'Tea'], ['ayran', 'Ayran'], ['pasta al pomodoro', 'Spaghetti with tomato sauce'], ['peynir', 'Feta / beyaz peynir'], ['egg', 'Fried egg']])('%s → %s', (q, n) => { expect(one(q)).toBe(n) });
  it('her yemek üç dilde de kendi adıyla ilk sıralarda', () => {
    const miss: string[] = []; for (const f of FOODS) for (const q of [f.n, f.tr!, f.it!]) if (!search(H, q).slice(0, 3).some(x => x.id === f.id)) miss.push(q); expect(miss).toEqual([]);
  });
  it('sık yenen öne geçer', () => { expect(search(H, 'pizza', new Map([['calzone', 1], ['pizza-marinara', 20]]))[0].n).toBe('Pizza marinara') });
  it('boş ve anlamsız', () => { expect(search(H, '  ')).toEqual([]); expect(search(H, 'qwxz')).toEqual([]) });
  it('bir harf yanlış', () => { expect(near('carbonra', 'carbonara')).toBe(true); expect(near('elma', 'pizza')).toBe(false) });
  it('hangi adla bulundu', () => { expect(matched(food('lentil-soup'), 'mercimek')).toBe('mercimek çorbası'); expect(matched(food('lentil-soup'), 'lentil')).toBe('') });
});
describe('miktar', () => {
  it('toplam', () => { expect(total([{ v: [100, 10, 5, 2], g: 200 }, { v: [50, 0, 10, 0], g: 100 }])).toEqual([250, 20, 20, 4]); expect(at([100, 1, 2, 3], 50)).toEqual([50, .5, 1, 1.5]); expect(total([])).toEqual([0, 0, 0, 0]) });
  it('porsiyon boyları', () => { expect(sizes(food('risotto'))).toEqual([220, 320, 450]); for (const f of FOODS) { const [a, b, c] = sizes(f); if (!f.u) expect(a < b && b < c, f.n).toBe(true) } });
  it('birimler', () => { expect(units(.5, 'slice')).toBe('½ slice'); expect(units(1.5, 'slice')).toBe('1½ slices'); expect(units(2, 'glass')).toBe('2 glasses'); expect(units(10, 'piece')).toBe('10 pieces'); expect(units(1, 'half')).toBe('1 half'); expect(amount(60, food('bread'))).toBe('2 slices, 60 g'); expect(amount(47, food('bread'))).toBe('47 g'); expect(amount(250)).toBe('250 g') });
  it('öğün saate göre', () => { const h = (x: number) => mealAt(new Date(2026, 5, 1, x).getTime()); expect([8, 13, 17, 20, 1].map(h)).toEqual([0, 1, 3, 2, 3]) });
});
describe('hedef', () => {
  const b: Body = { sex: 'm', age: 25, cm: 180, kg: 80, act: 1.55, aim: 'keep' };
  it('Mifflin-St Jeor', () => { expect(goalFor(b)[0]).toBe(2800); expect(goalFor({ ...b, aim: 'lose' })[0]).toBe(2320); expect(goalFor({ ...b, aim: 'gain' })[0]).toBe(3080); expect(goalFor({ ...b, sex: 'f', cm: 165, kg: 60, act: 1.2 })[0]).toBe(1610) });
  it('güvenli alt sınır', () => { expect(goalFor({ sex: 'f', age: 60, cm: 155, kg: 60, act: 1.2, aim: 'lose' })[0]).toBeGreaterThanOrEqual(1200); expect(goalFor({ ...b, age: 16, aim: 'lose' })).toEqual(goalFor({ ...b, age: 16, aim: 'keep' })); expect(goalFor({ ...b, kg: 55, aim: 'lose' })).toEqual(goalFor({ ...b, kg: 55, aim: 'keep' })) });
  it('besinler kaloriyi tutar', () => { for (const k of [1200, 2000, 3500]) for (const p of [undefined, 60, 200]) { const [c, a, d, f] = split(k, p); expect(Math.abs(a * 4 + d * 4 + f * 9 - c)).toBeLessThan(25) } });
});
describe('tanıma puanı', () => {
  const m: Names = { food: ['a', 'b'], not: 1, like: ['b'], dim: 2, s: [1 / 127, 1 / 127, 1 / 127, 1 / 127] }, w = Int8Array.from([127, 0, 0, 127, -127, 0, 0, 127]);
  it('en yakın önce', () => { expect(rank(Float32Array.of(3, .1), m, w)![0].id).toBe('a'); expect(rank(Float32Array.of(.6, .7), m, w)![0].id).toBe('b') });
  it('yemek değilse boş', () => { expect(rank(Float32Array.of(-1, 0), m, w)).toBeNull() });
});
export type { Food };
