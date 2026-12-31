import { batch, computed, signal } from '@preact/signals';
import * as db from './db';
import { BUILTIN, GALLERY, STARTERS } from './data';
import { buildEntry, buildGroup, defaultItem, finalize, FIELDS, indexHistory, markPRs, nextSet, setCount, type Item } from './logic';
import type { Active, Entry, Exercise, ModeId, Settings, Template, TplItem, Workout } from './types';
import { clone, uid } from './util';
import { toast } from './nav';

const DEFAULTS: Settings = { theme: 'auto', autoRest: true, rest: 90, sound: false, clang: true, awake: true, lastBackup: 0, hideInstall: false };
export const ready = signal(false);
export const settings = signal<Settings>(DEFAULTS);
export const workouts = signal<Workout[]>([]);       // yeniden eskiye
export const templates = signal<Template[]>([]);
export const customs = signal<Exercise[]>([]);
export const active = signal<Active | null>(null);

export const library = computed(() => [...customs.value, ...BUILTIN]);
const byId = computed(() => new Map(library.value.map(e => [e.id, e])));
export const exOf = (id: string): Exercise => byId.value.get(id) ??
  { id, name: 'Deleted exercise', alias: '', group: '', sec: [], equip: '', kind: 'w', steps: [], warn: '' };
export const kindOf = (id: string) => exOf(id).kind;
export const history = computed(() => indexHistory(workouts.value));
export const histOf = (id: string, before = Infinity) => (history.value.get(id) ?? []).filter(h => h.w.start < before);

const fail = (e: unknown) => { console.error(e); toast('Couldn’t save. Make sure your phone has free space.') };
const save = (p: Promise<unknown>) => { p.catch(fail) };

export async function boot() {
  const [ws, ts, cs, st, ac, seeded] = await Promise.all([
    db.all<Workout>('workouts'), db.all<Template & { order?: number }>('templates'), db.all<Exercise>('exercises'),
    db.get<Settings>('kv', 'settings'), db.get<Active>('kv', 'active'), db.get<boolean>('kv', 'seeded'),
  ]);
  // Yarım kalan antrenmanın en taze kopyası localStorage'dadır
  let live: Active | null = ac ?? null;
  try { const s = localStorage.getItem('lyeq-active'); if (s) live = JSON.parse(s); else if (s === '') live = null } catch { /* yok */ }
  batch(() => {
    settings.value = { ...DEFAULTS, ...st };
    workouts.value = ws.sort((a, b) => b.start - a.start);
    customs.value = cs;
    templates.value = (ts as any[]).sort((a, b) => a.order - b.order).map(({ order, ...t }) => t);
    if (live && ws.some(w => w.id === live!.w.id)) live = null;
    active.value = live;
  });
  if (!seeded) { setTemplates(STARTERS.map(id => clone(GALLERY.find(g => g.id === id)!))); save(db.put('kv', 'seeded', true)) }
  ready.value = true;
}

export const setSettings = (p: Partial<Settings>) => { settings.value = { ...settings.value, ...p }; save(db.put('kv', 'settings', settings.value)) };

// —— Aktif antrenman ——
export function setActive(a: Active | null) {
  active.value = a;
  try { localStorage.setItem('lyeq-active', a ? JSON.stringify(a) : '') } catch { /* IndexedDB yeter */ }
  save(a ? db.put('kv', 'active', a) : db.del('kv', 'active'));
}
export function mutActive(f: (a: Active) => void) {
  if (!active.value) return;
  const a = clone(active.value); f(a);
  // Sayacın bağlı olduğu set silindiyse ya da değiştiyse sayacı da bırak
  const tm = a.timer; if (tm?.k === 'set' && !a.w.entries.some(e => e.sets.some(s => s.id === tm.sid && !s.done))) a.timer = null;
  setActive(a);
}
export type Modes = Record<string, ModeId>;
export function start(tpl: Template | null, modes: Modes) {
  const w: Workout = {
    id: uid(), name: tpl?.name ?? 'Workout', tpl: tpl?.id, start: Date.now(), end: 0, note: '', songs: [], shots: [],
    entries: plan((tpl?.items ?? []).map(it => ({ it })), modes),
  };
  setActive({ w, timer: null });
}
export const itemOf = (w: Workout, e: Entry): Item => {
  const t = templates.value.find(t => t.id === w.tpl)?.items.find(i => i.ex === e.ex);
  return t ?? { ...defaultItem(exOf(e.ex), settings.value.rest), sets: e.base || 3 };
};
/** Hareketleri kas bölgesine göre toplu kur; sıra değişmez */
export function plan(list: { it: Item & { ex: string }; old?: Entry }[], modes: Modes): Entry[] {
  const out: Entry[] = new Array(list.length);
  for (const g of new Set(list.map(x => exOf(x.it.ex).group))) {
    const ix = list.flatMap((x, i) => (exOf(x.it.ex).group === g ? [i] : []));
    buildGroup(ix.map(i => ({ ex: exOf(list[i].it.ex), it: list[i].it, hist: histOf(list[i].it.ex), old: list[i].old })), g === 'Cardio' ? 'std' : modes[g] ?? 'std').forEach((e, k) => { out[ix[k]] = e });
  }
  return out;
}
/** Bir kas bölgesinin modunu antrenman sürerken değiştir */
export function setMode(groups: string[], mode: ModeId) {
  mutActive(a => {
    const { w } = a, on = (e: Entry) => groups.includes(exOf(e.ex).group), l = w.entries.filter(on);
    const n = plan(l.map(e => ({ it: { ...itemOf(w, e), ex: e.ex }, old: e })), Object.fromEntries(groups.map(g => [g, mode])));
    w.entries = w.entries.map(e => (on(e) ? n[l.indexOf(e)] : e));
    if (a.timer?.k === 'set') { const x = nextSet(w); if (x) a.timer = { ...a.timer, eid: x.e.id, sid: x.s.id } }
  });
}
export const groupMode = (w: Workout, g: string): ModeId => w.entries.find(e => exOf(e.ex).group === g)?.mode ?? 'std';
export const makeEntry = (ex: string, w?: Workout) => { const x = exOf(ex); return buildEntry(x, defaultItem(x, settings.value.rest), w ? groupMode(w, x.group) : 'std', histOf(ex)) };

/** Biten antrenmanı kaydet; hiç set yoksa null */
export function finish(): Workout | null {
  const a = active.value; if (!a) return null;
  const w = finalize(a.w);
  if (!setCount(w) && !w.entries.length) return null;
  saveWorkout(w); setActive(null);
  return w;
}

export function saveWorkout(w: Workout) {
  w = clone(w);
  for (const e of w.entries) markPRs(e, exOf(e.ex), histOf(e.ex, w.start).filter(h => h.w.id !== w.id));
  workouts.value = [w, ...workouts.value.filter(x => x.id !== w.id)].sort((a, b) => b.start - a.start);
  save(db.put('workouts', w.id, w));
}
export function deleteWorkout(id: string) {
  const w = workouts.value.find(x => x.id === id); if (!w) return;
  workouts.value = workouts.value.filter(x => x.id !== id);
  save(db.del('workouts', id));
  toast('Workout deleted', () => saveWorkout(w));
}

// —— Şablonlar ——
export function setTemplates(t: Template[]) {
  const gone = templates.value.filter(o => !t.some(n => n.id === o.id));
  templates.value = t;
  t.forEach((x, order) => save(db.put('templates', x.id, { ...x, order })));
  gone.forEach(g => save(db.del('templates', g.id)));
}
export const saveTemplate = (t: Template) =>
  setTemplates(templates.value.some(x => x.id === t.id) ? templates.value.map(x => (x.id === t.id ? t : x)) : [...templates.value, t]);
export function deleteTemplate(id: string) {
  const old = templates.value; setTemplates(old.filter(t => t.id !== id));
  toast('Template deleted', () => setTemplates(old));
}
/** Yapılan antrenmanı şablona çevir */
export const itemsFrom = (w: Workout, base?: Template): TplItem[] => w.entries.map(e => {
  const o = base?.items.find(i => i.ex === e.ex), d = defaultItem(exOf(e.ex), e.rest || settings.value.rest);
  const std = e.mode === 'std'; // özel moddaki set/tekrar plana yazılmaz
  return { id: o?.id ?? uid(), ex: e.ex, sets: Math.max(1, std ? e.sets.filter(s => s.type !== 'w').length : o?.sets ?? (e.base || d.sets)), lo: o?.lo ?? ((std && e.lo) || d.lo), hi: o?.hi ?? ((std && e.hi) || d.hi), rest: o?.rest ?? ((std && e.rest) || d.rest) };
});
export const differs = (w: Workout, t: Template) => {
  const a = itemsFrom(w, t); return a.length !== t.items.length || a.some((x, i) => x.ex !== t.items[i].ex || x.sets !== t.items[i].sets);
};

// —— Hareketler ——
export function saveExercise(e: Exercise) {
  customs.value = [e, ...customs.value.filter(x => x.id !== e.id)]; save(db.put('exercises', e.id, e));
}
export function deleteExercise(id: string) { customs.value = customs.value.filter(x => x.id !== id); save(db.del('exercises', id)) }

// —— Yedek ——
export async function exportData(): Promise<string> {
  const images = Object.fromEntries(await db.entries('images'));
  return JSON.stringify({ app: 'lyeq', v: 1, at: Date.now(), workouts: workouts.value, templates: templates.value, exercises: customs.value, settings: settings.value, images });
}
export async function importData(text: string) {
  let d: any; try { d = JSON.parse(text) } catch { throw new Error('This file couldn’t be read.') }
  if (d?.app !== 'lyeq' || !Array.isArray(d.workouts) || !Array.isArray(d.templates)) throw new Error('This isn’t a Lyeq backup.');
  const okW = (w: any) => w && typeof w.id === 'string' && typeof w.start === 'number' && Array.isArray(w.entries) && w.entries.every((e: any) => e && typeof e.ex === 'string' && Array.isArray(e.sets));
  if (!d.workouts.every(okW)) throw new Error('This backup looks damaged.');
  // Var olanla birleştir: aynı kimlikli kayıt yedektekiyle değişir
  const ids = new Set(d.workouts.map((w: Workout) => w.id));
  const fix = (w: Workout): Workout => ({ ...w, note: w.note ?? '', songs: w.songs ?? [], shots: w.shots ?? [], entries: w.entries.map(e => ({ ...e, mode: e.mode ?? 'std' })) });
  const ws = [...d.workouts.map(fix), ...workouts.value.filter(w => !ids.has(w.id))].sort((a: Workout, b: Workout) => b.start - a.start);
  for (const w of d.workouts) await db.put('workouts', w.id, fix(w));
  for (const e of d.exercises ?? []) await db.put('exercises', e.id, e);
  for (const [k, v] of Object.entries(d.images ?? {})) await db.put('images', k, v);
  batch(() => {
    workouts.value = ws;
    const ce = d.exercises ?? []; customs.value = [...ce, ...customs.value.filter(c => !ce.some((x: Exercise) => x.id === c.id))];
    setTemplates([...d.templates, ...templates.value.filter(t => !d.templates.some((x: Template) => x.id === t.id))]);
  });
  return d.workouts.length as number;
}
export async function wipe() {
  setActive(null);
  await Promise.all((['workouts', 'templates', 'exercises', 'images'] as const).map(db.clear));
  batch(() => { workouts.value = []; customs.value = []; templates.value = [] });
  setTemplates(STARTERS.map(id => clone(GALLERY.find(g => g.id === id)!)));
}
export { FIELDS };
