import { createEmptyCard, fsrs, Rating, State, type Card as FCard } from 'ts-fsrs';
import { lesson, line, lineIds, low, steps, uncap, unit, UNITS, word, wordIds } from './course';
import type { Card, Day, Done, Item, Line, Word } from './types';

export type Rand = () => number;
/** Tohumlu rastgelelik: test edilebilir olsun diye */
export const rng = (a: number): Rand => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
export const shuffle = <T,>(l: readonly T[], r: Rand = Math.random) => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]] } return o };
export const keyOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
export const timeOf = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime() };
export const shift = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); return keyOf(new Date(y, m - 1, d + n, 12).getTime()) };

// —— Aralıklı tekrar (FSRS) ——
const F = fsrs({ request_retention: .9, maximum_interval: 365, enable_fuzz: true, enable_short_term: false });
const R = { no: Rating.Again, soft: Rating.Hard, ok: Rating.Good } as const;
/** Kart gün başında tekrar edilir: saat farkı yüzünden ertesi güne sarkmasın */
export function grade(id: string, c: Card | undefined, g: keyof typeof R, now: number): Card {
  const f: FCard = c ? { ...createEmptyCard(c.at), due: new Date(c.due), stability: c.s, difficulty: c.d, reps: c.n, lapses: c.miss, state: c.st as State, last_review: new Date(c.at) } : createEmptyCard(now);
  const n = F.next(f, new Date(now), R[g]).card, due = new Date(n.due); due.setHours(3, 0, 0, 0);
  return { id, due: due.getTime(), s: n.stability, d: n.difficulty, n: n.reps, miss: n.lapses, at: now, st: n.state };
}
export const isDue = (c: Card, now: number) => c.due <= now;
/** Unutulmaya en yakın olan önce */
export const dueList = (cards: Iterable<Card>, now: number) => [...cards].filter(c => isDue(c, now)).sort((a, b) => (now - b.at) / b.s - (now - a.at) / a.s);

// —— Cevap denetimi ——
const APO: Record<string, string> = { e: 'è', perche: 'perché', cosi: 'così', piu: 'più', gia: 'già', puo: 'può', citta: 'città', caffe: 'caffè' };
export const clean = (s: string) => low(s).replace(/[’‘`´]/g, "'").replace(/(?<![\p{L}'])(\p{L}+)'(?=\s|$|[.,!?])/gu, (m, w) => APO[w] ?? m).replace(/[^\p{L}\p{N}' ]/gu, ' ').replace(/\s+/g, ' ').trim();
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const PRON = /^(io|tu|lui|lei|noi|voi|loro) /, ART = /^(?:il|lo|la|i|gli|le|un|uno|una) |^l'|^un'/;
const TIME = ['a colazione', 'di solito', 'a volte', 'ogni giorno', 'ogni mattina', 'ogni sera', 'ogni tanto', 'la mattina', 'la sera', 'il pomeriggio', 'questa sera', 'questa settimana', 'domani mattina', 'domani sera', 'ieri sera', 'adesso', 'oggi', 'domani', 'ieri', 'stasera', 'stamattina', 'sempre', 'spesso', 'ora', 'dopo', 'prima', 'purtroppo'];
/** Zaman sözü başta da sonda da olabilir: oggi lavoro = lavoro oggi */
const loose = (s: string) => { for (const t of TIME) { if (s.startsWith(t + ' ')) return `${s.slice(t.length + 1)} @${t}`; if (s.endsWith(' ' + t)) return `${s.slice(0, -t.length - 1)} @${t}` } return s };
function dist(a: string, b: string) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp: number[] = [];
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1) } pp = p; p = c }
  return p[b.length];
}
export type Mark = 'twin' | 'self' | 'ok' | 'accent' | 'typo' | 'order' | 'article' | 'no';
/**
 * Yazılan cevabı değerlendir. Aksan unutulması ve tek harf kayması bağışlanır; son harf bağışlanmaz,
 * çünkü İtalyancada anlamı son harf taşır (parlo / parla). known: yazılan başka bir gerçek kelimeyse yanlıştır.
 */
export function check(got: string, want: string, o: { word?: boolean; known?: (w: string) => boolean } = {}): Mark {
  const g = clean(got), w = clean(want); if (!g) return 'no';
  if (g === w) return 'ok';
  const s = (x: string) => x.replace(PRON, '');
  if (s(g) === s(w)) return 'ok';
  if (plain(s(g)) === plain(s(w))) return 'accent';
  const z = (x: string) => s(loose(s(x)));
  if (z(g) === z(w)) return 'order';
  if (plain(z(g)) === plain(z(w))) return 'accent';
  if (o.word && !ART.test(g) && ART.test(w) && plain(g) === plain(w.replace(ART, ''))) return 'article';
  const a = plain(s(g)).split(/ |(?<=')/), b = plain(s(w)).split(/ |(?<=')/); if (a.length !== b.length) return 'no';
  let bad = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { bad++; if (b[i].length < 4 || dist(a[i], b[i]) > 1 || a[i].at(-1) !== b[i].at(-1) || o.known?.(a[i])) return 'no' }
  return bad <= (b.length > 5 ? 2 : 1) ? 'typo' : 'no';
}
export const passes = (m: Mark) => m !== 'no';
export const soft = (m: Mark) => m === 'typo' || m === 'article' || m === 'twin' || m === 'self';

// —— Seçenekler ——
const senses = (s: string) => low(s).replace(/\([^)]*\)/g, '').split(/[,;/]/).map(x => x.trim()).filter(Boolean);
/** İki kelime birbirinin yerine doğru sayılabilir mi? */
export const clash = (a: Word, b: Word) => low(a.it) === low(b.it) || low(a.tr) === low(b.tr) || senses(a.tr).some(x => senses(b.tr).includes(x)) || (!!a.en && !!b.en && senses(a.en).some(x => senses(b.en!).includes(x)));
const shape = (w: string) => (/ \.\.\. |\?$/.test(w) ? 'q' : /^(il|lo|la|l'|i|gli|le) ?/.test(w) && !/^(lo|la|li|le|gli|i|il)$/.test(w) ? 'n' : /(are|ere|ire|arsi|ersi|irsi)( \S+)?$/.test(w) ? 'v' : w.includes(' ') ? 'p' : 'o');
const all = (() => { let l: [string, Word][] | null = null; return () => l ??= steps.filter(s => !s.endsWith('.5')).flatMap(s => wordIds(s).map(id => [id, word(id)] as [string, Word])) })();
/** Aynı anlama gelen başka bir kelime yazıldıysa o da doğrudur: dönmek = tornare, girare */
export const twin = (got: string, id: string) => { const me = word(id), g = plain(clean(got)).replace(ART, ''); return all().some(([x, w]) => x !== id && senses(w.tr).some(s => senses(me.tr).includes(s)) && plain(clean(w.it)).replace(ART, '') === g) };
/** Benzer biçimde, yakın derslerden, anlamı çakışmayan üç kelime */
export function others(id: string, r: Rand, n = 3): string[] {
  const me = word(id), L = all(), at = L.findIndex(x => x[0] === id), from = Math.max(0, at - 90), near = L.slice(from, at + 12).filter(x => !clash(x[1], me));
  const same = near.filter(x => shape(x[1].it) === shape(me.it)), out: [string, Word][] = [];
  for (const x of [...shuffle(same, r), ...shuffle(near, r), ...L]) { if (out.length === n) break; if (x[0] !== id && !clash(x[1], me) && !out.some(y => y[0] === x[0] || clash(y[1], x[1]))) out.push(x) }
  return out.map(x => x[0]);
}
const choose = (id: string, r: Rand) => shuffle([id, ...others(id, r)], r);
export const gapText = (l: Line) => l.it.slice(l.gap!.a, l.gap!.a + l.gap!.n);
export const gapOptions = (l: Line, r: Rand) => shuffle([gapText(l), ...l.gap!.no], r);

/** Kelime karoları. Uzun cümlelerde ikişer ikişer */
export function tokens(l: string) {
  const w = l.replace(/ - /g, ' ').replace(/[.,!?;:"«»…]+/g, '').split(/\s+/).filter(Boolean); if (w.length) w[0] = uncap(w[0]);
  if (w.length <= 9) return w;
  const out: string[] = [], pair = w.length - 9; for (let i = 0, k = 0; i < w.length; i++) { if (k < pair && i + 1 < w.length) { out.push(`${w[i]} ${w[++i]}`); k++ } else out.push(w[i]) } return out;
}
function bank(id: string, r: Rand) {
  const l = line(id), t = tokens(l.it), has = new Set(t.map(low)), step = id.split('.').slice(1, 3).join('.');
  const no = (l.gap?.no ?? []).map(uncap), pool = [...no, ...lineIds(step).flatMap(x => tokens(line(x).it))].filter(x => !x.includes(' ') && !has.has(low(x)));
  return shuffle([...t, ...[...new Set([...no.slice(0, 1).filter(x => !x.includes(' ') && !has.has(low(x))), ...shuffle(pool, r)])].slice(0, t.length > 6 ? 2 : 3)], r);
}
const typeable = (s: string) => !/[,/]|\.\.\.|[!?]$/.test(s);
const canType = (w: Word) => typeable(w.it) && w.it.length <= 22;

// —— Ders ——
const W = (id: string) => `w.${id.split('.').slice(1).join('.')}`, G = (id: string) => `g.${id.split('.').slice(1, 3).join('.')}`;
const byWord = (k: 'pick' | 'pickIt' | 'hear', w: string, r: Rand): Item => ({ k, w, o: choose(w, r), c: W(w) });
const byGap = (s: string, r: Rand): Item => ({ k: 'gap', s, o: gapOptions(line(s), r), c: G(s) });
const byTiles = (k: 'tiles' | 'hearTiles', s: string, r: Rand): Item => ({ k, s, o: bank(s, r), c: G(s) });
const typed = (s: string): Item => ({ k: 'type', s, c: s[0] === 'w' ? W(s) : G(s) });

/** Yeni ders: önce tanı, hemen hatırla, cümlede gör, sonra kendin kur */
export function buildLesson(step: string, r: Rand = Math.random): Item[] {
  const ws = wordIds(step), ls = lineIds(step), L = lesson(step), lv = unit(Number(step.split('.')[0])).level, out: Item[] = [], meet = (w: string): Item => ({ k: 'meet', w });
  const gaps = ls.filter(s => line(s).gap), free = ls.filter(s => !line(s).gap), q = (a: string[]) => a.shift();
  const first = [...gaps], later = shuffle(ls, r);
  // 1. grup: 4 kelime
  out.push(meet(ws[0]), meet(ws[1]), byWord('pick', ws[0], r), meet(ws[2]), byWord('hear', ws[1], r), meet(ws[3]), byWord('pick', ws[2], r), { k: 'match', ws: ws.slice(0, 4) });
  for (let i = 0; i < 2; i++) { const s = q(first); if (s) out.push(byGap(s, r)) }
  // 2. grup: 3 kelime
  out.push(meet(ws[4]), meet(ws[5]), byWord('pick', ws[4], r), meet(ws[6]), byWord('hear', ws[5], r), byWord('pickIt', ws[6], r));
  if (free[0]) out.push(byTiles('hearTiles', free[0], r));
  for (const s of first) out.push(byGap(s, r));
  // Üretme: kelimeleri yaz, cümleleri kur
  const write = shuffle(ws.filter(w => canType(L.words[Number(w.split('.')[3])])), r), build = later.filter(s => s !== free[0]);
  const fits = (s: string) => line(s).it.length <= (lv === 'A1' ? 20 : lv === 'A2' ? 34 : 60);
  const a = q(write), b = q(write), c = q(write);
  if (a) out.push(typed(a));
  const s1 = q(build); if (s1) out.push(byTiles('tiles', s1, r));
  if (b) out.push(typed(b));
  const s2 = q(build); if (s2) out.push(lv !== 'A1' && fits(s2) ? { k: 'dict', s: s2, c: G(s2) } : byTiles('hearTiles', s2, r));
  if (c) out.push(typed(c)); else out.push(byWord('pickIt', ws[3], r));
  const s3 = q(build); if (s3) out.push((lv[0] === 'B' || lv === 'A2') && fits(s3) ? typed(s3) : byTiles('tiles', s3, r));
  const s4 = q(build) ?? free[0] ?? ls[0]; out.push({ k: 'say', s: s4 });
  return out;
}

/** Tekrar sorusu: kart ne kadar sağlamsa soru o kadar zor */
export function ask(id: string, c: Card | undefined, r: Rand): Item {
  const body = id.slice(2);
  if (id[0] === 'g') {
    const ls = lineIds(body), gaps = ls.filter(s => line(s).gap), x = r(), n = c?.n ?? 0;
    if (gaps.length && (n < 2 || x < .45)) return byGap(gaps[Math.floor(r() * gaps.length)], r);
    const s = ls[Math.floor(r() * ls.length)]; return x < .8 ? byTiles(x < .65 ? 'tiles' : 'hearTiles', s, r) : line(s).it.length <= 40 ? typed(s) : byTiles('tiles', s, r);
  }
  const n = c?.n ?? 0, x = r(), can = canType(word(id));
  if (n >= 2 && can && x < (n >= 4 ? .7 : .45)) return typed(id);
  return byWord(x < .6 ? (n ? 'pickIt' : 'pick') : x < .8 ? 'hear' : 'pick', id, r);
}
/** Aynı türden sorular arka arkaya yığılmasın */
export function spread(l: Item[]) {
  const o = [...l]; for (let i = 2; i < o.length; i++) if (o[i].k === o[i - 1].k && o[i].k === o[i - 2].k) { const j = o.findIndex((x, n) => n > i && x.k !== o[i].k); if (j > 0) [o[i], o[j]] = [o[j], o[i]] } return o;
}
export const buildReview = (due: Card[], r: Rand = Math.random) => spread(shuffle(due, r).map(c => ask(c.id, c, r)));
/** Altıncı gün: ünitenin en zayıf kelimeleri ve beş kuralı */
export function buildCheck(u: number, cards: Map<string, Card>, r: Rand = Math.random): Item[] {
  const weak = (a: string) => { const c = cards.get(a); return c ? c.miss * 10 + c.d : 5 };
  const ws = shuffle([0, 1, 2, 3, 4].flatMap(i => wordIds(`${u}.${i}`)), r).sort((a, b) => weak(b) - weak(a)).slice(0, 9), m = shuffle([0, 1, 2, 3, 4].flatMap(i => wordIds(`${u}.${i}`)).filter(w => !ws.includes(w)), r), four: string[] = [];
  for (const w of m) if (four.length < 4 && !four.some(x => clash(word(x), word(w)))) four.push(w);
  const fake = (id: string) => ask(id, { n: 3 } as Card, r);
  return [{ k: 'match', ws: four }, ...spread(shuffle([...ws.map(fake), ...[0, 1, 2, 3, 4].map(i => fake(`g.${u}.${i}`))], r))];
}

// —— Seviye testi ——
/** Her soru bir ünitenin boşluk cümlesi. Seviye tahmini 0–60 arası olasılıklarla tutulur. */
export interface Test { p: number[]; asked: string[]; n: number }
export const LEVELS_N = UNITS.length;
/** Başlayanlar daha çok: ilk sorular orta-kolaydan gelsin */
export const newTest = (): Test => { const w = Array.from({ length: LEVELS_N + 1 }, (_, i) => Math.exp(-i / 22)), s = w.reduce((a, b) => a + b, 0); return { p: w.map(x => x / s), asked: [], n: 0 } };
/** level: bitirilmiş ünite sayısı; bilinen ünitelerde ~.95, bilinmeyenlerde şans */
const knows = (level: number, u: number) => .22 + .73 / (1 + Math.exp(-(level - u + .5) / 2.6));
export const mean = (t: Test) => t.p.reduce((a, x, i) => a + x * i, 0);
export const spreadOf = (t: Test) => { const m = mean(t); return Math.sqrt(t.p.reduce((a, x, i) => a + x * (i - m) ** 2, 0)) };
export function nextQuestion(t: Test, r: Rand = Math.random): { s: string; u: number } {
  const u = Math.min(LEVELS_N, Math.max(1, Math.round(mean(t) + .5)));
  for (let k = 0; ; k++) for (const v of k ? [u + k, u - k] : [u]) {
    if (v < 1 || v > LEVELS_N) continue;
    const l = [0, 1, 2, 3, 4].flatMap(i => lineIds(`${v}.${i}`)).filter(s => line(s).gap && !t.asked.includes(s)); if (l.length && t.asked.filter(s => s.startsWith(`s.${v}.`)).length < 3) return { s: l[Math.floor(r() * l.length)], u: v };
  }
}
/** known: 'bilmiyorum' tahmin sayılmaz */
export function answer(t: Test, q: { s: string; u: number }, good: boolean): Test {
  const p = t.p.map((x, i) => x * (good ? knows(i, q.u) : 1 - knows(i, q.u))), s = p.reduce((a, b) => a + b, 0);
  return { p: p.map(x => x / s), asked: [...t.asked, q.s], n: t.n + 1 };
}
export const MAXQ = 25;
export const finished = (t: Test) => t.n >= MAXQ || (t.n >= 12 && spreadOf(t) < 2.4) || (t.n >= 6 && mean(t) < 1.2);
/** Emin olmak için bir adım geriden başlat */
export const startUnit = (t: Test) => Math.min(LEVELS_N, Math.max(1, Math.floor(mean(t) + 1 - spreadOf(t) * .3)));

// —— Rota ve seri ——
/** Sıradaki adım: başlangıç ünitesinden sonra bitmemiş ilk gün, o bittiyse baştan */
export const nextStep = (done: Map<string, Done>, from: number) => steps.find(s => Number(s.split('.')[0]) >= from && !done.has(s)) ?? steps.find(s => !done.has(s)) ?? null;
export const unitDone = (done: Map<string, Done>, n: number) => [0, 1, 2, 3, 4, 5].filter(i => done.has(`${n}.${i}`)).length;
/** Üst üste çalışılan gün. Bugün çalışılmadıysa dünden sayılır. */
export function streak(days: Map<string, Day>, today: string) {
  const on = (k: string) => (days.get(k)?.less ?? 0) > 0; let k = on(today) ? today : shift(today, -1), n = 0; while (on(k)) { n++; k = shift(k, -1) } return n;
}
/** İki hafta arası yarış puanı: pazartesiden bugüne */
export const weekKey = (today: string) => shift(today, -((new Date(timeOf(today)).getDay() + 6) % 7));
export const weekPts = (days: Map<string, Day>, today: string) => { let s = 0; for (let k = weekKey(today); k <= today; k = shift(k, 1)) s += days.get(k)?.pts ?? 0; return s };
