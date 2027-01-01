import { back, open, toast } from '../../../src/nav';
import { ask, Icon, Page } from '../../../src/ui';
import { It, Rich, Speak } from '../bits';
import { dayOf, lesson, line, lineIds, steps, stepTitle, unit, word, wordIds } from '../course';
import { done, drop, next, session, startFrom, startStep } from '../store';
import { ready } from '../voice';
import { openPlayer } from './player';
import { TalkView } from './talk';

const begin = (step: string) => {
  const s = session.value, go = () => { startStep(step); openPlayer() };
  if (s && s.step === step) { openPlayer(); return } if (s && s.i > 3) ask('Yarım kalan dersi bırak?', `“${s.title}” dersinde ${s.items.length - s.i} soru kalmıştı.`, 'Bırak', () => { drop(); setTimeout(go, 290) }, 'Vazgeç'); else go();
};
export const openStep = (step: string) => { ready(`w.${step}.0`); open('page', () => <StepView step={step} />) };

/** Dersin kapısı: kural, örnek cümle; bitmiş derste kelimeler ve cümleler de */
function StepView({ step }: { step: string }) {
  const l = lesson(step), was = done.value.has(step), ex = lineIds(step)[0];
  return (
    <Page foot={<button type="button" class="btn wide" onClick={() => { back(); setTimeout(() => begin(step), 200) }}>{was ? 'Tekrar çalış' : 'Başla'}</button>}>
      <div class="dhead"><p class="muted">Gün {dayOf(step)}, ünite {step.split('.')[0]}</p><h1>{l.title}</h1></div>
      <p class="rule"><Rich s={l.note} /></p>
      {!was ? <div class="rcard"><div class="askit"><Speak id={ex} /><p class="exit"><It s={line(ex).it} /></p></div><small>{line(ex).tr}</small></div>
        : <><section class="block"><h3>Kelimeler</h3><Words ids={wordIds(step)} /></section><section class="block"><h3>Cümleler</h3><ul class="wl">{lineIds(step).map(x => <li key={x}><Speak id={x} /><span><b><It s={line(x).it} /></b><small>{line(x).tr}</small></span></li>)}</ul></section></>}
    </Page>
  );
}
export const Words = ({ ids }: { ids: string[] }) => <ul class="wl">{ids.map(x => <li key={x}><Speak id={x} label={`${word(x).it}, dinle`} /><span><b lang="it">{word(x).it}</b><small>{word(x).tr}{word(x).en && <i lang="en"> · {word(x).en}</i>}</small></span></li>)}</ul>;

export function UnitView({ n }: { n: number }) {
  const u = unit(n), nx = next.value, first = steps.find(s => s.startsWith(`${n}.`) && !done.value.has(s)), ahead = !!nx && Number(nx.split('.')[0]) < n && !!first;
  const jump = () => ask('Buradan başla?', `Ünite ${n} ile devam edersin. Öncekileri istediğin zaman rotadan açabilirsin.`, 'Başla', () => { startFrom(n); back(); toast(`Ünite ${n} ile devam`) }, 'Vazgeç');
  return (
    <Page foot={ahead ? <button type="button" class="btn wide ghost" onClick={jump}>Buradan başla</button> : undefined}>
      <div class="dhead"><p class="muted">Ünite {n}, {u.level}</p><h1>{u.title}</h1><p class="muted">{u.can}</p></div>
      <ul class="steps6">{[0, 1, 2, 3, 4, 5].map(i => { const s = `${n}.${i}`, on = done.value.has(s); return <li key={s} class={on ? 'on' : s === nx ? 'now' : ''}><button type="button" onClick={() => (i < 5 ? openStep(s) : begin(s))}><i>{on ? <Icon n="check" s={18} /> : i + 1}</i><span><b lang={i < 5 ? undefined : 'tr'}>{stepTitle(s)}</b><small>{i < 5 ? `Gün ${dayOf(s)}` : `Gün ${dayOf(s)}, tekrar ve diyalog`}</small></span><Icon n="right" s={18} /></button></li> })}</ul>
      {done.value.has(`${n}.5`) && <button type="button" class="link center" onClick={() => open('page', () => <TalkView u={n} read done={back} />)}>Diyaloğu yeniden dinle</button>}
    </Page>
  );
}
