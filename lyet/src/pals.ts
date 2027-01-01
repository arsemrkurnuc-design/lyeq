import { signal } from '@preact/signals';
import * as db from '../../src/db';
import { toast } from '../../src/nav';
import { dayOf } from './course';
import { shift, weekKey, weekPts } from './logic';
import { enabled, friends, join, leave, NetError, publish, rename, type Id, type Person } from './net';
import { days, next, points, run, today } from './store';

export const me = signal<Id | null>(null);
export const pals = signal<Person[]>([]);
export const state = signal<'idle' | 'busy' | 'offline' | 'lost'>('idle');
export const invite = signal('');
const keep = (i: Id | null) => { me.value = i; (i ? db.put('kv', 'me', i) : db.del('kv', 'me')).catch(() => {}) };
export async function bootPals() {
  if (!enabled) return; const [i, p] = await Promise.all([db.get<Id>('kv', 'me'), db.get<Person[]>('kv', 'pals')]); if (p) pals.value = p; if (i) { me.value = i; refresh() }
  try { const c = new URLSearchParams(location.search).get('e'); if (c) { invite.value = c; history.replaceState(history.state, '', location.pathname) } } catch { /* önemsiz */ }
}
export const mine = (): Omit<Person, 'uid' | 'name' | 'code' | 't'> => ({ week: weekKey(today.value), pts: Math.min(2e4, points.value), prev: Math.min(2e4, weekPts(days.value, shift(weekKey(today.value), -1))), streak: run.value, day: next.value ? dayOf(next.value) : 360 });
export const words = (e: unknown) => { const k = e instanceof NetError ? e.kind : 'other'; return k === 'offline' ? 'İnternet yok gibi. Sonra tekrar dene.' : k === 'busy' ? 'Sunucu yoğun. Biraz sonra dene.' : k === 'missing' ? 'Bu kodla kimse yok.' : 'Olmadı. Biraz sonra dene.' };
let again = false;
/** Puanımı gönder, arkadaşları getir */
export async function refresh() {
  const i = me.value; if (!i) return; if (state.value === 'busy') { again = true; return } state.value = 'busy';
  try { await publish(i, mine()); const l = await friends(i); if (me.value?.uid === i.uid) { pals.value = l; db.put('kv', 'pals', l).catch(() => {}) } state.value = 'idle' }
  catch (e) { state.value = e instanceof NetError && e.kind === 'auth' ? 'lost' : 'offline' } if (again) { again = false; refresh() }
}
export async function enter(name: string) { const i = await join(name); await publish(i, mine()); keep(i); pals.value = []; state.value = 'idle' }
export async function callMe(name: string) { const i = me.value; if (!i) return; await rename(i, name); keep({ ...i, name }); refresh() }
export async function quit(force = false) { const i = me.value; if (!i) return; if (!force) await leave(i); keep(null); pals.value = []; db.del('kv', 'pals').catch(() => {}); state.value = 'idle'; toast('Çıktın, bilgilerin silindi') }
/** Yedekten gelen kimlik: bu telefonda başka kimlik yoksa */
export const adopt = (i: unknown) => { const x = i as Id; if (enabled && !me.value && x && [x.uid, x.rt, x.code, x.name].every(v => typeof v === 'string' && v)) { keep({ uid: x.uid, rt: x.rt, code: x.code, name: x.name }); refresh() } };
