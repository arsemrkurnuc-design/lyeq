import { back, closeAll } from '../../../src/nav';
import { It, Speak } from '../bits';
import { dayOf, lesson, LEVELS, line, lineIds, stepTitle, unit, word } from '../course';
import { unitDone } from '../logic';
import { done, due, next, run, startReview, startStep } from '../store';
import { minutes } from '../util';
import { openPlayer } from './player';

export interface Summary { kind: 'lesson' | 'check' | 'review'; step?: string; title: string; ok: number; no: number; sec: number; pts: number; bad: string[] }
export function Result({ s }: { s: Summary }) {
  const n = s.ok + s.no, pct = n ? Math.round(s.ok / n * 100) : 100, u = s.step ? unit(Number(s.step.split('.')[0])) : null, full = !!u && s.kind === 'check' && unitDone(done.value, u.n) === 6;
  const lastOf = full && (u!.n === 60 || unit(u!.n + 1).level !== u!.level), nx = next.value, words = s.bad.filter(x => x[0] === 'w'), rules = s.bad.filter(x => x[0] === 'g');
  const more = () => { back(); setTimeout(() => { if (s.kind === 'review' && due.value.length) startReview(); else if (nx) startStep(nx); openPlayer() }, 300) };
  return (
    <>
      <div class="scroll resview"><div class="dhead fresh"><p class="muted">{u ? `Gün ${dayOf(s.step!)} · ${s.title}` : s.title}</p><h1>{lastOf ? `${u!.level} bitti!` : full ? 'Ünite bitti!' : pct >= 90 ? 'Bravissimo!' : pct >= 70 ? 'Bravo!' : 'Bitti!'}</h1>
        <dl class="stats"><div><dt>Doğru</dt><dd>%{pct}</dd></div><div><dt>Puan</dt><dd>{s.pts}</dd></div><div><dt>Süre</dt><dd>{minutes(s.sec)}</dd></div><div><dt>Seri</dt><dd>{run.value} gün</dd></div></dl></div>
        {full && <p class="prline">Artık: {u!.can[0].toLocaleLowerCase('tr') + u!.can.slice(1)}{lastOf && u!.n < 60 ? `. Sırada ${LEVELS[LEVELS.indexOf(u!.level) + 1]} var.` : '.'}</p>}
        {words.length > 0 && <section class="block"><h3>Bunlar yakında yine gelecek</h3><ul class="wl">{words.map(x => <li key={x}><Speak id={x} /><span><b lang="it">{word(x).it}</b><small>{word(x).tr}</small></span></li>)}</ul></section>}
        {rules.length > 0 && <section class="block"><h3>Bir daha bak</h3>{rules.slice(0, 3).map(x => { const st = x.slice(2), id = lineIds(st).find(i => line(i).gap) ?? lineIds(st)[0]; return <div class="rcard" key={x}><b>{lesson(st).title}</b><p><It s={line(id).it} /></p><small>{line(id).tr}</small></div> })}</section>}
      </div>
      <footer class="foot"><div class="two"><button type="button" class="btn ghost" onClick={more} disabled={!nx && !due.value.length}>{s.kind === 'review' && due.value.length ? 'Biraz daha' : 'Sıradaki ders'}</button><button type="button" class="btn" onClick={closeAll}>Tamam</button></div>{s.kind !== 'review' && nx && <p class="hint center after">Sırada: {stepTitle(nx)}</p>}</footer>
    </>
  );
}
