/** Küçük IndexedDB sarmalayıcı. Erişim yoksa bellekte çalışır. */
export type StoreName = string;
let NAME = 'lyeq', STORES: StoreName[] = ['workouts', 'templates', 'exercises', 'images', 'kv'];
/** Kardeş uygulama kendi veritabanını seçer; ilk okumadan önce çağrılmalı */
export const useDb = (name: string, stores: StoreName[]) => { NAME = name; STORES = stores };
let dbp: Promise<IDBDatabase | null> | null = null;
export let persistent = true;

function open() {
  return dbp ??= new Promise(res => {
    try {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => STORES.forEach(s => r.result.objectStoreNames.contains(s) || r.result.createObjectStore(s));
      r.onsuccess = () => { r.result.onclose = () => { dbp = null }; res(r.result) };
      r.onerror = () => { persistent = false; res(null) };
    } catch { persistent = false; res(null) }
  });
}
async function run<T>(s: StoreName, mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T> | void, retry = true): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction(s, mode); const r = f(tx.objectStore(s));
      tx.oncomplete = () => ok(r ? r.result : undefined);
      tx.onerror = tx.onabort = () => no(tx.error ?? new Error('Save failed'));
    });
  } catch (e) { // iOS arka plandan dönünce bağlantı kopabiliyor: bir kez yeniden aç
    if (!retry) throw e;
    dbp = null; return run(s, mode, f, false);
  }
}
export const all = async <T,>(s: StoreName) => (await run<T[]>(s, 'readonly', o => o.getAll() as IDBRequest<T[]>)) ?? [];
export const get = <T,>(s: StoreName, k: string) => run<T>(s, 'readonly', o => o.get(k) as IDBRequest<T>);
export const put = (s: StoreName, k: string, v: unknown) => run(s, 'readwrite', o => { o.put(v, k) });
export const del = (s: StoreName, k: string) => run(s, 'readwrite', o => { o.delete(k) });
export const clear = (s: StoreName) => run(s, 'readwrite', o => { o.clear() });
export async function entries(s: StoreName): Promise<[string, any][]> {
  const [k, v] = await Promise.all([run<IDBValidKey[]>(s, 'readonly', o => o.getAllKeys()), run<any[]>(s, 'readonly', o => o.getAll())]);
  return (k ?? []).map((x, i) => [String(x), v![i]]);
}
