import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { addRest, cancelTimer, closePad, endSet, liveSrc, openPad, pad, padLast, padNext, padTarget, press, startSet, toggleDone, type Src } from '../actions';
import { guide, MODES, modeName, SMALL, SOURCES } from '../data';
import { FIELDS, LABEL, nextSet, newSet, plates, setCount, setNo, setText, near, pickPrev, work, type Item } from '../logic';
import { close, layers, open, openWorkout, toast, workoutOpen } from '../nav';
import { active, exOf, finish, histOf, itemOf, makeEntry, mutActive, plan, setActive, setMode, start, type Modes } from '../store';
import { clangNow, flash, now } from '../timer';
import type { Entry, Field, ModeId, SetRow, SetType, Template, Workout } from '../types';
import { Thumb } from '../media';
import { ask, Icon, IconBtn, menu, Page, prompt, reorder, Sheet, Stepper } from '../ui';
import { clock, clone, num, plural } from '../util';
import { openExercise, openPicker } from './library';
import { Songs } from './songs';
import { openDetail } from './detail';

const TYPES: { id: SetType; mark: string; name: string; text: string }[] = [
  { id: 'n', mark: '', name: 'Normal', text: 'Working set' },
  { id: 'w', mark: 'W', name: 'Warm-up', text: 'Doesn’t count towards volume or PRs' },
  { id: 'f', mark: 'F', name: 'Failure', text: 'Until you can’t do another rep' },
  { id: 'd', mark: 'D', name: 'Drop set', text: 'No rest, keep going with less weight' },
];

const Cell = ({ s, f, src, eid }: { s: SetRow; f: Field; src: Src; eid: string }) => {
  const p = pad.value, on = p?.sid === s.id && p.f === f, v = s[f], t = s.t[f];
  const show = (x: number) => (f === 's' ? clock(x) : num(x));
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (on) { const id = setTimeout(() => ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60); return () => clearTimeout(id) } }, [on]);
  const txt = on && p!.buf != null && f !== 's' ? p!.buf : v != null ? show(v) : '';
  const ghost = f === 'r' && s.type === 'f' ? 'max' : t != null ? show(t) : '–';
  return (
    <button ref={ref} type="button" class={`cell ${on ? 'on' : ''} ${txt ? '' : 'ghost'}`} aria-label={`${LABEL[f]} ${txt || ghost}`} onClick={() => openPad(src, eid, s.id, f)}>
      {txt || ghost}
    </button>
  );
};

const typeMenu = (src: Src, eid: string, s: SetRow, title: string) => {
  const on = (f: (e: Entry) => void) => src.mut(w => { const e = w.entries.find(x => x.id === eid); if (e) f(e) });
  menu(title, [
    ...TYPES.map(t => ({ label: t.name, sub: t.text, on: s.type === t.id, run: () => on(e => { const x = e.sets.find(y => y.id === s.id); if (x) { x.type = t.id; if (t.id === 'w') x.pr = false } }) })),
    { label: 'Delete set', danger: true, run: () => { if (pad.value?.sid === s.id) closePad(); on(e => { e.sets = e.sets.filter(y => y.id !== s.id) }); if (src.live) mutActive(a => { if (a.timer && a.timer.sid === s.id) a.timer = null }) } },
  ]);
};

export function EntryBlock({ e, src, w }: { e: Entry; src: Src; w: Workout }) {
  const ex = exOf(e.ex), fs = FIELDS[ex.kind], hist = histOf(e.ex, w.start), cmp = pickPrev(hist.filter(h => h.w.id !== w.id), e.mode), prev = cmp?.h;
  const vs = !prev || (prev.e.mode === 'std' && e.mode === 'std') ? 'Previous' : `Last ${modeName(prev.e.mode).toLowerCase()}`;
  const pw = prev ? prev.e.sets.filter(s => s.done) : [];
  const prevAt = (i: number) => { const isW = e.sets[i].type === 'w'; const same = pw.filter(s => (s.type === 'w') === isW); return same[e.sets.slice(0, i).filter(s => (s.type === 'w') === isW).length] };
  const mut = (f: (x: Entry) => void) => src.mut(d => { const x = d.entries.find(y => y.id === e.id); if (x) f(x) });
  const add = (type: SetType = 'n') => mut(x => {
    if (type === 'w') { const t = x.sets.find(s => s.type !== 'w'), kg = t?.w ?? t?.t.w; x.sets.splice(x.sets.filter(s => s.type === 'w').length, 0, newSet('w', { w: kg ? near(kg * .5, ex) : null, r: 10 })); return }
    const l = x.sets.at(-1); x.sets.push(newSet('n', l ? { w: l.w ?? l.t.w, r: l.type === 'w' || l.type === 'f' ? x.lo : l.r ?? l.t.r, s: l.s ?? l.t.s, d: l.d ?? l.t.d } : { r: x.lo || null }));
  });
  const options = () => {
    const id = open('sheet', () => {
      const x = src.get()?.entries.find(y => y.id === e.id); if (!x) return null;
      const go = (f: () => void) => () => { close(id); f() };
      return (
        <Sheet title={ex.name}>
          {src.live && <Stepper label="Rest" value={x.rest} text={x.rest ? clock(x.rest) : 'off'} step={15} max={600} set={v => mut(y => { y.rest = v })} />}
          <ul class="menu">
            <li><button type="button" onClick={go(() => editNote())}><span>{x.note ? 'Edit note' : 'Add note'}</span></button></li>
            {ex.kind === 'w' && <li><button type="button" onClick={go(() => add('w'))}><span>Add warm-up set</span></button></li>}
            <li><button type="button" onClick={go(() => openPicker({ single: true, title: 'Swap exercise', onPick: ([n]) => src.mut(d => { const i = d.entries.findIndex(y => y.id === e.id); if (i >= 0) d.entries[i] = { ...makeEntry(n, d), id: e.id } }) }))}><span>Swap exercise</span></button></li>
            {w.entries.length > 1 && <li><button type="button" onClick={go(() => reorder(src.get()!.entries, y => exOf(y.ex).name, l => src.mut(d => { d.entries = l.map(k => d.entries.find(y => y.id === k.id)!).filter(Boolean) })))}><span>Reorder</span></button></li>}
            <li><button type="button" class="danger" onClick={go(() => { const old = clone(src.get()!.entries); closePad(); src.mut(d => { d.entries = d.entries.filter(y => y.id !== e.id) }); if (src.live) mutActive(a => { if (a.timer?.k === 'set' && a.timer.eid === e.id) a.timer = null }); toast(`${ex.name} removed`, () => src.mut(d => { const i = old.findIndex(y => y.id === e.id); if (!d.entries.some(y => y.id === e.id)) d.entries.splice(i, 0, old[i]) })) })}><span>Remove exercise</span></button></li>
          </ul>
        </Sheet>);
    });
  };
  const editNote = () => prompt(ex.name, e.note, v => mut(x => { x.note = v }), { area: true, ph: 'Seat on 4, grip a bit wider…' });
  const lastNote = !e.note && hist.find(h => h.e.note)?.e.note;
  const running = src.live && active.value?.timer?.k === 'set' ? active.value.timer.sid : null;
  return (
    <section class="entry">
      <header>
        <button type="button" class="who" onClick={() => openExercise(e.ex)}><Thumb ex={ex} size={48} /><span><b>{ex.name}</b><small>{ex.kind === 'c' ? ex.group : `${work(e).length}/${e.sets.filter(s => s.type !== 'w').length} sets${ex.kind === 'w' || ex.kind === 'b' ? ` · ${e.lo === e.hi ? e.lo : `${e.lo}–${e.hi}`} reps` : ''}`}</small></span></button>
        <IconBtn n="dots" label={`${ex.name} options`} onClick={options} />
      </header>
      {e.note ? <button type="button" class="enote" onClick={editNote}>{e.note}</button> : lastNote ? <button type="button" class="enote old" onClick={editNote}>Last note: {lastNote}</button> : null}
      {e.tip && !e.sets.some(s => s.done) && <p class="tip">{e.tip}</p>}
      <div class={`sets f${fs.length}`}>
        <div class="set hd"><span>Set</span><span>{vs}</span>{fs.map(f => <span key={f}>{ex.kind === 'b' && f === 'w' ? '+kg' : LABEL[f]}</span>)}<span /></div>
        {e.sets.map((s, i) => {
          const mark = TYPES.find(t => t.id === s.type)!.mark || setNo(e, i), pv = prevAt(i);
          return (
            <div key={s.id} class={`set ${s.done ? 'done' : ''} ${running === s.id ? 'run' : ''}`}>
              <button type="button" class="no" aria-label={`Set ${i + 1} type`} onClick={() => typeMenu(src, e.id, s, `${ex.name}, row ${i + 1}`)}>{mark}</button>
              <span class="pv">{s.pr ? <b class="pr">PR</b> : pv ? setText(pv, ex.kind) : '–'}</span>
              {fs.map(f => <Cell key={f} s={s} f={f} src={src} eid={e.id} />)}
              <button type="button" class="tick" aria-pressed={s.done} aria-label={`${s.done ? 'Undo' : 'Complete'} set ${i + 1}`} onClick={() => toggleDone(src, e.id, s.id)}><Icon n="check" s={20} /></button>
            </div>);
        })}
      </div>
      <button type="button" class="addset" onClick={() => add()}>Add set</button>
    </section>
  );
}

export function Keypad() {
  const p = pad.value, t = padTarget();
  useEffect(() => { if (p && !t) closePad() });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as Element)?.closest?.('input,textarea') || layers.value.some(l => l.kind !== 'page' && !l.closing)) return;
      const m: Record<string, string> = { Backspace: 'del', '.': '.', ',': '.', ArrowUp: '+', ArrowDown: '-', '+': '+', '-': '-' };
      if (/^\d$/.test(e.key)) press(e.key); else if (m[e.key]) press(m[e.key]); else if (e.key === 'Enter') padNext(); else if (e.key === 'Escape') closePad(); else return;
      e.preventDefault();
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  if (!p || !t) return null;
  const kg = t.s.w ?? t.s.t.w;
  const info = p.f === 'w' && t.ex.equip === 'Barbell' && kg ? (plates(kg) ? `Each side ${plates(kg)}` : '') : p.f === 'r' && t.ex.kind !== 'c' ? `${t.s.type === 'f' ? 'Reps you managed' : `Target ${t.e.lo === t.e.hi ? t.e.lo : `${t.e.lo}–${t.e.hi}`}`}` : p.f === 's' ? 'minutes : seconds' : '';
  const K = (k: string, c: any = k, cls = '', l?: string) => <button type="button" key={k} class={cls} aria-label={l} onPointerDown={e => { e.preventDefault(); press(k) }} onClick={e => { if (e.detail === 0) press(k) }}>{c}</button>;
  const last = padLast(), willDo = last && !t.s.done;
  return (
    <div class="pad">
      <div class="pinfo"><b>{t.ex.name}</b><span>{info}</span><IconBtn n="down" label="Close keypad" onClick={closePad} /></div>
      <div class="keys">
        {K('1')}{K('2')}{K('3')}{K('del', <Icon n="del" />, 'fn', 'Delete')}
        {K('4')}{K('5')}{K('6')}{K('-', <Icon n="minus" />, 'fn', 'Decrease')}
        {K('7')}{K('8')}{K('9')}{K('+', <Icon n="plus" />, 'fn', 'Increase')}
        {p.f === 'w' || p.f === 'd' ? K('.') : <span />}{K('0')}<button type="button" class="next" onClick={padNext}>{last ? (willDo ? 'Finish set' : 'Done') : 'Next'}</button>
      </div>
    </div>
  );
}

function Dock() {
  const a = active.value!, tm = a.timer, nx = nextSet(a.w), t = now.value;
  if (tm?.k === 'set') {
    const e = a.w.entries.find(x => x.id === tm.eid);
    return (
      <div class="dock inv"><button type="button" class="big" aria-label="Cancel timer" onClick={() => ask('Stop the timer?', 'The set won’t count as done.', 'Stop', cancelTimer)}><b class="clk">{clock((t - tm.t0) / 1000)}</b><small>{e ? exOf(e.ex).name : ''}</small></button>
        <button type="button" class="btn" onClick={endSet}>Finish set</button></div>);
  }
  if (tm?.k === 'rest') {
    const left = (tm.end - t) / 1000, total = Math.max(1, (tm.end - tm.t0) / 1000), over = left <= 0;
    return (
      <div class={`dock rest ${over ? 'late' : ''} ${flash.value ? 'flash' : ''}`}>
        <i class="fill" style={{ transform: `scaleX(${over ? 0 : Math.min(1, left / total)})` }} />
        <div class="big"><b class="clk">{over ? `+${clock(-left)}` : clock(Math.ceil(left))}</b><small>{over ? 'Rest is over' : 'Rest'}</small></div>
        {!over && <><button type="button" class="adj" aria-label="15 seconds less" onClick={() => addRest(-15)}>−15</button><button type="button" class="adj" aria-label="15 seconds more" onClick={() => addRest(15)}>+15</button></>}
        {nx && over ? <button type="button" class="btn" onClick={startSet}>Start set</button> : <button type="button" class="btn" onClick={cancelTimer}>{over ? 'Done' : 'Skip'}</button>}
      </div>);
  }
  if (!a.w.entries.length) return null;
  if (!nx) return <div class="dock"><div class="big"><b>All sets done</b><small>{plural(setCount(a.w), 'set')}</small></div><button type="button" class="btn" onClick={askFinish}>Finish</button></div>;
  return <div class="dock"><div class="big"><b>{exOf(nx.e.ex).name}</b><small>{nx.s.type === 'w' ? 'Warm-up set' : `Next: set ${nx.n}`}</small></div><button type="button" class="btn" onClick={startSet}><Icon n="play" s={18} />Start set</button></div>;
}

const Elapsed = () => <span class="clk">{clock((now.value - active.value!.w.start) / 1000)}</span>;

function askFinish() {
  const a = active.value; if (!a) return;
  const done = a.w.entries.some(e => e.sets.some(s => s.done)), left = a.w.entries.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
  const discard = () => ask('Delete this workout?', 'Everything in it will be lost.', 'Delete', () => { closePad(); workoutOpen.value = false; setActive(null) });
  if (!done) { discard(); return }
  const go = () => { closePad(); const w = finish(); if (w) { workoutOpen.value = false; openDetail(w.id, true) } };
  menu('Finish workout', [{ label: 'Finish and save', run: go }, { label: 'Delete without saving', danger: true, run: discard }], left ? `${plural(left, 'set')} not ticked. They won’t be saved.` : undefined);
}

export function WorkoutView() {
  const a = active.value, [shown, setShown] = useState(false), ref = useRef<HTMLDivElement>(null);
  const isOpen = workoutOpen.value && !!a;
  useEffect(() => { if (isOpen) setShown(true); else { closePad(); const t = setTimeout(() => setShown(false), 380); return () => clearTimeout(t) } }, [isOpen]);
  // Başlığı aşağı çekerek küçült
  const g = useRef<{ y: number; dy: number } | null>(null);
  const drag = {
    onTouchStart: (e: any) => { if (!e.target.closest('input,.btn')) g.current = { y: e.touches[0].clientY, dy: 0 } },
    onTouchMove: (e: any) => { if (!g.current) return; g.current.dy = Math.max(0, e.touches[0].clientY - g.current.y); if (g.current.dy > 4) { ref.current!.style.transition = 'none'; ref.current!.style.transform = `translateY(${g.current.dy}px)` } },
    onTouchEnd: () => { const d = g.current?.dy ?? 0; g.current = null; if (!ref.current) return; ref.current.style.transition = ''; ref.current.style.transform = ''; if (d > 110) workoutOpen.value = false },
  };
  if (!a || (!shown && !isOpen)) return null;
  const w = a.w;
  const addEx = () => openPicker({ title: 'Add exercises', onPick: ids => mutActive(x => { x.w.entries.push(...ids.map(i => makeEntry(i, x.w))) }) });
  return (
    <div class={`live ${isOpen && shown ? 'in' : ''}`} ref={ref}>
      <header class="lbar" {...drag}><IconBtn n="down" label="Minimize" onClick={() => { workoutOpen.value = false }} /><Elapsed /><button type="button" class="btn sm" onClick={askFinish}>Finish</button></header>
      <div class="scroll">
        <div class="lhead">
          <button type="button" class="ttl" onClick={() => prompt('Workout name', w.name, v => v && mutActive(x => { x.w.name = v }))}><h1>{w.name}</h1></button>
        </div>
        {!w.entries.length && <p class="hint">No exercises yet. Add the first one.</p>}
        {w.entries.map((e, i) => { const g = exOf(e.ex).group, first = g && w.entries.findIndex(x => exOf(x.ex).group === g) === i; return <Fragment key={e.id}>{first && <GroupHead g={g} w={w} />}<EntryBlock e={e} src={liveSrc} w={w} /></Fragment> })}
        <button type="button" class="btn wide line" onClick={addEx}><Icon n="plus" s={20} />Add exercises</button>
        <Songs w={w} mut={liveSrc.mut} />
        <section class="block"><h3>Notes</h3><button type="button" class={`notebox ${w.note ? '' : 'ghost'}`} onClick={() => prompt('Workout notes', w.note, v => mutActive(x => { x.w.note = v }), { area: true, ph: 'Sleep, energy, aches, anything worth remembering…' })}>{w.note || 'How did it go?'}</button></section>
      </div>
      {pad.value ? <Keypad /> : <Dock />}
    </div>
  );
}

export function MiniBar() {
  const a = active.value; if (!a || workoutOpen.value) return null;
  const tm = a.timer, t = now.value, left = tm?.k === 'rest' ? (tm.end - t) / 1000 : 0;
  return (
    <button type="button" class="mini" onClick={openWorkout}>
      <span><b>{a.w.name}</b><small>{tm?.k === 'rest' ? (left > 0 ? 'Rest' : 'Rest is over') : tm?.k === 'set' ? 'Set in progress' : `${plural(setCount(a.w), 'set')} done`}</small></span>
      <b class="clk">{tm?.k === 'rest' ? (left > 0 ? clock(Math.ceil(left)) : `+${clock(-left)}`) : tm?.k === 'set' ? clock((t - tm.t0) / 1000) : clock((t - a.w.start) / 1000)}</b><Icon n="up" />
    </button>
  );
}

/** Bir kas bölgesi için çalışma tarzı seçimi ve kısa rehberi */
export function modeSheet(o: { group: string; all: string[]; cur: ModeId; items: Planned[]; live?: boolean; pick: (g: string[], m: ModeId) => void }) {
  const id = open('tall', () => <ModeView {...o} close={() => close(id)} />);
}
type Planned = { it: Item & { ex: string } };
const tally = (l: Entry[]) => { const w = l.reduce((a, e) => a + e.sets.filter(s => s.type === 'w').length, 0), n = l.reduce((a, e) => a + e.sets.length, 0) - w; return { n, w, text: `${plural(l.length, 'exercise')}, ${plural(n, 'set')}${w ? ` + ${w} warm-up` : ''}` } };
function ModeView({ group, all, cur, items, live, pick, close }: Parameters<typeof modeSheet>[0] & { close: () => void }) {
  const [m, setM] = useState<ModeId>(cur), g = group.toLowerCase(), t = tally(plan(items, { [group]: m })), min = SMALL.has(group) ? 6 : 9;
  const go = (l: string[]) => { close(); pick(l, m) };
  return (
    <Sheet title={`How are you training ${g} today?`} sub={live ? 'Sets you’ve finished stay as they are.' : undefined}
      foot={<>{all.length > 1 && <button type="button" class="btn ghost" onClick={() => go(all)}>Use for all</button>}<button type="button" class="btn" onClick={() => go([group])}>Use for {g}</button></>}>
      <div class="mopts" role="radiogroup" aria-label="Training style">{MODES.map(x => <button type="button" role="radio" key={x.id} aria-checked={m === x.id} onClick={() => setM(x.id)}>{x.name}</button>)}</div>
      <div class="mguide" key={m}>
        <p>{MODES.find(x => x.id === m)!.text}</p>
        <dl>{guide(m, group).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p class="mplan"><b>In this workout</b>{t.text}{m === 'vol' && t.n < min && <small>Add one more {g} exercise to reach {min}.</small>}</p>
      </div>
      <button type="button" class="link" onClick={openSources}>Where these numbers come from</button>
    </Sheet>
  );
}
const openSources = () => open('page', () => (
  <Page title="Sources">
    <p class="hint">General guidance for healthy adults. The app turns it into your sets; the exact cut-offs, like 20% lighter on a light day, are Lyeq’s own choices.</p>
    <ul class="srcs">{SOURCES.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer"><span>{s.what}</span><small>{s.from}</small></a></li>)}</ul>
  </Page>
));

/** Başlamadan önce: her kas bölgesi için tarz */
export function startSheet(tpl: Template | null) {
  if (active.value) { ask('You have a workout in progress', `“${active.value.w.name}” is still open. Finish it before starting a new one.`, 'Back to workout', openWorkout); return }
  if (!tpl) { clangNow(); start(null, {}); openWorkout(); return }
  const id = open('sheet', () => <StartView tpl={tpl} go={m => { close(id); clangNow(); start(tpl, m); openWorkout() }} />);
}
function StartView({ tpl, go }: { tpl: Template; go: (m: Modes) => void }) {
  const [m, setM] = useState<Modes>({}), groups = [...new Set(tpl.items.map(i => exOf(i.ex).group))].filter(Boolean), all = groups.filter(g => g !== 'Cardio');
  return (
    <Sheet title={tpl.name} sub="Tap a muscle to change how you train it." foot={<button type="button" class="btn wide" onClick={() => go(m)}>Start workout</button>}>
      <ul class="gmodes">{groups.map(g => {
        const items = tpl.items.filter(i => exOf(i.ex).group === g).map(it => ({ it })), cur = m[g] ?? 'std', text = tally(plan(items, m)).text;
        return <li key={g}><button type="button" disabled={g === 'Cardio'} onClick={() => modeSheet({ group: g, all, cur, items, pick: (l, x) => setM(o => ({ ...o, ...Object.fromEntries(l.map(k => [k, x])) })) })}><span><b>{g}</b><small>{text}</small></span>{g !== 'Cardio' && <em class={cur === 'std' ? '' : 'on'}>{modeName(cur)}</em>}</button></li>;
      })}</ul>
    </Sheet>
  );
}
/** Antrenmanda bölge başlığı: kaç hareket, kaç set ve o bölgenin tarzı */
function GroupHead({ g, w }: { g: string; w: Workout }) {
  const l = w.entries.filter(e => exOf(e.ex).group === g), cur = l[0].mode, done = l.reduce((a, e) => a + work(e).length, 0), all = [...new Set(w.entries.map(e => exOf(e.ex).group))].filter(x => x && x !== 'Cardio');
  const t = tally(l);
  return (
    <div class="ghead"><h2>{g}<small>{g === 'Cardio' ? plural(l.length, 'exercise') : `${plural(l.length, 'exercise')}, ${done}/${t.n} sets`}</small></h2>
      {g !== 'Cardio' && <button type="button" class="chip" aria-label={`${g} style: ${modeName(cur)}`} onClick={() => modeSheet({ group: g, all, cur, live: true, items: l.map(e => ({ it: { ...itemOf(w, e), ex: e.ex } })), pick: (x, m) => { setMode(x, m); toast(`${x.length > 1 ? 'All muscles' : g}: ${modeName(m)}`) } })}>{modeName(cur)}<Icon n="down" s={16} /></button>}</div>
  );
}
