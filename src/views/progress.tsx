import { useState } from 'preact/hooks';
import { Bars, Spark } from '../charts';
import { GROUPS } from '../data';
import { prCount, score, scoreText, setCount, volume, weeks, work } from '../logic';
import { open } from '../nav';
import { exOf, history, kindOf, workouts } from '../store';
import type { Workout } from '../types';
import { Thumb } from '../media';
import { Empty, IconBtn, Page, Seg } from '../ui';
import { dayKey, fmtDate, fmtMonth, fmtShort, mins, num, plural } from '../util';
import { openDetail } from './detail';
import { openExercise } from './library';

type M = 'v' | 's' | 't';
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function Progress() {
  const ws = workouts.value, [m, setM] = useState<M>('v'), [sel, setSel] = useState(11);
  if (!ws.length) return <div class="scroll tabview"><header class="big-head"><h1>Progress</h1></header><Calendar ws={ws} /><Empty title="Waiting for your first workout" text="Every workout you finish adds up here: calendar, weekly volume, sets per muscle and strength." /></div>;
  const wk = weeks(ws, 12), val = (l: Workout[]) => l.reduce((a, w) => a + (m === 'v' ? volume(w, kindOf) : m === 's' ? setCount(w) : (w.end - w.start) / 6e4), 0);
  const txt = (v: number) => (m === 'v' ? `${num(Math.round(v))} kg` : m === 's' ? `${v} sets` : v ? mins(v * 6e4) : '0 min');
  const data = wk.map(w => ({ x: fmtShort(w.t), v: val(w.ws) })), name = (i: number) => (i === 11 ? 'This week' : i === 10 ? 'Last week' : `Week of ${fmtShort(wk[i].t)}`);
  const mus = new Map<string, number>(); wk[sel].ws.forEach(w => w.entries.forEach(e => { const g = exOf(e.ex).group; if (g && g !== 'Cardio') mus.set(g, (mus.get(g) ?? 0) + work(e).length) }));
  const ml = GROUPS.filter(g => mus.get(g)).sort((a, b) => mus.get(b)! - mus.get(a)!), mx = Math.max(1, ...mus.values());
  const strong = [...history.value.entries()].map(([id, h]) => ({ ex: exOf(id), v: [...h].reverse().map(x => score(exOf(id), x.e)).filter(Boolean) })).filter(x => x.ex.group && x.v.length > 1).sort((a, b) => b.v.length - a.v.length).slice(0, 6);
  return (
    <div class="scroll tabview">
      <header class="big-head"><h1>Progress</h1></header>
      <Calendar ws={ws} />
      <section class="block"><div class="h3row"><h3>History</h3>{ws.length > 3 && <button type="button" class="link" onClick={openHistory}>All ({ws.length})</button>}</div><WList ws={ws.slice(0, 3)} /></section>
      <section class="block"><h3>Last 12 weeks</h3>
        <Seg label="Measure" value={m} set={setM} items={[['v', 'Volume'], ['s', 'Sets'], ['t', 'Time']]} />
        <p class="figure"><b>{txt(data[sel].v)}</b><span>{name(sel)}, {plural(wk[sel].ws.length, 'workout')}</span></p>
        <Bars data={data} sel={sel} onSel={setSel} label={i => `${name(i)}: ${txt(data[i].v)}`} />
      </section>
      <section class="block"><h3>Sets per muscle, {name(sel)[0].toLowerCase() + name(sel).slice(1)}</h3>
        {ml.length ? <ul class="hbars">{ml.map(g => <li key={g}><span>{g}</span><i><u style={{ width: `${mus.get(g)! / mx * 100}%` }} /></i><b>{mus.get(g)}</b></li>)}</ul> : <p class="hint">Nothing logged that week.</p>}
      </section>
      {strong.length > 0 && <section class="block"><h3>Strength</h3><ul class="strong">{strong.map(({ ex, v }) => { const d = v.at(-1)! - v[0], p = Math.round(d / v[0] * 100); return <li key={ex.id}><button type="button" onClick={ev => openExercise(ex.id, ev)}><Thumb ex={ex} size={48} /><span><b>{ex.name}</b><small>{scoreText(ex.kind, v.at(-1)!)}{ex.kind === 'w' ? ' 1RM' : ''}</small></span><Spark v={v.slice(-12)} /><em>{p > 0 ? '+' : p < 0 ? '−' : ''}{Math.abs(p)}%</em></button></li> })}</ul></section>}
    </div>
  );
}

function Calendar({ ws }: { ws: Workout[] }) {
  const n = new Date(), [off, setOff] = useState(0), d = new Date(n.getFullYear(), n.getMonth() + off, 1);
  const pad = (d.getDay() + 6) % 7, len = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const by = new Map<string, Workout[]>(); ws.forEach(w => { const k = dayKey(w.start); by.set(k, [...(by.get(k) ?? []), w]) });
  const inM = ws.filter(w => { const x = new Date(w.start); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear() }).length;
  return (
    <section class="cal">
      <div class="h3row"><h3>{cap(fmtMonth(d.getTime()))}<small>{inM ? plural(inM, 'workout') : 'no workouts'}</small></h3><span><IconBtn n="back" label="Previous month" onClick={() => setOff(off - 1)} /><IconBtn n="right" label="Next month" cls={off >= 0 ? 'off' : ''} onClick={() => off < 0 && setOff(off + 1)} /></span></div>
      <div class="grid" aria-hidden="true">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i} class="dow">{x}</span>)}</div>
      <div class="grid" key={off}>{Array.from({ length: pad }, (_, i) => <span key={`p${i}`} />)}
        {Array.from({ length: len }, (_, i) => { const t = new Date(d.getFullYear(), d.getMonth(), i + 1).getTime(), l = by.get(dayKey(t)); return l ? <button type="button" key={i} class="did" aria-label={`${fmtDate(t)}: ${l.map(w => w.name).join(', ')}`} onClick={() => (l.length > 1 ? open('page', () => <Page title={fmtDate(t)}><WList ws={l} /></Page>) : openDetail(l[0].id))}>{i + 1}</button> : <span key={i} class={dayKey(t) === dayKey(Date.now()) ? 'today' : ''}>{i + 1}</span> })}</div>
    </section>
  );
}
const WList = ({ ws }: { ws: Workout[] }) => (
  <ul class="wlist">{ws.map(w => <li key={w.id}><button type="button" onClick={() => openDetail(w.id)}><time><b>{new Date(w.start).getDate()}</b>{new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(w.start)}</time><span><b>{w.name}</b><small>{[mins(w.end - w.start), plural(setCount(w), 'set'), prCount(w) && plural(prCount(w), 'PR'), w.songs.length && plural(w.songs.length, 'song')].filter(Boolean).join(' · ')}</small></span></button></li>)}</ul>
);
const openHistory = () => open('page', () => {
  const g = new Map<string, Workout[]>(); workouts.value.forEach(w => { const k = cap(fmtMonth(w.start)); g.set(k, [...(g.get(k) ?? []), w]) });
  return <Page title="History">{[...g].map(([k, l]) => <section class="block" key={k}><h3>{k}</h3><WList ws={l} /></section>)}</Page>;
});
