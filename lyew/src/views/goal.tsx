import { useState } from 'preact/hooks';
import { close, open, toast } from '../../../src/nav';
import { Page, Seg } from '../../../src/ui';
import { num } from '../../../src/util';
import { ACTS, goalFor, keyOf, noLoss, split } from '../logic';
import { askNumber } from '../pad';
import { saveWeight, setSettings, settings, weights } from '../store';
import type { Body, Macro } from '../types';

export function openGoal() { const id = open('page', () => <Goal done={() => close(id)} />) }
function Goal({ done }: { done: () => void }) {
  const last = weights.value.at(-1)?.kg, b0 = settings.value.body;
  const [b, setB] = useState<Partial<Body>>(b0 ? { ...b0, kg: last ?? b0.kg } : last ? { kg: last } : {});
  const set = (p: Partial<Body>) => setB({ ...b, ...p }), full = !!(b.sex && b.age && b.cm && b.kg && b.act && b.aim), v: Macro | null = full ? goalFor(b as Body) : null;
  const save = (goal: Macro, body: Body | null) => { setSettings({ goal, body }); if (body && body.kg !== last) saveWeight(keyOf(Date.now()), body.kg); toast('Goal saved'); done() };
  const Row = ({ l, u, k, min, max, dec }: { l: string; u: string; k: 'age' | 'cm' | 'kg'; min: number; max: number; dec?: boolean }) => <button type="button" class="nrow" onClick={() => askNumber(l, u, b[k] ?? null, n => set({ [k]: n }), { min, max, dec, ok: 'OK' })}><span>{l}</span><b class={b[k] ? '' : 'ghost'}>{b[k] ? `${num(b[k]!)} ${u}` : 'Add'}</b></button>;
  return (
    <Page foot={<button type="button" class="btn wide" disabled={!v} onClick={() => save(v!, b as Body)}>{v ? `Save ${num(v[0])} kcal a day` : 'Save'}</button>}>
      <div class="dhead"><h1>Daily goal</h1><p class="muted">A few numbers to work out how much you need.</p></div>
      <section class="block gl"><Seg label="Sex" value={b.sex ?? ('' as any)} set={(sex: 'm' | 'f') => set({ sex })} items={[['m', 'Male'], ['f', 'Female']]} />
        <Row l="Age" u="years" k="age" min={13} max={100} /><Row l="Height" u="cm" k="cm" min={120} max={230} /><Row l="Weight" u="kg" k="kg" min={30} max={300} dec /></section>
      <section class="block"><h3>How active are you?</h3><div class="modes" role="radiogroup" aria-label="Activity">{ACTS.map(([x, n, s]) => <button type="button" role="radio" aria-checked={b.act === x} key={x} onClick={() => set({ act: x })}><b>{n}</b><small>{s}</small></button>)}</div></section>
      <section class="block"><h3>What do you want?</h3><Seg label="Aim" value={b.aim ?? ('' as any)} set={(aim: Body['aim']) => set({ aim })} items={[['lose', 'Lose weight'], ['keep', 'Stay'], ['gain', 'Gain']]} />
        {full && b.aim === 'lose' && noLoss(b as Body) && <p class="hint">{b.age! < 18 ? 'Under 18, this shows what you need without cutting anything.' : 'Your weight is already on the low side, so this shows what you need to stay where you are.'}</p>}</section>
      {v && <section class="block gres"><p class="figure"><b>{num(v[0])}</b><span>kcal a day</span></p><p class="muted">{v[1]} g protein, {v[2]} g carbs, {v[3]} g fat</p><p class="hint">A starting point from the Mifflin-St Jeor formula, for healthy adults. If your weight doesn’t move the way you want after two or three weeks, change it a little. Not for pregnancy or medical diets.</p></section>}
      <button type="button" class="link center" onClick={() => askNumber('Calories a day', 'kcal', settings.value.goal?.[0] ?? null, n => save(split(n, settings.value.goal?.[1]), b0), { min: 1000, max: 6000 })}>I know my number</button>
    </Page>
  );
}
