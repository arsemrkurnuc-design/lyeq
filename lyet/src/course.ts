import data from './course.json';
import gloss from './gloss.json';
import type { Lesson, Line, Unit, Word } from './types';

export const UNITS = data.units as Unit[];
export const DAYS = UNITS.length * 6;
const CAPS = new Set(data.caps), G = gloss as Record<string, string[]>;
export const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const;
export const LEVEL_TEXT = { A1: 'İlk adımlar', A2: 'Günlük hayat', B1: 'Kendi başına', B2: 'Rahatça' };

const parts = (id: string) => id.split('.').slice(1).map(Number);
export const unit = (n: number) => UNITS[n - 1];
export const lesson = (id: string): Lesson => { const [u, l] = id.split('.').map(Number); return UNITS[u - 1].lessons[l] };
export const word = (id: string): Word => { const [u, l, i] = parts(id); return UNITS[u - 1].lessons[l].words[i] };
export const line = (id: string): Line => { const [u, l, i] = parts(id); return UNITS[u - 1].lessons[l].lines[i] };
export const steps = UNITS.flatMap(u => [0, 1, 2, 3, 4, 5].map(i => `${u.n}.${i}`));
export const dayOf = (step: string) => steps.indexOf(step) + 1;
export const wordIds = (step: string) => lesson(step).words.map((_, i) => `w.${step}.${i}`);
export const lineIds = (step: string) => lesson(step).lines.map((_, i) => `s.${step}.${i}`);
export const stepTitle = (step: string) => { const [u, i] = step.split('.').map(Number); return i === 5 ? UNITS[u - 1].talk.title : UNITS[u - 1].lessons[i].title };

export const low = (s: string) => s.toLocaleLowerCase('it');
/** Cümle başındaki büyük harfi, özel ad değilse küçült */
export const uncap = (w: string) => { const m = w.match(/[A-Za-zÀ-ÿİıŞşĞğ]+/g)?.at(-1) ?? w; return CAPS.has(m) ? w : w[0].toLowerCase() + w.slice(1) };
/** Cümleyi dokunulabilir kelimelere böler: l', dell', c' ayrı kelimedir */
export const split = (s: string) => s.match(/[A-Za-zÀ-ÿİıŞşĞğ]+(?:['’])?|\d+|[^A-Za-zÀ-ÿİıŞşĞğ\d]+/g) ?? [];
/** Dokunulan kelimenin anlamı */
export function meaning(w: string): { w: string; tr: string; base?: string } | null {
  const k = low(w).replace(/’/g, "'"), m = Object.hasOwn(G, k) ? G[k] : Object.hasOwn(G, k.replace(/'$/, '')) ? G[k.replace(/'$/, '')] : null;
  if (CAPS.has(w) && (!m || /^(Franca|Marina|Mira|Can|Conti|Rossi|Bianchi)$/.test(w))) return { w, tr: 'özel ad' };
  return m ? { w, tr: m[0], base: m[1] && m[1] !== k ? m[1] : undefined } : null;
}
