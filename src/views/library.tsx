import { useMemo, useRef, useState } from 'preact/hooks';
import { Line } from '../charts';
import { MuscleMap } from '../body';
import { EQUIPS, GROUPS, loadOf, modeName } from '../data';
import { score, scoreName, scoreText, setText, work } from '../logic';
import { back, close, layers, open, openWorkout, toast } from '../nav';
import { active, deleteExercise, exOf, histOf, history, library, makeEntry, mutActive, saveExercise } from '../store';
import type { Exercise, Kind } from '../types';
import { Motion, Thumb } from '../media';
import { Empty, Icon, IconBtn, menu, ask, Page, Seg, Sheet } from '../ui';
import { ago, fmtShort, fmtDate, fold, num, shrink, uid } from '../util';
import { openDetail } from './detail';

const hay = new WeakMap<Exercise, string>();
const text = (e: Exercise) => { let h = hay.get(e); if (!h) hay.set(e, h = fold(`${e.name} ${e.alias} ${e.group} ${e.equip}`)); return h };

function useFilter() {
  const [q, setQ] = useState(''), [g, setG] = useState<string>('');
  const list = useMemo(() => {
    const ws = fold(q).split(/\s+/).filter(Boolean);
    return library.value.filter(e => (!g || e.group === g) && ws.every(w => text(e).includes(w)));
  }, [q, g, library.value]);
  return { q, setQ, g, setG, list };
}
const Filters = ({ f }: { f: ReturnType<typeof useFilter> }) => {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div class="filters">
      <label class="search"><Icon n="search" s={20} /><input type="search" placeholder="Search exercises" aria-label="Search exercises" value={f.q} enterKeyHint="search" autocomplete="off" autocorrect="off" spellcheck={false} onInput={e => f.setQ(e.currentTarget.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />{f.q && <button type="button" aria-label="Clear" onClick={() => f.setQ('')}><Icon n="x" s={18} /></button>}</label>
      <div class="groups" ref={row}>{['', ...GROUPS].map(g => <button type="button" key={g} aria-pressed={f.g === g} onClick={e => { f.setG(g); (e.currentTarget as HTMLElement).scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) }}>{g || 'All'}</button>)}</div>
    </div>
  );
};
const Row = ({ e, onClick, right, on }: { e: Exercise; onClick: (ev: MouseEvent) => void; right?: any; on?: boolean }) => {
  const h = histOf(e.id)[0];
  return <li class={on ? 'on' : ''}><button type="button" class="exrow" onClick={onClick}><Thumb ex={e} size={60} /><span><b>{e.name}</b><small>{e.group}{e.equip && ` · ${e.equip}`}{h && ` · ${ago(h.w.start)}`}</small></span></button>{right}</li>;
};

export function Library() {
  const f = useFilter();
  const grouped = !f.q && !f.g;
  return (
    <div class="scroll tabview">
      <header class="big-head"><h1>Exercises</h1><IconBtn n="plus" label="Add your own exercise" onClick={() => editExercise()} /></header>
      <Filters f={f} />
      {grouped ? ['', ...GROUPS].map(g => { const l = f.list.filter(e => (g ? !e.custom && e.group === g : e.custom)); return l.length ? <section key={g} class="lgroup"><h3>{g || 'Yours'}</h3><ul class="exlist">{l.map(e => <Row key={e.id} e={e} onClick={ev => openExercise(e.id, ev)} />)}</ul></section> : null })
        : <ul class="exlist">{f.list.map(e => <Row key={e.id} e={e} onClick={ev => openExercise(e.id, ev)} />)}</ul>}
      {!f.list.length && <Empty title="Not found" text="If it’s not in the list, you can add it yourself."><button type="button" class="btn" onClick={() => editExercise({ name: f.q, group: f.g || undefined })}>Add exercise</button></Empty>}
    </div>
  );
}

export function openPicker(o: { title: string; single?: boolean; onPick: (ids: string[]) => void }) {
  const id = open('tall', () => <Picker {...o} close={() => close(id)} />);
}
function Picker({ title, single, onPick, close }: { title: string; single?: boolean; onPick: (ids: string[]) => void; close: () => void }) {
  const f = useFilter(), [sel, setSel] = useState<string[]>([]);
  const recent = useMemo(() => [...history.value.entries()].sort((a, b) => b[1][0].w.start - a[1][0].w.start).slice(0, 8).map(x => exOf(x[0])).filter(e => e.group), []);
  const tap = (e: Exercise) => { if (single) { close(); onPick([e.id]) } else setSel(s => (s.includes(e.id) ? s.filter(x => x !== e.id) : [...s, e.id])) };
  const R = (e: Exercise, k = '') => { const i = sel.indexOf(e.id); return <Row key={k + e.id} e={e} on={i >= 0} onClick={() => tap(e)} right={<button type="button" class="info" aria-label={`${e.name} details`} onClick={() => openExercise(e.id)}>{i >= 0 ? <b>{i + 1}</b> : <Icon n="right" s={18} />}</button>} /> };
  return (
    <Sheet title={<span class="row-head">{title}<IconBtn n="plus" label="Add your own exercise" onClick={() => editExercise({ name: f.q, group: f.g || undefined }, e => (single ? (close(), onPick([e.id])) : setSel(s => [...s, e.id])))} /></span>}
      foot={!single && <button type="button" class="btn wide" disabled={!sel.length} onClick={() => { close(); onPick(sel) }}>{sel.length ? `Add ${sel.length} ${sel.length === 1 ? 'exercise' : 'exercises'}` : 'Pick exercises'}</button>}>
      <Filters f={f} />
      {!f.q && !f.g && recent.length > 0 && <section class="lgroup"><h3>Recent</h3><ul class="exlist">{recent.map(e => R(e, 'r'))}</ul></section>}
      {!f.q && !f.g && recent.length > 0 && <h3 class="lh">All</h3>}
      <ul class="exlist">{f.list.map(e => R(e))}</ul>
      {!f.list.length && <Empty title="Not found" text="Tap the plus at the top right to add it yourself." />}
    </Sheet>
  );
}

export const openExercise = (id: string, ev?: MouseEvent) => {
  const th = (ev?.currentTarget as HTMLElement | undefined)?.querySelector('.th')?.getBoundingClientRect();
  open('page', () => <ExerciseView id={id} from={th} />);
};
function ExerciseView({ id, from }: { id: string; from?: DOMRect }) {
  const ex = exOf(id), hist = histOf(id), hero = useRef<HTMLDivElement>(null), did = useRef(false);
  if (!did.current) { did.current = true; if (from && !matchMedia('(prefers-reduced-motion: reduce)').matches) queueMicrotask(() => requestAnimationFrame(() => {
    const el = hero.current, page = el?.closest('.page') as HTMLElement | null; if (!el || !page) return;
    page.classList.add('morph'); const r = el.getBoundingClientRect(), s = Math.max(from.width / r.width, from.height / r.height);
    const ix = Math.max(0, (r.width - from.width / s) / 2), iy = Math.max(0, (r.height - from.height / s) / 2);
    el.animate([{ transform: `translate(${from.left - r.left - ix * s}px, ${from.top - r.top - iy * s}px) scale(${s})`, clipPath: `inset(${iy}px ${ix}px round ${10 / s}px)` }, { transform: 'none', clipPath: 'inset(0px 0px round 0px)' }], { duration: 420, easing: 'cubic-bezier(.2,.85,.25,1)' });
  })) }
  const pts = [...hist].reverse().map(h => ({ t: h.w.start, v: score(ex, h.e) })).filter(p => p.v > 0);
  const best = pts.length ? pts.reduce((a, b) => (b.v > a.v ? b : a)) : null;
  const heavy = hist.flatMap(h => work(h.e)).reduce((m, s) => Math.max(m, s.w ?? 0), 0);
  const more = () => menu(ex.name, [
    { label: 'Edit', run: () => editExercise(ex) },
    { label: 'Delete exercise', danger: true, run: () => ask('Delete this exercise?', 'Your past sets stay, only its name disappears.', 'Delete', () => { back(); deleteExercise(id) }) },
  ]);
  const inW = active.value?.w.entries.some(e => e.ex === id), top = layers.value.some(l => l.kind === 'tall');
  return (
    <Page bare right={ex.custom && <IconBtn n="dots" label="Options" onClick={more} />}
      foot={active.value && !inW && !top ? <button type="button" class="btn wide" onClick={() => { mutActive(a => { a.w.entries.push(makeEntry(id, a.w)) }); back(); openWorkout(); toast(`${ex.name} added`) }}>Add to workout</button> : undefined}>
      <div class="hero" ref={hero}><Motion ex={ex} /></div>
      <div class="exbody">
        <h1>{ex.name}</h1>
        <p class="muted">{ex.group}{ex.sec.length ? `, ${ex.sec.join(', ')}` : ''}{ex.equip && ` · ${ex.equip}`}</p>
        {best && <dl class="stats"><div><dt>{ex.kind === 'w' ? 'Best 1RM' : 'Best'}</dt><dd>{scoreText(ex.kind, best.v)}</dd></div>{heavy > 0 && <div><dt>Heaviest</dt><dd>{num(heavy)} kg</dd></div>}<div><dt>Sessions</dt><dd>{hist.length}</dd></div></dl>}
        <section class="block"><h3>Muscles worked</h3><MuscleMap load={loadOf(ex)} /></section>
        {pts.length > 1 && <section class="block"><h3>{scoreName(ex.kind)}</h3><Line data={pts} fmt={v => scoreText(ex.kind, v)} date={fmtShort} /></section>}
        {ex.steps.length > 0 && <section class="block"><h3>How to do it</h3><ol class="steps">{ex.steps.map(s => <li key={s}>{s}</li>)}</ol>{ex.warn && <p class="warn"><b>Watch out</b> {ex.warn}</p>}</section>}
        {hist.length > 0 && <section class="block"><h3>Recent workouts</h3><ul class="hist">{hist.slice(0, 12).map(h => <li key={h.w.id}><button type="button" onClick={() => openDetail(h.w.id)}><b>{fmtDate(h.w.start)}{h.e.mode !== 'std' && <em>{modeName(h.e.mode)}</em>}</b><span>{h.e.sets.filter(s => s.done && s.type !== 'w').map(s => setText(s, ex.kind)).join('   ')}</span>{h.e.note && <small>{h.e.note}</small>}</button></li>)}</ul></section>}
      </div>
    </Page>
  );
}

export function editExercise(init: Partial<Exercise> = {}, done?: (e: Exercise) => void) {
  const id = open('tall', () => <ExerciseForm init={init} done={done} close={() => close(id)} />);
}
function ExerciseForm({ init, done, close }: { init: Partial<Exercise>; done?: (e: Exercise) => void; close: () => void }) {
  const [name, setName] = useState(init.name ?? ''), [group, setG] = useState(init.group ?? 'Chest'), [equip, setE] = useState(init.equip ?? 'Machine'), [kind, setK] = useState<Kind>(init.kind ?? 'w'), [photo, setP] = useState(init.photo), [tips, setT] = useState((init.steps ?? []).join('\n'));
  const ok = name.trim().length > 1;
  const save = () => { const e: Exercise = { id: init.id ?? `x-${uid()}`, name: name.trim(), alias: '', group, sec: [], equip, kind, steps: tips.split('\n').map(s => s.trim()).filter(Boolean), warn: '', custom: true, photo }; saveExercise(e); close(); done?.(e); if (!done) toast(init.id ? 'Exercise updated' : 'Exercise added') };
  const Pick = ({ v, set, l }: { v: string; set: (s: string) => void; l: string[] }) => <div class="chips">{l.map(x => <button type="button" key={x} aria-pressed={x === v} onClick={() => set(x)}>{x}</button>)}</div>;
  return (
    <Sheet title={<span class="row-head">{init.id ? 'Edit exercise' : 'New exercise'}<button type="button" class="btn sm" disabled={!ok} onClick={save}>Save</button></span>}>
      <div class="form">
        <label>Name<input class="field" value={name} maxLength={50} placeholder="E.g. Landmine Press" onInput={e => setName(e.currentTarget.value)} /></label>
        <div><h4>Muscle group</h4><Pick v={group} set={setG} l={GROUPS} /></div>
        <div><h4>Equipment</h4><Pick v={equip} set={setE} l={EQUIPS} /></div>
        <div><h4>How to log it</h4><Seg label="Log type" value={kind} set={setK} items={[['w', 'Weight'], ['b', 'Reps'], ['t', 'Time'], ['c', 'Cardio']]} /></div>
        <div><h4>Photo</h4><div class="photo-in">{photo && <img src={photo} alt="" />}<label class="btn line">{photo ? 'Change' : 'Choose photo'}<input type="file" accept="image/*" hidden onChange={async e => { const f = e.currentTarget.files?.[0]; if (f) try { setP(await shrink(f, 720, true)) } catch { toast('Couldn’t open this image') } }} /></label>{photo && <button type="button" class="link" onClick={() => setP(undefined)}>Remove</button>}</div></div>
        <label>Tips for yourself<textarea class="field" rows={4} value={tips} placeholder="One tip per line" onInput={e => setT(e.currentTarget.value)} /></label>
      </div>
    </Sheet>
  );
}
