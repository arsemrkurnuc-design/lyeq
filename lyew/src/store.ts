import { batch, computed, signal } from '@preact/signals';
import * as db from '../../src/db';
import { toast } from '../../src/nav';
import { addDays, uid } from '../../src/util';
import { FOODS } from './foods';
import { index, keyOf, mealAt, timeOf } from './logic';
import type { Entry, Food, Meal, Settings, Weight } from './types';

db.useDb('lyew', ['entries', 'foods', 'weights', 'images', 'kv']);
const DEFAULTS: Settings = { theme: 'auto', slice: true, goal: null, body: null, lastBackup: 0, hideInstall: false };
export const ready = signal(false);
export const settings = signal<Settings>(DEFAULTS);
export const entries = signal<Entry[]>([]); // eskiden yeniye
export const own = signal<Food[]>([]);
export const weights = signal<Weight[]>([]); // eskiden yeniye
/** Ekranda açık olan gün */
export const day = signal(keyOf(Date.now()));

const byId = computed(() => new Map([...FOODS, ...own.value].map(f => [f.id, f])));
export const foodOf = (id: string) => byId.value.get(id);
export const hay = computed(() => index([...own.value, ...FOODS]));
export const byDay = computed(() => { const m = new Map<string, Entry[]>(); for (const e of entries.value) { const l = m.get(e.d); if (l) l.push(e); else m.set(e.d, [e]) } return m });
/** Son kullanılan miktar */
export const lastOf = (f: string) => entries.value.findLast(e => e.f === f && !e.x);
/** Sık ve yakında yenenler; bu öğünde yenenler biraz öne geçer */
export const habit = computed(() => {
  const now = Date.now(), meal = mealAt(now), m = new Map<string, number>();
  for (const e of entries.value.slice(-600)) if (e.f && foodOf(e.f)) m.set(e.f, (m.get(e.f) ?? 0) + (e.m === meal ? 7 : 4) * .95 ** Math.max(0, (now - e.t) / 864e5));
  return m;
});
export const recent = computed(() => [...habit.value].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([id]) => foodOf(id)!));

const fail = (e: unknown) => { console.error(e); toast('Couldn’t save. Make sure your phone has free space.') };
const save = (p: Promise<unknown>) => { p.catch(fail) };
const order = (a: Entry, b: Entry) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.t - b.t);
const byDate = (a: Weight, b: Weight) => (a.d < b.d ? -1 : 1);

export async function boot() {
  const [es, fs, ws, st] = await Promise.all([db.all<Entry>('entries'), db.all<Food>('foods'), db.all<Weight>('weights'), db.get<Settings>('kv', 'settings')]);
  batch(() => { settings.value = { ...DEFAULTS, ...st }; entries.value = es.sort(order); own.value = fs; weights.value = ws.sort(byDate) });
  ready.value = true;
}
export const setSettings = (p: Partial<Settings>) => { settings.value = { ...settings.value, ...p }; save(db.put('kv', 'settings', settings.value)) };

export function saveEntry(e: Entry) {
  entries.value = [...entries.value.filter(x => x.id !== e.id), e].sort(order); save(db.put('entries', e.id, e));
}
export function removeEntry(id: string) {
  const e = entries.value.find(x => x.id === id); if (!e) return;
  entries.value = entries.value.filter(x => x.id !== id); save(db.del('entries', id));
  toast(`${e.n} deleted`, () => saveEntry(e));
}
/** Dünkü öğünü bugüne kopyala */
export function repeat(from: string, to: string, m: Meal) {
  const l = (byDay.value.get(from) ?? []).filter(e => e.m === m).map((e, i) => ({ ...e, id: uid(), d: to, t: stamp(to) + i, ph: undefined }));
  l.forEach(saveEntry); toast(`${l.length} added`, () => { for (const e of l) { entries.value = entries.value.filter(x => x.id !== e.id); save(db.del('entries', e.id)) } });
}
/** Geçmiş güne eklenen kayıt o günün içinde kalsın */
export const stamp = (d: string) => (d === keyOf(Date.now()) ? Date.now() : timeOf(d));
export const prevDay = (d: string) => keyOf(addDays(timeOf(d), -1));

export function saveFood(f: Food) { own.value = [f, ...own.value.filter(x => x.id !== f.id)]; save(db.put('foods', f.id, f)) }
export function removeFood(id: string) { own.value = own.value.filter(x => x.id !== id); save(db.del('foods', id)) }
export function saveWeight(d: string, kg: number) { weights.value = [...weights.value.filter(w => w.d !== d), { d, kg }].sort(byDate); save(db.put('weights', d, { d, kg })) }
export function removeWeight(d: string) { weights.value = weights.value.filter(w => w.d !== d); save(db.del('weights', d)) }

// —— Fotoğraflar ——
const shown = new Map<string, Promise<string | undefined>>();
export const saveImage = (id: string, url: string) => { shown.set(id, Promise.resolve(url)); save(db.put('images', id, url)) };
export const imageOf = (id: string) => { let p = shown.get(id); if (!p) shown.set(id, p = db.get<string>('images', id).catch(() => undefined)); return p };
/** Hiçbir kayıtta kalmayan fotoğrafları temizle (geri al süresi geçtikten sonra, açılışta) */
export async function sweep() {
  const used = new Set(entries.value.map(e => e.ph)); for (const [k] of await db.entries('images')) if (!used.has(k)) await db.del('images', k);
}

// —— Yedek ——
export async function exportData() {
  return JSON.stringify({ app: 'lyew', v: 1, at: Date.now(), entries: entries.value, foods: own.value, weights: weights.value, settings: settings.value, images: Object.fromEntries(await db.entries('images')) });
}
const isN = (x: unknown) => typeof x === 'number' && Number.isFinite(x), isV = (v: unknown) => Array.isArray(v) && v.length === 4 && v.every(isN), isD = (d: unknown) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
export async function importData(text: string) {
  let d: any; try { d = JSON.parse(text) } catch { throw new Error('This file couldn’t be read.') }
  if (d?.app !== 'lyew' || !Array.isArray(d.entries)) throw new Error(d?.app === 'lyeq' ? 'This is a Lyeq workout backup.' : 'This isn’t a Lyew backup.');
  const fs: Food[] = d.foods ?? [], ws: Weight[] = d.weights ?? [], es: Entry[] = d.entries;
  if (!es.every(e => e && typeof e.id === 'string' && isD(e.d) && [0, 1, 2, 3].includes(e.m) && isN(e.t) && isN(e.g) && isV(e.v) && typeof e.n === 'string') || !fs.every(f => f && typeof f.id === 'string' && typeof f.n === 'string' && isV(f.v) && isN(f.g)) || !ws.every(w => w && isD(w.d) && isN(w.kg))) throw new Error('This backup looks damaged.');
  for (const e of es) await db.put('entries', e.id, e);
  for (const f of fs) await db.put('foods', f.id, f);
  for (const w of ws) await db.put('weights', w.d, w);
  for (const [k, v] of Object.entries(d.images ?? {})) if (typeof v === 'string' && v.startsWith('data:image/')) await db.put('images', k, v);
  shown.clear();
  const ei = new Set(es.map(e => e.id)), fi = new Set(fs.map(f => f.id)), wi = new Set(ws.map(w => w.d));
  batch(() => {
    entries.value = [...entries.value.filter(e => !ei.has(e.id)), ...es].sort(order); own.value = [...fs, ...own.value.filter(f => !fi.has(f.id))]; weights.value = [...weights.value.filter(w => !wi.has(w.d)), ...ws].sort(byDate);
    if (!settings.value.goal && isV(d.settings?.goal)) setSettings({ goal: d.settings.goal, body: d.settings.body ?? null });
  });
  return es.length;
}
export async function wipe() {
  await Promise.all(['entries', 'foods', 'weights', 'images'].map(s => db.clear(s))); shown.clear();
  batch(() => { entries.value = []; own.value = []; weights.value = []; setSettings({ goal: null, body: null }) });
}
