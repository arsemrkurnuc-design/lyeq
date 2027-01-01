import { weekKey } from './logic';

/**
 * Arkadaşlar: Firebase'in REST kapısı, ek kütüphane yok. Sunucuya yalnızca ad, haftalık puan, seri ve gün gider.
 * Kurallar: ../firestore.rules. fire.json boşsa bütün özellik gizli kalır.
 */
declare const __FIRE__: { apiKey: string; projectId: string; auth?: string; store?: string };
const F = __FIRE__, AUTH = F.auth ?? 'https://identitytoolkit.googleapis.com', TOKEN = F.auth ? F.auth.replace('identitytoolkit', 'securetoken') : 'https://securetoken.googleapis.com', ROOT = `${F.store ?? 'https://firestore.googleapis.com'}/v1/projects/${F.projectId}/databases/(default)/documents`;
export const enabled = !!(F.apiKey && F.projectId);

export interface Id { uid: string; rt: string; code: string; name: string }
export interface Person { uid: string; name: string; code: string; week: string; pts: number; prev: number; streak: number; day: number; t: number }
export class NetError extends Error { constructor(public kind: 'offline' | 'auth' | 'missing' | 'denied' | 'busy' | 'other') { super(kind) } }

async function call(url: string, o: RequestInit = {}) {
  let r: Response; const c = new AbortController(), t = setTimeout(() => c.abort(), 12e3);
  try { r = await fetch(url, { ...o, signal: c.signal }) } catch { throw new NetError('offline') } finally { clearTimeout(t) }
  if (r.ok) return r.json(); throw new NetError(r.status === 404 ? 'missing' : r.status === 403 ? 'denied' : r.status === 400 || r.status === 401 ? 'auth' : r.status === 429 || r.status >= 500 ? 'busy' : r.status === 409 ? 'denied' : 'other');
}
const json = (b: unknown) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
let tok = { uid: '', id: '', end: 0 };
export async function signUp(): Promise<{ uid: string; rt: string }> { const d = await call(`${AUTH}/v1/accounts:signUp?key=${F.apiKey}`, json({ returnSecureToken: true })); tok = { uid: d.localId, id: d.idToken, end: Date.now() + (+d.expiresIn - 120) * 1e3 }; return { uid: d.localId, rt: d.refreshToken } }
async function token(me: { uid: string; rt: string }) {
  if (tok.uid === me.uid && tok.end > Date.now()) return tok.id;
  const d = await call(`${TOKEN}/v1/token?key=${F.apiKey}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: me.rt }) });
  tok = { uid: me.uid, id: d.id_token, end: Date.now() + (+d.expires_in - 120) * 1e3 }; return tok.id;
}
const enc = (v: any): any => (typeof v === 'number' ? { integerValue: String(Math.round(v)) } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { stringValue: String(v) });
const dec = (v: any): any => ('integerValue' in v ? Number(v.integerValue) : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(dec) : v.stringValue ?? null);
const fields = (o: object) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)])) }), plain = (d: any) => Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, dec(v)])) as any;
type Me = { uid: string; rt: string };
async function api(me: Me, path: string, method = 'GET', body?: unknown) { return call(`${ROOT}${path}`, { method, headers: { authorization: `Bearer ${await token(me)}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }) }
const put = (me: Me, path: string, o: object, q = '') => api(me, `${path}${q}`, 'PATCH', fields(o));

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const fixCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => ABC[x % 32]).join('');
/** Yeni kimlik ve davet kodu */
export async function join(name: string): Promise<Id> {
  const me = await signUp();
  for (let i = 0; ; i++) { const code = newCode(); try { await put(me, `/codes/${code}`, { uid: me.uid, name }, '?currentDocument.exists=false'); return { ...me, code, name } } catch (e) { if (i > 3 || !(e instanceof NetError) || e.kind !== 'denied') throw e } }
}
export const publish = (me: Id, s: Omit<Person, 'uid' | 'name' | 'code' | 't'>) => put(me, `/people/${me.uid}`, { name: me.name, code: me.code, ...s, t: Date.now() });
export const rename = (me: Id, name: string) => put(me, `/codes/${me.code}`, { uid: me.uid, name });
export async function look(me: Id, code: string): Promise<{ uid: string; name: string }> { return plain(await api(me, `/codes/${code}`)) }
const pair = (a: string, b: string) => [a, b].sort((x, y) => (x < y ? -1 : 1));
export const link = (me: Id, uid: string, code: string) => { const m = pair(me.uid, uid); return put(me, `/links/${m.join('_')}`, { m, code }, '?currentDocument.exists=false').catch(e => { if (!(e instanceof NetError) || e.kind !== 'denied') throw e; return api(me, `/links/${m.join('_')}`) /* zaten ekliyse sorun yok */ }) };
export const unlink = (me: Id, uid: string) => api(me, `/links/${pair(me.uid, uid).join('_')}`, 'DELETE');
async function linked(me: Id): Promise<string[]> {
  const r = await api(me, ':runQuery', 'POST', { structuredQuery: { from: [{ collectionId: 'links' }], where: { fieldFilter: { field: { fieldPath: 'm' }, op: 'ARRAY_CONTAINS', value: { stringValue: me.uid } } }, limit: 60 } });
  return (r as any[]).filter(x => x.document).map(x => (plain(x.document).m as string[]).find(u => u !== me.uid)!).filter(Boolean);
}
export async function friends(me: Id): Promise<Person[]> {
  const l = await linked(me), out = await Promise.all(l.map(u => api(me, `/people/${u}`).then(d => ({ uid: u, ...plain(d) }) as Person, e => { if (e instanceof NetError && (e.kind === 'missing' || e.kind === 'denied')) return null; throw e })));
  return out.filter(x => x !== null);
}
/** Sunucudaki her şeyimi sil */
export async function leave(me: Id) { for (const u of await linked(me)) await unlink(me, u); await api(me, `/people/${me.uid}`, 'DELETE'); await api(me, `/codes/${me.code}`, 'DELETE'); await call(`${AUTH}/v1/accounts:delete?key=${F.apiKey}`, json({ idToken: await token(me) })); tok.end = 0 }

/** Haftalık sıralama: bu hafta hiç çalışmayan sıfırdan görünür */
export interface Row extends Person { now: number; before: number; me?: boolean; place: number }
export function table(l: (Person & { me?: boolean })[], today: string): Row[] {
  const w = weekKey(today), d = new Date(w + 'T12:00:00'); d.setDate(d.getDate() - 7); const last = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // Saat farkı: arkadaşın haftası benden önce başlamış olabilir
  const rows = l.map(p => ({ ...p, now: p.week >= w ? p.pts : 0, before: p.week >= w ? p.prev : p.week === last ? p.pts : 0, place: 0 })).sort((a, b) => b.now - a.now || b.streak - a.streak || (a.name < b.name ? -1 : 1));
  rows.forEach((r, i) => { r.place = i && rows[i - 1].now === r.now ? rows[i - 1].place : i + 1 }); return rows;
}
