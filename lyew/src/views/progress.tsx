import { useState } from 'preact/hooks';
import { Bars, Line } from '../../../src/charts';
import { tab } from '../../../src/nav';
import { IconBtn, menu } from '../../../src/ui';
import { addDays, fmtDate, fmtMonth, fmtShort, num } from '../../../src/util';
import { keyOf, timeOf, total } from '../logic';
import { askNumber } from '../pad';
import { byDay, day, removeWeight, saveWeight, settings, weights } from '../store';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const go = (k: string) => { day.value = k; tab.value = 'home' };
export function Progress() {
  const now = Date.now(), today = keyOf(now), g = settings.value.goal, N = 14, [sel, setSel] = useState(N - 1);
  const days = Array.from({ length: N }, (_, i) => keyOf(addDays(now, i - N + 1))), sums = days.map(k => { const l = byDay.value.get(k); return l ? total(l) : null });
  // Bugün daha bitmedi: ortalama önceki 7 günden, yalnızca kayıt olan günlerle
  const full = sums.slice(N - 8, N - 1).filter(s => s !== null), avg = full.length ? [0, 1, 2, 3].map(i => full.reduce((a, s) => a + s[i], 0) / full.length) : null;
  const name = (i: number) => (i === N - 1 ? 'Today' : i === N - 2 ? 'Yesterday' : fmtDate(timeOf(days[i]))), s = sums[sel];
  const ws = weights.value, weigh = (d = today, v = ws.at(-1)?.kg ?? null) => askNumber('Weight', 'kg', v, n => saveWeight(d, n), { sub: d === today ? undefined : fmtDate(timeOf(d)), min: 30, max: 300, dec: true });
  return (
    <div class="scroll tabview">
      <header class="big-head"><h1>Progress</h1></header>
      <Calendar today={today} />
      <section class="block"><h3>Last 14 days</h3>
        <p class="figure"><b>{num(Math.round(s?.[0] ?? 0))}</b><span>kcal, {name(sel)[0].toLowerCase() + name(sel).slice(1)}</span></p>
        <Bars data={days.map((k, i) => ({ x: fmtShort(timeOf(k)), v: sums[i]?.[0] ?? 0 }))} sel={sel} onSel={setSel} label={i => `${name(i)}: ${num(Math.round(sums[i]?.[0] ?? 0))} kcal`} line={g?.[0]} />
        {g && <p class="hint tiny">The line is your goal, {num(g[0])} kcal.</p>}
      </section>
      {avg && <section class="block"><h3>Daily average, last 7 days</h3>
        <ul class="hbars avg">{['Calories', 'Protein', 'Carbs', 'Fat'].map((n, i) => { const u = i ? ' g' : ''; return <li key={n}><span>{n}</span><i><u style={{ width: `${Math.min(100, avg[i] / (g?.[i] || Math.max(avg[i], 1)) * 100)}%` }} /></i><b>{num(Math.round(avg[i]))}{g ? <small> / {num(g[i])}{u}</small> : u}</b></li> })}</ul>
        {full.length < 7 && <p class="hint tiny">From {full.length} logged {full.length === 1 ? 'day' : 'days'}, not counting today.</p>}</section>}
      <section class="block"><div class="h3row"><h3>Weight</h3><button type="button" class="link" onClick={() => weigh()}>Add</button></div>
        {ws.length > 1 ? <Line data={ws.slice(-60).map(w => ({ t: timeOf(w.d), v: w.kg }))} fmt={n => `${num(n)} kg`} date={fmtShort} /> : ws.length === 0 ? <p class="hint">Weigh yourself in the morning, once or twice a week.</p> : null}
        <ul class="wrows">{[...ws].reverse().slice(0, 4).map(w => <li key={w.d}><button type="button" onClick={() => menu(`${num(w.kg)} kg`, [{ label: 'Change', run: () => weigh(w.d, w.kg) }, { label: 'Delete', danger: true, run: () => removeWeight(w.d) }], fmtDate(timeOf(w.d)))}><span>{fmtDate(timeOf(w.d))}</span><b>{num(w.kg)} kg</b></button></li>)}</ul>
      </section>
    </div>
  );
}
function Calendar({ today }: { today: string }) {
  const n = new Date(), [off, setOff] = useState(0), d = new Date(n.getFullYear(), n.getMonth() + off, 1, 12), pad = (d.getDay() + 6) % 7, len = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const ks = Array.from({ length: len }, (_, i) => keyOf(new Date(d.getFullYear(), d.getMonth(), i + 1, 12).getTime())), c = ks.filter(k => byDay.value.has(k)).length;
  return (
    <section class="cal">
      <div class="h3row"><h3>{cap(fmtMonth(d.getTime()))}<small>{c ? `${c} ${c === 1 ? 'day' : 'days'} logged` : 'nothing logged'}</small></h3><span><IconBtn n="back" label="Previous month" onClick={() => setOff(off - 1)} /><IconBtn n="right" label="Next month" cls={off >= 0 ? 'off' : ''} onClick={() => off < 0 && setOff(off + 1)} /></span></div>
      <div class="grid" aria-hidden="true">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i} class="dow">{x}</span>)}</div>
      <div class="grid" key={off}>{Array.from({ length: pad }, (_, i) => <span key={`p${i}`} />)}{ks.map((k, i) => (k > today ? <span key={k} class="muted">{i + 1}</span> : <button type="button" key={k} class={byDay.value.has(k) ? 'did' : k === today ? 'today' : ''} aria-label={`${fmtDate(timeOf(k))}${byDay.value.has(k) ? ', logged' : ''}`} onClick={() => go(k)}>{i + 1}</button>))}</div>
    </section>
  );
}
