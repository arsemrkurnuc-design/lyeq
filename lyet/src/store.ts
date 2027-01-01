import { batch, computed, signal } from '@preact/signals';
import * as db from '../../src/db';
import { toast } from '../../src/nav';
import { steps } from './course';
import { buildCheck, buildLesson, buildReview, dueList, grade, keyOf, nextStep, streak, weekPts } from './logic';
import { stepTitle, wordIds } from './course';
import type { Card, Day, Done, Item, Session, Settings } from './types';

db.useDb('lyet', ['cards', 'days', 'done', 'kv']);
const DEFAULTS: Settings = { theme: 'auto', chime: true, intro: true, mix: false, auto: true, from: null, level: null, lastBackup: 0, hideInstall: false };
export const ready = signal(false);
export const settings = signal<Settings>(DEFAULTS);
export const cards = signal<Map<string, Card>>(new Map());
export const days = signal<Map<string, Day>>(new Map());
export const done = signal<Map<string, Done>>(new Map());
export const session = signal<Session | null>(null);
/** Gece yarısı ve uygulamaya dönüşte yenilenir */
export const clock = signal(Date.now());
export const today = computed(() => keyOf(clock.value));

export const due = computed(() => dueList(cards.value.values(), clock.value));
export const next = computed(() => nextStep(done.value, settings.value.from ?? 1));
export const run = computed(() => streak(days.value, today.value));
export const points = computed(() => weekPts(days.value, today.value));
export const known = computed(() => [...cards.value.values()].filter(c => c.id[0] === 'w').length);

const fail = (e: unknown) => { console.error(e); toast('Kaydedilemedi. Telefonunda yer var mı?') };
const save = (p: Promise<unknown>) => { p.catch(fail) };
const mapOf = <T,>(l: T[], k: (x: T) => string) => new Map(l.map(x => [k(x), x]));

export async function boot() {
  const [c, d, f, st, se] = await Promise.all([db.all<Card>('cards'), db.all<Day>('days'), db.all<Done>('done'), db.get<Settings>('kv', 'settings'), db.get<Session>('kv', 'session')]);
  batch(() => { settings.value = { ...DEFAULTS, ...st }; cards.value = mapOf(c, x => x.id); days.value = mapOf(d, x => x.d); done.value = mapOf(f, x => x.id); session.value = se && se.i < se.items?.length ? se : null }); ready.value = true;
}
export const setSettings = (p: Partial<Settings>) => { settings.value = { ...settings.value, ...p }; save(db.put('kv', 'settings', settings.value)) };
const putCard = (c: Card) => { const m = new Map(cards.value); m.set(c.id, c); cards.value = m; save(db.put('cards', c.id, c)) };
function addDay(p: Partial<Day>) {
  const d = keyOf(Date.now()), o = days.value.get(d) ?? { d, pts: 0, sec: 0, ok: 0, no: 0, less: 0 }, n: Day = { d, pts: o.pts + (p.pts ?? 0), sec: o.sec + (p.sec ?? 0), ok: o.ok + (p.ok ?? 0), no: o.no + (p.no ?? 0), less: o.less + (p.less ?? 0) };
  const m = new Map(days.value); m.set(d, n); days.value = m; save(db.put('days', d, n));
}

// —— Oturum ——
export const WARM = 10;
const put = (s: Session | null) => { session.value = s; save(s ? db.put('kv', 'session', s) : db.del('kv', 'session')) };
const fresh = (kind: Session['kind'], title: string, items: Item[], step?: string): Session => ({ kind, title, step, items, i: 0, ok: 0, no: 0, sec: 0, bad: [], soft: [], seen: [], pts: 0, day: keyOf(Date.now()) });
/** Ders, vakti gelen en fazla on tekrarla başlar: ısınma ve aralıklı tekrar aynı anda */
export function startStep(step: string) {
  clock.value = Date.now(); const own = new Set(step.endsWith('.5') ? [] : [...wordIds(step), `g.${step}`]), warm = buildReview(due.value.filter(c => !own.has(c.id)).slice(0, WARM));
  put(step.endsWith('.5') ? fresh('check', stepTitle(step), [...warm, ...buildCheck(Number(step.split('.')[0]), cards.value)], step) : fresh('lesson', stepTitle(step), [...warm, ...buildLesson(step)], step));
}
export const REVIEW = 20;
export function startReview() { clock.value = Date.now(); if (due.value.length) put(fresh('review', 'Tekrar', buildReview(due.value.slice(0, REVIEW)))) }

const push = (l: string[], x: string) => (l.includes(x) ? l : [...l, x]);
/**
 * Bir cevabı işle. good null: soru değil (tanışma, sesli söyleme). Yanlış bilinen sona eklenir.
 * Vakti gelmiş kart hemen derecelenir; yeni kart dersin sonunda, dersteki en zayıf cevabına göre.
 */
export function answered(good: boolean | null, o: { soft?: boolean; miss?: string[]; sec: number }) {
  const s = session.value; if (!s) return; const it = s.items[s.i]; if (!it) return;
  const n: Session = { ...s, i: s.i + 1, sec: s.sec + o.sec }; const sec = Math.min(90, Math.max(0, o.sec));
  if (good !== null) {
    const ids = o.miss?.length ? o.miss : it.c ? [it.c] : [];
    if (!it.again) {
      const pts = good ? 1 : 0; if (good) n.ok++; else n.no++; n.pts += pts; addDay({ pts, sec, ok: good ? 1 : 0, no: good ? 0 : 1 });
      if (!good) for (const c of ids) n.bad = push(n.bad, c); else if (o.soft && it.c) n.soft = push(n.soft, it.c);
      const c = it.c ? cards.value.get(it.c) : undefined;
      if (c && it.c && !n.seen.includes(it.c) && c.due <= Date.now()) { putCard(grade(c.id, c, good ? (o.soft ? 'soft' : 'ok') : 'no', Date.now())); n.seen = push(n.seen, it.c) }
    } else addDay({ sec });
    if (!good) n.items = [...s.items, { ...it, again: 1 }];
  } else addDay({ sec });
  put(n);
}
/** Bitti: yeni kartları hafızaya al, adımı işaretle, günü say */
export function finish() {
  const s = session.value; if (!s) return; const now = Date.now();
  if (s.kind === 'lesson' && s.step) for (const c of [...wordIds(s.step), `g.${s.step}`]) if (!cards.value.has(c)) putCard(grade(c, undefined, s.bad.includes(c) ? 'no' : s.soft.includes(c) ? 'soft' : 'ok', now));
  if (s.step) { const d: Done = { id: s.step, t: now, ok: s.ok / Math.max(1, s.ok + s.no) }, m = new Map(done.value); m.set(s.step, d); done.value = m; save(db.put('done', s.step, d)) }
  addDay({ pts: 10, less: 1 }); put(null); clock.value = now;
}
export const drop = () => put(null);
export const startFrom = (u: number, level: number | null = settings.value.level) => { setSettings({ from: u, level }); drop() };

// —— Yedek ——
export const exportData = (me?: unknown) => JSON.stringify({ app: 'lyet', v: 1, me, at: Date.now(), cards: [...cards.value.values()], days: [...days.value.values()], done: [...done.value.values()], settings: settings.value });
const isN = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
export async function importData(text: string) {
  let d: any; try { d = JSON.parse(text) } catch { throw new Error('Bu dosya okunamadı.') }
  if (d?.app !== 'lyet' || !Array.isArray(d.cards) || !Array.isArray(d.days) || !Array.isArray(d.done)) throw new Error('Bu bir Lyet yedeği değil.');
  const cs = d.cards as Card[], ds = d.days as Day[], fs = d.done as Done[], ok = new Set(steps), cid = /^(w\.(\d+\.[0-4])\.[0-6]|g\.(\d+\.[0-4]))$/;
  if (!cs.every(c => { const m = typeof c?.id === 'string' && c.id.match(cid); return m && ok.has(m[2] ?? m[3]) && [c.due, c.s, c.d, c.n, c.miss, c.at, c.st].every(isN) }) || !ds.every(x => /^\d{4}-\d\d-\d\d$/.test(x?.d) && [x.pts, x.sec, x.ok, x.no, x.less].every(isN)) || !fs.every(x => ok.has(x?.id) && isN(x.t) && isN(x.ok))) throw new Error('Bu yedek bozuk görünüyor.');
  const mc = new Map(cards.value), md = new Map(days.value), mf = new Map(done.value);
  for (const c of cs) if ((mc.get(c.id)?.at ?? 0) <= c.at) mc.set(c.id, c); for (const x of ds) if ((md.get(x.d)?.pts ?? -1) <= x.pts) md.set(x.d, x); for (const x of fs) if (!mf.has(x.id)) mf.set(x.id, x);
  for (const [k, v] of mc) await db.put('cards', k, v); for (const [k, v] of md) await db.put('days', k, v); for (const [k, v] of mf) await db.put('done', k, v);
  batch(() => { cards.value = mc; days.value = md; done.value = mf; if (isN(d.settings?.from) && (settings.value.from ?? 1) < d.settings.from) setSettings({ from: d.settings.from, level: d.settings.level ?? null }); else if (settings.value.from === null) setSettings({ from: 1 }) });
  return { days: fs.length, me: d.me };
}
export async function wipe() { await Promise.all(['cards', 'days', 'done'].map(s => db.clear(s))); batch(() => { cards.value = new Map(); days.value = new Map(); done.value = new Map(); drop(); setSettings({ from: null, level: null }) }) }
