import { useEffect, useState } from 'preact/hooks';
import { open } from '../../../src/nav';
import { Icon, IconBtn } from '../../../src/ui';
import { addDays, fmtDate, fmtDay, num, weekStart } from '../../../src/util';
import { amount, kcal, keyOf, MEALS, timeOf, total } from '../logic';
import { byDay, day, foodOf, imageOf, prevDay, repeat, setSettings, settings } from '../store';
import type { Entry, Meal } from '../types';
import { openAdd } from './add';
import { openGoal } from './goal';
import { editEntry } from './portion';
import { SettingsView } from './settings';

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Gün numarasının çevresinde, hedefe göre dolan halka */
const Ring = ({ p }: { p: number }) => { const c = 2 * Math.PI * 17.6; return <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="17.6" class="ring0" />{p > 0 && <circle cx="19" cy="19" r="17.6" class="ring1" stroke-dasharray={`${Math.min(1, p) * c} ${c}`} transform="rotate(-90 19 19)" />}</svg> };

export function Today() {
  const now = Date.now(), today = keyOf(now), d = day.value, t = timeOf(d), g = settings.value.goal, list = byDay.value.get(d) ?? [], sum = total(list);
  const w0 = weekStart(t), days = Array.from({ length: 7 }, (_, i) => keyOf(addDays(w0, i) + 432e5));
  const eaten = Math.round(sum[0]), left = g ? g[0] - eaten : 0, isToday = d === today;
  return (
    <div class="scroll tabview">
      <header class="big-head"><h1>{cap(fmtDay(t))}<small>{fmtDate(t)}{!isToday && <button type="button" class="tolink" onClick={() => { day.value = today }}>Back to today</button>}</small></h1><IconBtn n="tune" label="Settings" onClick={() => open('page', () => <SettingsView />)} /></header>
      <ol class="week fweek" aria-label="Week">{days.map((k, i) => { const e = byDay.value.get(k), s = e ? total(e)[0] : 0, late = k > today; return <li key={k} class={`${k === d ? 'sel' : ''} ${k === today ? 'now' : ''}`}><button type="button" disabled={late} aria-pressed={k === d} aria-label={`${fmtDate(timeOf(k))}, ${e ? `${num(Math.round(s))} kcal` : 'nothing logged'}`} onClick={() => { day.value = k }}><span>{'MTWTFSS'[i]}</span><b>{!late && <Ring p={e ? (g ? s / g[0] : 1) : 0} />}{Number(k.slice(8))}</b></button></li> })}</ol>
      {isIOS && !standalone() && window.top === window && !settings.value.hideInstall && <div class="install"><p><b>Add it to your Home Screen first</b>In Safari, <Icon n="share" s={18} /> Share › Add to Home Screen. What you log is kept in the Home Screen app, so start from there.</p><IconBtn n="x" label="Close" onClick={() => setSettings({ hideInstall: true })} /></div>}
      <section class="sum" key={d}>
        {g ? <><small>{left >= 0 ? (isToday ? 'Left today' : 'Left that day') : 'Over your goal'}</small><p><b>{num(Math.abs(left))}</b> kcal</p><i class="fbar"><u style={{ transform: `scaleX(${Math.min(1, eaten / g[0])})` }} /></i><em>{num(eaten)} of {num(g[0])} eaten</em>
          <dl>{['Protein', 'Carbs', 'Fat'].map((n, i) => <div key={n}><dt>{n}</dt><dd><b>{Math.round(sum[i + 1])}</b> / {g[i + 1]} g</dd><i class="fbar"><u style={{ transform: `scaleX(${Math.min(1, sum[i + 1] / (g[i + 1] || 1))})` }} /></i></div>)}</dl></>
          : <div class="nogoal"><span><small>Eaten {isToday ? 'today' : 'that day'}</small><p><b>{num(eaten)}</b> kcal</p></span><button type="button" class="btn" onClick={openGoal}>Set a goal</button></div>}
      </section>
      {MEALS.map((n, m) => <MealBox key={`${d}${m}`} n={n} m={m as Meal} l={list.filter(e => e.m === m)} />)}
    </div>
  );
}
function MealBox({ n, m, l }: { n: string; m: Meal; l: Entry[] }) {
  const d = day.value, y = prevDay(d), prev = l.length ? 0 : (byDay.value.get(y) ?? []).filter(e => e.m === m).length;
  return (
    <section class="meal">
      <header><h3>{n}</h3>{l.length > 0 ? <span>{num(Math.round(total(l)[0]))} kcal</span> : prev > 0 && <button type="button" class="same" onClick={() => repeat(y, d, m)}>Same as {d === keyOf(Date.now()) ? 'yesterday' : 'the day before'}</button>}<IconBtn n="plus" label={`Add to ${n}`} onClick={() => openAdd(m)} /></header>
      {l.length > 0 && <ul class="foods">{l.map(e => <li key={e.id}><button type="button" class="frow" onClick={() => editEntry(e)}>{e.ph && <Pic id={e.ph} />}<span><b>{e.n}</b>{!e.x && <small>{amount(e.g, foodOf(e.f))}</small>}</span><em>{num(kcal(e))}</em></button></li>)}</ul>}
    </section>
  );
}
function Pic({ id }: { id: string }) {
  const [u, set] = useState<string>();
  useEffect(() => { let on = true; imageOf(id).then(x => on && set(x)); return () => { on = false } }, [id]);
  return <i class="pic" style={u ? { backgroundImage: `url(${u})` } : undefined} />;
}
