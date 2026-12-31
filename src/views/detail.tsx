import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { closePad, pad, type Src } from '../actions';
import { modeName } from '../data';
import { prCount, setCount, setNo, setText, volume } from '../logic';
import { back, open, openWorkout, toast } from '../nav';
import { active, deleteWorkout, differs, exOf, itemsFrom, kindOf, makeEntry, plan, saveTemplate, saveWorkout, setActive, templates, workouts } from '../store';
import type { Workout } from '../types';
import { Thumb } from '../media';
import { ask, IconBtn, menu, Page, prompt, Stepper } from '../ui';
import { clone, fmtFull, fmtTime, mins, num, uid } from '../util';
import { openExercise, openPicker } from './library';
import { Songs } from './songs';
import { EntryBlock, Keypad } from './workout';

export const openDetail = (id: string, fresh = false) => open('page', () => <Detail id={id} fresh={fresh} />, closePad);

function Detail({ id, fresh }: { id: string; fresh: boolean }) {
  const w = workouts.value.find(x => x.id === id), [draft] = useState(() => signal<Workout | null>(null)), [synced, setSynced] = useState(false);
  if (!w) return <Page title="Workout">{null}</Page>;
  const d = draft.value, tpl = templates.value.find(t => t.id === w.tpl);
  const save = (f: (x: Workout) => void) => { const n = clone(workouts.value.find(x => x.id === id)!); f(n); saveWorkout(n) };
  if (d) {
    const src: Src = { get: () => draft.value ?? undefined, mut: f => { const n = clone(draft.value!); f(n); draft.value = n }, live: false };
    const done = () => {
      closePad(); const n = clone(d);
      // Düzenlerken elle girilen set yapılmış sayılır
      n.entries.forEach(e => { e.sets.forEach(s => { if (!s.done && (s.r != null || s.s != null || s.d != null)) { s.done = true; s.at = n.end } }); e.sets = e.sets.filter(s => s.done) });
      n.entries = n.entries.filter(e => e.sets.length);
      if (!n.entries.length) { toast('Keep at least one set'); return }
      saveWorkout(n); draft.value = null; toast('Saved');
    };
    return (
      <Page title="Edit" right={<button type="button" class="btn sm" onClick={done}>Save</button>} foot={pad.value ? <Keypad /> : undefined}>
        <div class="lhead"><button type="button" class="ttl" onClick={() => prompt('Workout name', d.name, v => v && src.mut(x => { x.name = v }))}><h1>{d.name}</h1></button></div>
        <Stepper label="Duration" value={Math.max(1, Math.round((d.end - d.start) / 6e4))} text={mins(d.end - d.start)} min={1} max={600} step={5} set={v => src.mut(x => { x.end = x.start + v * 6e4 })} />
        {d.entries.map(e => <EntryBlock key={e.id} e={e} src={src} w={d} />)}
        <button type="button" class="btn wide line" onClick={() => openPicker({ title: 'Add exercises', onPick: ids => src.mut(x => { x.entries.push(...ids.map(i => makeEntry(i, x))) }) })}>Add exercises</button>
        <button type="button" class="link center" onClick={() => { closePad(); draft.value = null }}>Discard changes</button>
      </Page>
    );
  }
  const again = () => {
    if (active.value) { ask('You have a workout in progress', 'Finish it before starting a new one.', 'Back to workout', openWorkout); return }
    const modes = Object.fromEntries(w.entries.map(e => [exOf(e.ex).group, e.mode]));
    setActive({ w: { id: uid(), name: w.name, tpl: w.tpl, start: Date.now(), end: 0, note: '', songs: [], shots: [], entries: plan(itemsFrom(w).map(it => ({ it })), modes) }, timer: null });
    openWorkout();
  };
  const more = () => menu(w.name, [
    { label: 'Do it again', run: again },
    { label: 'Edit', run: () => { draft.value = clone(w) } },
    { label: 'Save as template', run: () => { saveTemplate({ id: uid(), name: w.name, items: itemsFrom(w).map(i => ({ ...i, id: uid() })) }); toast('Added to templates') } },
    { label: 'Delete workout', danger: true, run: () => { back(); deleteWorkout(id) } },
  ]);
  const v = volume(w, kindOf), pr = prCount(w);
  const styles = [...new Set(w.entries.filter(e => e.mode !== 'std').map(e => `${exOf(e.ex).group}: ${modeName(e.mode)}`))].join(', ');
  const prs = w.entries.filter(e => e.sets.some(s => s.pr));
  return (
    <Page title={fresh ? '' : ''} right={<IconBtn n="dots" label="Options" onClick={more} />} foot={fresh ? <button type="button" class="btn wide" onClick={back}>Done</button> : undefined}>
      <div class={`dhead ${fresh ? 'fresh' : ''}`}>
        <p class="muted">{fmtFull(w.start)}, {fmtTime(w.start)}</p>
        <h1>{w.name}</h1>
        {styles && <p class="muted">{styles}</p>}
        <dl class="stats"><div><dt>Duration</dt><dd>{mins(w.end - w.start)}</dd></div>{v > 0 && <div><dt>Volume</dt><dd>{num(Math.round(v))} kg</dd></div>}<div><dt>Sets</dt><dd>{setCount(w)}</dd></div>{pr > 0 && <div><dt>PRs</dt><dd>{pr}</dd></div>}</dl>
        {fresh && prs.length > 0 && <p class="prline"><b>New PR</b> {prs.map(e => { const s = e.sets.filter(x => x.pr).at(-1)!; return `${exOf(e.ex).name} ${setText(s, kindOf(e.ex))}` }).join(', ')}</p>}
      </div>
      {fresh && tpl && !synced && w.entries.every(e => e.mode === 'std') && differs(w, tpl) && <button type="button" class="offer" onClick={() => { saveTemplate({ ...tpl, items: itemsFrom(w, tpl) }); setSynced(true); toast('Template updated') }}><b>Update “{tpl.name}” template</b><small>You changed exercises or sets today.</small></button>}
      <section class="block"><h3>Notes</h3><button type="button" class={`notebox ${w.note ? '' : 'ghost'}`} onClick={() => prompt('Workout notes', w.note, n => save(x => { x.note = n }), { area: true, ph: 'Sleep, energy, aches, anything worth remembering…' })}>{w.note || 'Add a note'}</button></section>
      <Songs w={w} mut={save} />
      <section class="block"><h3>Exercises</h3>
        {w.entries.map(e => { const ex = exOf(e.ex); return (
          <div class="done-ex" key={e.id}>
            <button type="button" class="who" onClick={() => openExercise(e.ex)}><Thumb ex={ex} size={48} /><span><b>{ex.name}</b>{e.note && <small>{e.note}</small>}</span></button>
            <ul>{e.sets.map((s, i) => <li key={s.id}><i>{s.type === 'w' ? 'W' : s.type === 'f' ? 'F' : s.type === 'd' ? 'D' : setNo(e, i)}</i><b>{setText(s, ex.kind)}</b>{s.pr && <em>PR</em>}{s.dur && ex.kind !== 't' && ex.kind !== 'c' && ex.kind !== 'wt' ? <small>{s.dur} s</small> : null}</li>)}</ul>
          </div>) })}
      </section>
    </Page>
  );
}
