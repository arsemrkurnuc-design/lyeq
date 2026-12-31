import { fold } from '../../src/util';
import type { Body, Entry, Food, Macro, Meal } from './types';

export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;
export const mealAt = (t: number): Meal => { const h = new Date(t).getHours(); return h >= 4 && h < 11 ? 0 : h >= 11 && h < 16 ? 1 : h >= 18 && h < 23 ? 2 : 3 };

// —— Günler ——
export const keyOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
export const timeOf = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime() };

// —— Toplama ——
export const at = (v: Macro, g: number): Macro => v.map(x => x * g / 100) as Macro;
export const total = (l: Pick<Entry, 'v' | 'g'>[]): Macro => l.reduce<Macro>((a, e) => at(e.v, e.g).map((x, i) => x + a[i]) as Macro, [0, 0, 0, 0]);
export const kcal = (e: Pick<Entry, 'v' | 'g'>) => Math.round(e.v[0] * e.g / 100);

// —— Porsiyon ——
const nice = (g: number) => (g < 60 ? Math.max(1, Math.round(g / 5) * 5) : Math.round(g / 10) * 10);
export const sizes = (f: Food): [number, number, number] => [nice(f.g * .7), f.g, nice(f.g * 1.4)];
export const usual = (f: Food) => f.g * (f.u ? f.q ?? 1 : 1);
const PL: Record<string, string> = { half: 'halves', glass: 'glasses' };
export const units = (n: number, u: string) => { const s = String(n).replace(/\.5$/, '½').replace(/^0½/, '½'); return `${s} ${n > 1 ? PL[u] ?? u + 's' : u}` };
/** "2 slices, 60 g" ya da "250 g" */
export const amount = (g: number, f?: Food) => {
  const gr = `${Math.round(g * 10) / 10} g`; if (!f?.u) return gr;
  const n = g / f.g; return Math.abs(n * 2 - Math.round(n * 2)) < .02 && n >= .5 ? `${units(Math.round(n * 2) / 2, f.u)}, ${gr}` : gr;
};

// —— Günlük hedef: Mifflin-St Jeor ——
export const ACTS: [number, string, string][] = [[1.2, 'Mostly sitting', 'Desk work, little exercise'], [1.375, 'Lightly active', 'Training 1 to 3 days a week'], [1.55, 'Active', 'Training 3 to 5 days a week'], [1.725, 'Very active', 'Training 6 or 7 days a week']];
export const bmi = (b: Body) => b.kg / (b.cm / 100) ** 2;
/** Zayıf ya da 18 yaş altındaysa kilo verme hedefi hesaplanmaz */
export const noLoss = (b: Body) => b.age < 18 || bmi(b) < 18.5;
export function goalFor(b: Body): Macro {
  const base = (10 * b.kg + 6.25 * b.cm - 5 * b.age + (b.sex === 'm' ? 5 : -161)) * b.act;
  const aim = b.aim === 'lose' && noLoss(b) ? 'keep' : b.aim;
  const low = Math.min(base, b.sex === 'm' ? 1500 : 1200);
  const k = Math.round(Math.max(low, base * (aim === 'lose' ? .83 : aim === 'gain' ? 1.1 : 1)) / 10) * 10;
  const ref = Math.min(b.kg, 27 * (b.cm / 100) ** 2); // protein, fazla kilodan etkilenmesin
  return split(k, ref * (aim === 'lose' ? 1.8 : 1.6));
}
export function split(k: number, protein = k * .25 / 4): Macro {
  const p = Math.round(Math.min(protein, k * .35 / 4) / 5) * 5, f = Math.round(k * .3 / 9 / 5) * 5;
  return [k, p, Math.max(0, Math.round((k - p * 4 - f * 9) / 4 / 5) * 5), f];
}

// —— Arama: İngilizce, Türkçe ve İtalyanca ——
interface Hay { f: Food; n: string; all: string; words: string[]; heads: string[]; r: number }
const plain = (s: string) => fold(s).replace(/[^\p{L}\p{N}%]+/gu, ' ').trim();
/** Listede her bölüm en bilinenden başlar: r, yemeğin bölümündeki sırası */
export const index = (l: Food[]): Hay[] => { const c = new Map<string, number>(); return l.map(f => { const heads = [f.n, f.tr ?? '', f.it ?? ''].flatMap(s => s.split(' / ')).map(plain), all = heads.join(' '), r = c.get(f.c ?? '') ?? 0; c.set(f.c ?? '', r + 1); return { f, n: heads[0], all, heads, r, words: [...new Set(all.split(/[^a-z0-9%]+/).filter(Boolean))] } }) };
/** b, a'nın başına en çok bir harf farkıyla uyuyor mu */
export function near(a: string, b: string) {
  const w = b.slice(0, a.length + 1); let p = Array.from({ length: w.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= w.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === w[j - 1] ? 0 : 1)); p = q }
  return Math.min(...p) <= 1;
}
export function search(h: Hay[], q: string, rank: Map<string, number> = new Map(), max = 40): Food[] {
  const s = plain(q), t = s.split(' ').filter(Boolean); if (!t.length) return [];
  const run = (hit: (x: Hay, w: string) => number) => h.map(x => {
    let p = 0; for (const w of t) { const k = hit(x, w); if (!k) return null; p += k }
    const pos = ` ${x.all}`.indexOf(` ${s}`);
    return { f: x.f, p: p / t.length + Math.max(...x.heads.map(h => (h === s ? 30 : `${h} `.startsWith(`${s} `) ? 22 : ` ${h}`.endsWith(` ${s}`) ? 18 : h.startsWith(s) ? 8 : 0))) + (pos >= 0 ? 12 : 0) + (`${x.n} `.startsWith(`${s} `) ? 6 : 0) - x.n.length / 10 - Math.min(30, x.r) / 3 + Math.min(20, rank.get(x.f.id) ?? 0) + (x.f.own ? 8 : 0) };
  }).filter(x => x !== null).sort((a, b) => b.p - a.p).slice(0, max).map(x => x.f);
  const exact = run((x, w) => (x.words.includes(w) ? 38 : x.words.some(y => y.startsWith(w)) ? 30 : w.length > 2 && x.all.includes(w) ? 10 : 0));
  return exact.length ? exact : run((x, w) => (w.length > 3 && x.words.some(y => near(w, y)) ? 10 : 0));
}
/** Başka dilde arandıysa hangi adla bulunduğunu göster */
export function matched(f: Food, q: string) {
  const t = fold(q).trim().split(/\s+/).filter(Boolean); if (!t.length || t.every(w => fold(f.n).includes(w))) return '';
  for (const s of [f.tr, f.it]) {
    const w = (s ?? '').split(' '), on = w.map(x => t.some(k => fold(x).startsWith(k)));
    if (!t.every(k => w.some(x => fold(x).startsWith(k)))) continue;
    return w.length <= 4 ? s! : w.slice(on.indexOf(true), on.lastIndexOf(true) + 1).join(' ');
  }
  return '';
}

// —— Fotoğraf ——
export interface Names { food: string[]; not: number; like: string[]; dim: number; s: number[] }
/**
 * Fotoğrafın sayısal karşılığını her yemeğin adıyla karşılaştırır; örnek fotoğrafı olan yemeklerde ona benzerliği de ekler.
 * Yemek dışı bir şeye daha çok benziyorsa null.
 */
export function rank(img: Float32Array, m: Names, w: Int8Array): { id: string; p: number }[] | null {
  let l = 0; for (const x of img) l += x * x; l = Math.sqrt(l) || 1;
  const dot = (r: number) => { let a = 0; for (let i = 0, o = r * m.dim; i < m.dim; i++) a += img[i] * w[o + i]; return a * m.s[r] / l };
  const F = m.food.length, out = m.food.map((id, i) => ({ id, p: dot(i) })), ix = new Map(m.food.map((id, i) => [id, i]));
  let not = -1; for (let i = 0; i < m.not; i++) not = Math.max(not, dot(F + i));
  if (not > Math.max(...out.map(o => o.p)) + .01) return null;
  m.like.forEach((id, i) => { out[ix.get(id)!].p += .5 * Math.max(0, dot(F + m.not + i) - .7) });
  return out.sort((a, b) => b.p - a.p);
}
