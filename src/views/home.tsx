import { useState } from 'preact/hooks';
import { GALLERY } from '../data';
import { nextTemplate } from '../logic';
import { back, open, openWorkout, toast } from '../nav';
import { active, deleteTemplate, exOf, saveTemplate, setSettings, settings, setTemplates, templates, workouts } from '../store';
import { defaultItem } from '../logic';
import type { Template } from '../types';
import { photoUrl, Thumb } from '../media';
import { Icon, IconBtn, menu, Page, prompt, reorder, Sheet, Stepper } from '../ui';
import { addDays, ago, clock, clone, dayKey, fmtDate, fmtDay, plural, uid, weekStart } from '../util';
import { openExercise, openPicker } from './library';
import { openSettings } from './settings';
import { openDetail } from './detail';
import { startSheet } from './workout';

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const framed = window.top !== window;

export function Home() {
  const ts = templates.value, ws = workouts.value, now = Date.now(), nx = nextTemplate(ts, ws);
  const w0 = weekStart(now), days = Array.from({ length: 7 }, (_, i) => addDays(w0, i));
  const by = new Map(ws.map(w => [dayKey(w.start), w] as const).reverse());
  const last = (t: Template) => { const w = ws.find(x => x.tpl === t.id); return w ? ago(w.start) : 'not done yet' };
  const first = nx?.items[0] && exOf(nx.items[0].ex), url = first ? photoUrl(first) : '';
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  return (
    <div class="scroll tabview">
      <header class="big-head"><h1>{cap(fmtDay(now))}<small>{fmtDate(now)}</small></h1><IconBtn n="tune" label="Settings" onClick={openSettings} /></header>
      <ol class="week" aria-label="This week">{days.map((d, i) => { const w = by.get(dayKey(d)), today = dayKey(d) === dayKey(now); return <li key={d} class={`${w ? 'did' : ''} ${today ? 'today' : ''}`}><button type="button" disabled={!w} aria-label={`${fmtDate(d)}${w ? `, ${w.name}` : ', no workout'}`} onClick={() => w && openDetail(w.id)}><span>{'MTWTFSS'[i]}</span><b>{new Date(d).getDate()}</b></button></li> })}</ol>
      {isIOS && !standalone() && !framed && !settings.value.hideInstall && <div class="install"><p><b>Add it to your Home Screen first</b>In Safari, <Icon n="share" s={18} /> Share › Add to Home Screen. Your workouts are kept in the Home Screen app, so start from there.</p><IconBtn n="x" label="Close" onClick={() => setSettings({ hideInstall: true })} /></div>}
      {active.value ? <button type="button" class="next-card solo" onClick={openWorkout}><span><small>In progress</small><b>{active.value.w.name}</b></span><i class="btn">Continue</i></button>
        : nx && nx.items.length > 0 ? (
          <div class="next-card">
            <button type="button" class={`cover ${first?.photo ? 'one' : ''}`} style={url ? { backgroundImage: `url("${url}")` } : undefined} aria-label={`Open ${nx.name}`} onClick={() => openTemplate(nx.id)} />
            <span><small>Up next</small><b>{nx.name}</b><em>{plural(nx.items.length, 'exercise')}, {plural(nx.items.reduce((a, i) => a + i.sets, 0), 'set')}</em></span>
            <button type="button" class="btn" onClick={() => startSheet(nx)}>Start</button>
          </div>) : null}
      <section class="block"><div class="h3row"><h3>Templates</h3><button type="button" class="link" onClick={newTemplate}>New</button></div>
        <ul class="tpls">{ts.map(t => <li key={t.id}><button type="button" onClick={() => openTemplate(t.id)}><span><b>{t.name}</b><small>{t.items.slice(0, 3).map(i => exOf(i.ex).name).join(', ')}{t.items.length > 3 && '…'}</small></span><em>{last(t)}</em></button></li>)}
          <li><button type="button" onClick={() => startSheet(null)}><span><b>Empty workout</b><small>Add exercises as you go</small></span><Icon n="plus" s={20} /></button></li></ul>
      </section>
    </div>
  );
}

const newTemplate = () => menu('New template', [
  { label: 'Start from scratch', run: () => prompt('Template name', '', v => { const t = { id: uid(), name: v || 'New template', items: [] }; saveTemplate(t); openTemplate(t.id) }, { ph: 'E.g. Chest and triceps', ok: 'Create' }) },
  ...GALLERY.filter(g => !templates.value.some(t => t.id === g.id)).map(g => ({ label: g.name, sub: g.items.map(i => exOf(i.ex).name).join(', '), run: () => { saveTemplate(clone(g)); openTemplate(g.id) } })),
], 'Or take a ready-made one and change it.');

export const openTemplate = (id: string) => open('page', () => <TemplateView id={id} />);
function TemplateView({ id }: { id: string }) {
  const t = templates.value.find(x => x.id === id);
  if (!t) return <Page>{null}</Page>;
  const mut = (f: (x: Template) => void) => { const c = clone(templates.value.find(x => x.id === id)!); f(c); saveTemplate(c) };
  const add = () => openPicker({ title: 'Add exercises', onPick: ids => mut(x => { x.items.push(...ids.map(ex => ({ id: uid(), ex, ...defaultItem(exOf(ex), settings.value.rest) }))) }) });
  const more = () => menu(t.name, [
    { label: 'Rename', run: () => prompt('Template name', t.name, v => v && mut(x => { x.name = v })) },
    ...(t.items.length > 1 ? [{ label: 'Reorder exercises', run: () => reorder(t.items, i => exOf(i.ex).name, l => mut(x => { x.items = l })) }] : []),
    ...(templates.value.length > 1 ? [{ label: 'Reorder templates', sub: 'This order decides what’s up next', run: () => reorder(templates.value, x => x.name, setTemplates) }] : []),
    { label: 'Duplicate', run: () => { saveTemplate({ ...clone(t), id: uid(), name: `${t.name} (copy)` }); toast('Copy created') } },
    { label: 'Delete template', danger: true, run: () => { back(); deleteTemplate(id) } },
  ]);
  return (
    <Page right={<IconBtn n="dots" label="Template options" onClick={more} />} foot={t.items.length ? <button type="button" class="btn wide" onClick={() => startSheet(t)}>Start</button> : undefined}>
      <div class="dhead"><h1>{t.name}</h1><p class="muted">{t.items.length ? `${plural(t.items.length, 'exercise')}, ${plural(t.items.reduce((a, i) => a + i.sets, 0), 'set')}` : 'No exercises yet.'}</p></div>
      <ul class="titems">{t.items.map(i => { const ex = exOf(i.ex); return (
        <li key={i.id}><button type="button" class="thb" aria-label={`${ex.name} details`} onClick={ev => openExercise(i.ex, ev)}><Thumb ex={ex} size={60} /></button>
          <button type="button" class="tx" onClick={() => itemSheet(id, i.id)}><b>{ex.name}</b><small>{itemText(i, ex.kind)}</small></button><Icon n="right" s={18} /></li>) })}</ul>
      <button type="button" class="btn wide line" onClick={add}><Icon n="plus" s={20} />Add exercises</button>
    </Page>
  );
}
const itemText = (i: Template['items'][0], k: string) => (k === 'c' ? 'Time and distance' : `${i.sets} × ${k === 't' || k === 'wt' ? clock(i.lo) : i.lo === i.hi ? i.lo : `${i.lo}–${i.hi}`}${i.rest ? ` · ${clock(i.rest)} rest` : ''}`);

function itemSheet(tid: string, iid: string) {
  open('sheet', () => <ItemView tid={tid} iid={iid} />);
}
function ItemView({ tid, iid }: { tid: string; iid: string }) {
  const [gone, setGone] = useState(false);
  const t = templates.value.find(x => x.id === tid), i = t?.items.find(x => x.id === iid);
  if (!i || gone) return <Sheet title=" " />;
  const ex = exOf(i.ex), up = (p: Partial<typeof i>) => saveTemplate({ ...t!, items: t!.items.map(x => (x.id === iid ? { ...x, ...p } : x)) });
  const reps = ex.kind === 'w' || ex.kind === 'b', time = ex.kind === 't' || ex.kind === 'wt';
  return (
    <Sheet title={ex.name}>
      {ex.kind !== 'c' && <Stepper label="Sets" value={i.sets} min={1} max={12} set={sets => up({ sets })} />}
      {reps && <><Stepper label="Min reps" value={i.lo} min={1} max={50} set={lo => up({ lo, hi: Math.max(lo, i.hi) })} /><Stepper label="Max reps" value={i.hi} min={1} max={50} set={hi => up({ hi, lo: Math.min(hi, i.lo) })} /></>}
      {time && <Stepper label="Time" value={i.lo} text={clock(i.lo)} min={5} max={600} step={5} set={lo => up({ lo, hi: lo })} />}
      {ex.kind !== 'c' && <Stepper label="Rest" value={i.rest} text={i.rest ? clock(i.rest) : 'off'} max={600} step={15} set={rest => up({ rest })} />}
      <ul class="menu">
        <li><button type="button" onClick={() => openPicker({ single: true, title: 'Swap exercise', onPick: ([n]) => up({ ex: n, ...(exOf(n).kind === ex.kind ? {} : defaultItem(exOf(n), settings.value.rest)) }) })}><span>Swap exercise</span></button></li>
        <li><button type="button" class="danger" onClick={() => { const old = t!; setGone(true); back(); saveTemplate({ ...t!, items: t!.items.filter(x => x.id !== iid) }); toast(`${ex.name} removed`, () => saveTemplate(old)) }}><span>Remove from template</span></button></li>
      </ul>
    </Sheet>
  );
}
