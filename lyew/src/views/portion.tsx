import { useEffect, useState } from 'preact/hooks';
import { close, open, toast } from '../../../src/nav';
import { Icon, Seg, Sheet, viewImage } from '../../../src/ui';
import { num, uid } from '../../../src/util';
import { amount, at, mealAt, MEALS, sizes, units, usual } from '../logic';
import { Keys } from '../pad';
import { day, foodOf, imageOf, lastOf, removeEntry, saveEntry, stamp } from '../store';
import type { Entry, Food, Meal } from '../types';
import { openFoodForm } from './add';

export const Macros = ({ v }: { v: number[] }) => <dl class="macros">{['Protein', 'Carbs', 'Fat'].map((n, i) => <div key={n}><dt>{n}</dt><dd>{num(v[i + 1] < 10 ? Math.round(v[i + 1] * 10) / 10 : Math.round(v[i + 1]))} g</dd></div>)}</dl>;
/** Tabaktaki porsiyonun üstten görünüşü */
const Plate = ({ r }: { r: number }) => <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="27.5" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".45" /><circle cx="29" cy="29" r={r} fill="currentColor" /></svg>;

export function openPortion(f: Food, o: { meal?: Meal; photo?: string; entry?: Entry; onAdd?: (e: Entry) => void } = {}) {
  const id = open('sheet', () => <Portion {...{ f, o }} done={() => close(id)} />);
}
export const editEntry = (e: Entry) => {
  const f = foodOf(e.f) ?? { id: e.f, n: e.n, v: e.v, g: e.x ? 100 : e.g };
  openPortion({ ...f, v: e.v }, { entry: e }); // kayıt anındaki değerler korunur
};
function Portion({ f, o, done }: { f: Food; o: { meal?: Meal; photo?: string; entry?: Entry; onAdd?: (e: Entry) => void }; done: () => void }) {
  const e0 = o.entry, last = e0 ? undefined : lastOf(f.id), quick = !!e0?.x;
  const [g, setG] = useState(e0?.g ?? last?.g ?? usual(f)), [m, setM] = useState<Meal>(e0?.m ?? o.meal ?? mealAt(Date.now())), [buf, setBuf] = useState<string | null>(null), [ph, setPh] = useState<string>();
  useEffect(() => { if (e0?.ph) imageOf(e0.ph).then(setPh) }, []);
  const v = at(f.v, g), S = sizes(f), n = g / f.g, half = Math.round(n * 2) / 2;
  const type = (s: string) => { setBuf(s); setG(Math.min(5000, Number(s) || 0)) };
  const go = () => {
    if (!(g > 0)) return;
    const e: Entry = { ...(e0 ?? { id: uid(), d: day.value, t: stamp(day.value), f: f.id, n: f.n, v: f.v, ...(o.photo ? { ph: o.photo } : {}) }), g: Math.round(g * 10) / 10, m };
    saveEntry(e); done(); if (o.onAdd) o.onAdd(e); else toast(e0 ? 'Saved' : `${f.n} added`);
  };
  return (
    <Sheet title={<span class="row-head"><span>{f.n}</span>{ph ? <button type="button" class="pthumb" aria-label="Open photo" style={{ backgroundImage: `url(${ph})` }} onClick={() => viewImage(ph)} /> : f.own && !e0 ? <button type="button" class="link" onClick={() => { done(); openFoodForm(f) }}>Edit</button> : null}</span>}
      foot={buf === null ? <>{e0 && <button type="button" class="btn ghost" onClick={() => { done(); removeEntry(e0.id) }}>Delete</button>}<button type="button" class="btn" disabled={!(g > 0)} onClick={go}>{e0 ? 'Save' : 'Add'}</button></> : undefined}>
      <div class="pkcal"><p><b>{num(Math.round(v[0]))}</b> kcal</p>{!quick && <Macros v={v} />}</div>
      {!quick && <button type="button" class={`gram ${buf !== null ? 'on' : ''}`} aria-label={`Type the grams, now ${num(Math.round(g * 10) / 10)}`} onClick={() => setBuf(buf === null ? '' : null)}><span>Type the grams</span><b class={buf === '' ? 'old' : ''}>{buf || num(Math.round(g * 10) / 10)} g</b><Icon n="pen" s={18} /></button>}
      {!quick && buf === null && (f.u
        ? <div class="count"><button type="button" aria-label="Less" disabled={half <= .5} onClick={() => { setBuf(null); setG(Math.max(.5, half - (half > 1 ? 1 : .5)) * f.g) }}><Icon n="minus" /></button><b>{Math.abs(n - half) < .02 ? units(half, f.u) : `about ${units(Math.max(.5, half), f.u)}`}</b><button type="button" aria-label="More" onClick={() => { setBuf(null); setG(Math.min(5000, (half + (half < 1 ? .5 : 1)) * f.g)) }}><Icon n="plus" /></button></div>
        : <div class="plates" role="radiogroup" aria-label="Portion">{(['Small', 'Normal', 'Large'] as const).map((t, i) => <button type="button" role="radio" aria-checked={Math.abs(g - S[i]) < .5} key={t} onClick={() => { setBuf(null); setG(S[i]) }}><Plate r={[14, 18, 23][i]} /><b>{t}</b><small>{S[i]} g</small></button>)}</div>)}
      {buf !== null ? <Keys buf={buf} set={type} label="OK" next={() => { if (!buf || !Number(buf)) setG(e0?.g ?? last?.g ?? usual(f)); setBuf(null) }} />
        : <><Seg label="Meal" value={String(m)} set={x => setM(Number(x) as Meal)} items={MEALS.map((x, i) => [String(i), x])} />
          {(last || f.e === 1) && <p class="hint tiny">{last ? `Last time: ${amount(last.g, f)}. ` : ''}{f.e === 1 ? 'Values are estimated from a typical recipe.' : ''}</p>}</>}
    </Sheet>
  );
}
