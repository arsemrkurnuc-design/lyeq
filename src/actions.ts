import { signal } from '@preact/signals';
import { FIELDS, markPRs, near, nextSet, stepOf } from './logic';
import { active, exOf, histOf, mutActive, settings } from './store';
import { primeAudio } from './timer';
import type { Entry, Exercise, Field, SetRow, Workout } from './types';

/** Set tablosunun düzenlediği antrenman: aktif olan ya da geçmişten bir taslak */
export interface Src { get: () => Workout | undefined; mut: (f: (w: Workout) => void) => void; live: boolean }
export const liveSrc: Src = { get: () => active.value?.w, mut: f => mutActive(a => f(a.w)), live: true };

export interface Pad { src: Src; eid: string; sid: string; f: Field; buf: string | null; completing?: boolean }
export const pad = signal<Pad | null>(null);

const find = (w: Workout | undefined, eid: string, sid: string) => {
  const e = w?.entries.find(x => x.id === eid); const s = e?.sets.find(x => x.id === sid);
  return e && s ? { e, s, ex: exOf(e.ex) } : null;
};
export const padTarget = () => { const p = pad.value; return p ? find(p.src.get(), p.eid, p.sid) : null };
export const openPad = (src: Src, eid: string, sid: string, f: Field, completing = false) => { pad.value = { src, eid, sid, f, buf: null, completing } };
export const closePad = () => { pad.value = null };

const reprise = (e: Entry, w: Workout) => markPRs(e, exOf(e.ex), histOf(e.ex, w.start).filter(h => h.w.id !== w.id));
function write(p: Pad, v: number | null) {
  p.src.mut(w => { const t = find(w, p.eid, p.sid); if (!t) return; t.s[p.f] = v; if (t.s.done) reprise(t.e, w) });
}
/** "130" → 1:30 */
const digitsToSec = (b: string) => { const n = b.replace(/\D/g, '').slice(-6); return Number(n.slice(0, -4) || 0) * 3600 + Number(n.slice(-4, -2) || 0) * 60 + Number(n.slice(-2) || 0) };

export function press(k: string) {
  const p = pad.value, t = padTarget(); if (!p || !t) return;
  const cur = t.s[p.f];
  if (k === '+' || k === '-') {
    const step = p.f === 'w' ? stepOf(t.ex, (cur ?? t.s.t.w ?? 0) - (k === '-' ? .01 : 0)) : p.f === 'r' ? 1 : p.f === 'd' ? .1 : t.ex.kind === 'c' ? 60 : 5;
    const from = cur ?? t.s.t[p.f] ?? 0;
    const v = Math.max(0, Math.round((from + (k === '+' ? step : -step)) * 100) / 100);
    pad.value = { ...p, buf: null }; write(p, v); return;
  }
  let b = p.buf ?? '';
  if (k === 'del') {
    if (p.buf == null) b = ''; else b = b.slice(0, -1);
  } else if (k === '.') {
    if (p.f === 'r' || p.f === 's' || b.includes('.')) return;
    b = (b || '0') + '.';
  } else {
    const max = p.f === 'r' ? 3 : p.f === 's' ? 6 : 7;
    if (b.length >= max || /\.\d\d$/.test(b)) return;
    b = b === '0' ? k : b + k;
  }
  pad.value = { ...p, buf: b };
  write(p, b === '' ? null : p.f === 's' ? digitsToSec(b) : Number(b));
}

const missing = (ex: Exercise, s: SetRow): Field | null => {
  // Tükenişe giden sette tekrar önceden bilinemez: her zaman sor
  const has = (f: Field) => s[f] != null || (s.t[f] != null && !(s.type === 'f' && f !== 'w'));
  switch (ex.kind) {
    case 'w': return !has('w') ? 'w' : !has('r') ? 'r' : null;
    case 'b': return has('r') ? null : 'r';
    case 't': case 'wt': return has('s') ? null : 's';
    case 'c': return has('s') || has('d') ? null : 's';
  }
};

export function toggleDone(src: Src, eid: string, sid: string) {
  const t = find(src.get(), eid, sid); if (!t) return;
  if (t.s.done) {
    src.mut(w => { const x = find(w, eid, sid)!; x.s.done = false; x.s.pr = false; delete x.s.at; delete x.s.dur; reprise(x.e, w) });
    if (src.live) mutActive(a => { if (a.timer?.k === 'rest' && a.timer.sid === sid) a.timer = null });
    return;
  }
  complete(src, eid, sid);
}
export function complete(src: Src, eid: string, sid: string) {
  const t = find(src.get(), eid, sid); if (!t || t.s.done) return;
  if (src.live) primeAudio();
  const need = missing(t.ex, t.s);
  if (need) { openPad(src, eid, sid, need, true); return }
  if (pad.value?.sid === sid) closePad();
  const fill = (w: Workout) => {
    const { e, s, ex } = find(w, eid, sid)!;
    for (const f of FIELDS[ex.kind]) if (s[f] == null && s.t[f] != null) s[f] = s.t[f]!;
    s.done = true; s.at = src.live ? Date.now() : s.at ?? w.end;
    // Girilen kilo sonraki boş setlere öneri olsun
    if (s.type !== 'w' && s.w != null) for (const n of e.sets.slice(e.sets.indexOf(s) + 1))
      if (!n.done && n.w == null && n.type !== 'w') n.t.w = n.type === 'd' && s.w ? near(s.w * .8, ex) : s.w;
    reprise(e, w);
  };
  if (!src.live) { src.mut(fill); return }
  mutActive(a => {
    const tm = a.timer;
    if (tm?.k === 'set' && tm.sid === sid) find(a.w, eid, sid)!.s.dur = Math.round((Date.now() - tm.t0) / 1000);
    fill(a.w);
    const { e, s } = find(a.w, eid, sid)!;
    const nx = nextSet(a.w);
    // Isınma sonrası kısa dinlen; drop set önünde dinlenme yok
    const rest = nx?.s.type === 'd' && nx.e.id === e.id ? 0 : s.type === 'w' ? Math.min(60, e.rest) : e.rest;
    if (settings.value.autoRest && nx && rest > 0) a.timer = { k: 'rest', t0: Date.now(), end: Date.now() + rest * 1000, sid };
    else if (tm?.k !== 'set' || tm.sid === sid) a.timer = null;
  });
}

/** Alt çubuk: sıradaki seti başlat */
export function startSet() {
  const n = active.value && nextSet(active.value.w); if (!n) return;
  primeAudio(); closePad();
  mutActive(a => { a.timer = { k: 'set', eid: n.e.id, sid: n.s.id, t0: Date.now() } });
}
export function endSet() {
  const tm = active.value?.timer; if (tm?.k !== 'set') return;
  const t = find(active.value!.w, tm.eid, tm.sid);
  if (!t || t.s.done) { mutActive(a => { a.timer = null }); return }
  const sec = Math.max(1, Math.round((Date.now() - tm.t0) / 1000));
  mutActive(a => {
    const s = find(a.w, tm.eid, tm.sid)!.s; s.dur = sec;
    if (t.ex.kind === 't' || t.ex.kind === 'wt' || t.ex.kind === 'c') s.s = sec;
    if (missing(t.ex, s)) a.timer = null;
  });
  complete(liveSrc, tm.eid, tm.sid);
}
export const cancelTimer = () => mutActive(a => { a.timer = null });
export const addRest = (sec: number) => mutActive(a => {
  if (a.timer?.k !== 'rest') return;
  const left = Math.max(0, a.timer.end - Date.now());
  a.timer.end = Date.now() + Math.max(0, left + sec * 1000);
  if (a.timer.end <= Date.now()) a.timer = null; else a.timer.rung = false;
});

/** Klavyede ileri: sıradaki alan, son alanda seti tamamla */
export function padNext() {
  const p = pad.value, t = padTarget(); if (!p || !t) return closePad();
  const fs = FIELDS[t.ex.kind], i = fs.indexOf(p.f);
  if (p.completing) {
    if (i < fs.length - 1 && t.ex.kind !== 'c') { pad.value = { ...p, f: fs[i + 1], buf: null }; return }
    const m = missing(t.ex, t.s);
    if (m) { if (m !== p.f) pad.value = { ...p, f: m, buf: null }; return }
    closePad(); complete(p.src, p.eid, p.sid); return;
  }
  if (i < fs.length - 1) { pad.value = { ...p, f: fs[i + 1], buf: null }; return }
  closePad();
  if (!t.s.done && !missing(t.ex, t.s)) complete(p.src, p.eid, p.sid);
}
export const padLast = () => { const p = pad.value, t = padTarget(); if (!p || !t) return true; const fs = FIELDS[t.ex.kind]; return fs.indexOf(p.f) === fs.length - 1 };
