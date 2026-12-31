import { useEffect, useRef, useState } from 'preact/hooks';
import { close, open, toast } from '../../../src/nav';
import { ask, Icon, IconBtn, Sheet } from '../../../src/ui';
import { num, uid } from '../../../src/util';
import { amount, kcal, matched, mealAt, search, usual } from '../logic';
import { askNumber } from '../pad';
import { check, state, warm } from '../see';
import { day, habit, hay, lastOf, recent, removeFood, saveEntry, saveFood, stamp } from '../store';
import type { Entry, Food, Meal } from '../types';
import { openPhoto } from './photo';
import { openPortion } from './portion';

export const FoodRow = ({ f, q = '', on, onPick }: { f: Food; q?: string; on?: boolean; onPick: () => void }) => {
  const l = lastOf(f.id), g = l?.g ?? usual(f), m = matched(f, q);
  return <li><button type="button" class="frow" onClick={onPick}><span><b>{f.n}</b><small>{m && <i>{m}, </i>}{amount(g, f)}</small></span><em>{num(kcal({ v: f.v, g }))}</em>{on && <Icon n="check" s={20} />}</button></li>;
};
export const PhotoBtns = ({ onFile }: { onFile: (f: File) => void }) => {
  const pick = (e: Event) => { const i = e.currentTarget as HTMLInputElement, f = i.files?.[0]; if (f) onFile(f); i.value = '' };
  return (
    <div class="shoot">
      <label class="btn"><Icon n="camera" />Take a photo<input type="file" accept="image/*" capture="environment" hidden onChange={pick} /></label>
      <label class="btn ghost" aria-label="Choose from library"><Icon n="image" /><input type="file" accept="image/*" hidden onChange={pick} /></label>
    </div>
  );
};
export function openAdd(meal: Meal = mealAt(Date.now())) {
  check().then(() => { if (state.value === 'ready') warm().catch(() => {}) });
  const id = open('tall', () => <Add meal={meal} done={() => close(id)} />);
}
/** Fotoğrafta çıkmayan yemeği adıyla bul */
export function openSearch(meal: Meal, o: { photo?: string; onAdd?: (e: Entry) => void } = {}) {
  const id = open('tall', () => <Add meal={meal} extra={o} done={() => close(id)} />);
}
function Add({ meal, extra, done }: { meal: Meal; extra?: { photo?: string; onAdd?: (e: Entry) => void }; done: () => void }) {
  const [q, setQ] = useState(''), ref = useRef<HTMLInputElement>(null), body = useRef<HTMLDivElement>(null), t = q.trim();
  useEffect(() => { if (extra) { const x = setTimeout(() => ref.current?.focus({ preventScroll: true }), 60); return () => clearTimeout(x) } }, []);
  useEffect(() => { body.current?.closest('.sh-body')?.scrollTo(0, 0) }, [q]);
  const r = t ? search(hay.value, t, habit.value) : recent.value;
  const pick = (f: Food) => { ref.current?.blur(); openPortion(f, { meal, photo: extra?.photo, onAdd: e => { done(); if (extra?.onAdd) extra.onAdd(e); else toast(`${e.n} added`) } }) };
  const quick = () => askNumber('Just the calories', 'kcal', null, k => { const e: Entry = { id: uid(), d: day.value, m: meal, t: stamp(day.value), f: '', n: t || 'Quick add', g: 100, v: [k, 0, 0, 0], x: 1 }; saveEntry(e); done(); if (extra?.onAdd) extra.onAdd(e); else toast(`${num(k)} kcal added`) }, { sub: t ? `Saved as “${t}”.` : 'For when you know the number from a label or a menu.', max: 5000, ok: 'Add' });
  return (
    <Sheet title={extra ? undefined : 'Add food'}>
      <div ref={body} />
      {!extra && !t && <PhotoBtns onFile={f => { done(); openPhoto(f, meal) }} />}
      <div class="filters"><label class="search"><Icon n="search" s={20} /><input ref={ref} type="search" value={q} placeholder="Search food" aria-label="Search food" autocomplete="off" autocorrect="off" spellcheck={false} enterKeyHint="search" onInput={e => setQ(e.currentTarget.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />{q && <IconBtn n="x" label="Clear" onClick={() => { setQ(''); ref.current?.focus() }} />}</label></div>
      {!t && r.length > 0 && <h4 class="rh">Recent</h4>}
      {r.length > 0 ? <ul class="foods">{r.map(f => <FoodRow key={f.id} f={f} q={t} onPick={() => pick(f)} />)}</ul> : t ? <p class="hint">Nothing called “{t}”. Try another name, or add it yourself.</p> : <p class="hint">Type a name in English, Italian or Turkish. What you eat often will show up here.</p>}
      <ul class="menu more"><li><button type="button" onClick={quick}><span>Just the calories</span><Icon n="plus" s={20} /></button></li><li><button type="button" onClick={() => openFoodForm({ n: t }, pick)}><span>New food</span><Icon n="plus" s={20} /></button></li></ul>
    </Sheet>
  );
}

export function openFoodForm(f: Partial<Food>, then?: (f: Food) => void) {
  const id = open('tall', () => <Form f={f} done={x => { close(id); if (x) then?.(x) }} />);
}
const parse = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null };
function Form({ f, done }: { f: Partial<Food>; done: (f?: Food) => void }) {
  const s = (n?: number) => (n === undefined ? '' : String(n));
  const [n, setN] = useState(f.n ?? ''), [g, setG] = useState(s(f.g)), [v, setV] = useState([0, 1, 2, 3].map(i => s(f.v?.[i])));
  const nums = v.map(parse), por = parse(g), k = nums[0], over = (nums[1] ?? 0) + (nums[2] ?? 0) + (nums[3] ?? 0) > 100.5;
  const ok = n.trim() && k !== null && k <= 902 && !over;
  const go = () => { if (!ok) return; const x: Food = { id: f.id ?? `my-${uid()}`, n: n.trim(), v: nums.map(a => a ?? 0) as Food['v'], g: por && por > 0 ? por : 100, own: 1 }; saveFood(x); toast('Saved'); done(x) };
  const F = (i: number, l: string) => <label key={i}>{l}<input class="field" inputMode="decimal" value={v[i]} placeholder="0" onInput={e => { const x = [...v]; x[i] = e.currentTarget.value; setV(x) }} /></label>;
  return (
    <Sheet title={<span class="row-head">{f.id ? 'Edit food' : 'New food'}<button type="button" class="btn sm" disabled={!ok} onClick={go}>Save</button></span>} sub="Copy the numbers for 100 g from the label.">
      <div class="form fform">
        <label class="w">Name<input class="field" value={n} maxLength={60} onInput={e => setN(e.currentTarget.value)} /></label>
        {F(0, 'Calories, kcal')}{F(1, 'Protein, g')}{F(2, 'Carbs, g')}{F(3, 'Fat, g')}
        <label class="w">Your usual portion, g<input class="field" inputMode="decimal" value={g} placeholder="100" onInput={e => setG(e.currentTarget.value)} /></label>
        {(over || (k ?? 0) > 902) && <p class="hint w">{over ? 'Protein, carbs and fat can’t add up to more than 100 g.' : '100 g of food can’t have more than 900 kcal.'}</p>}
        {f.id && <button type="button" class="link center w" onClick={() => ask('Delete this food?', 'Days you already logged keep it.', 'Delete', () => { removeFood(f.id!); toast('Deleted'); done() })}>Delete food</button>}
      </div>
    </Sheet>
  );
}
