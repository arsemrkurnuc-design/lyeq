import { useRef, useState } from 'preact/hooks';
import { back, closeAll, open, toast } from '../../../src/nav';
import { IconBtn } from '../../../src/ui';
import { It } from '../bits';
import { LEVEL_TEXT, line, unit, UNITS } from '../course';
import { answer, finished, gapOptions, gapText, MAXQ, newTest, nextQuestion, startUnit, type Test } from '../logic';
import { setSettings, settings, startFrom } from '../store';
import { prime } from '../voice';

/** İlk açılış */
export function Welcome() {
  return (
    <main class="root welcome"><div><h1 lang="it">Ciao!</h1><p>Günde 15–20 dakika, 360 gün. Selam vermekten, İtalyanca tartışmaya kadar.</p></div>
      <div class="two col"><button type="button" class="btn wide" onClick={() => { prime(); setSettings({ from: 1 }) }}>Sıfırdan başla</button><button type="button" class="btn wide line" onClick={() => { prime(); openTest() }}>Biraz biliyorum, seviyemi bul</button></div></main>
  );
}
export const openTest = () => open('page', () => <Placement />);
function Placement() {
  const [t, setT] = useState<Test>(newTest), q = useRef(nextQuestion(newTest())), [sel, setSel] = useState<string | null>(null), opts = useRef(gapOptions(line(q.current.s), Math.random)), [end, setEnd] = useState<number | null>(null);
  const put = (o: string | null) => {
    if (sel !== null) return; setSel(o ?? '');
    setTimeout(() => { const n = answer(t, q.current, o === gapText(line(q.current.s))); setT(n); if (finished(n)) setEnd(startUnit(n)); else { q.current = nextQuestion(n); opts.current = gapOptions(line(q.current.s), Math.random) } setSel(null) }, 240);
  };
  if (end !== null) return <Found n={end} />;
  const l = line(q.current.s), g = l.gap!;
  return (
    <>
      <header class="pbar"><IconBtn n="x" label="Kapat" onClick={back} /><i class="track"><u style={{ transform: `scaleX(${Math.min(.96, t.n / (t.n < 12 ? 18 : MAXQ))})` }} /></i><span class="rulebtn">{t.n + 1}</span></header>
      <div class="scroll play" key={t.n}><div class="q"><h4>Boşluğa hangisi gelir?</h4><p class="bigit line"><It s={l.it.slice(0, g.a)} /><u class="blank"> </u><It s={l.it.slice(g.a + g.n)} /></p>
        <div class="opts row">{opts.current.map(o => <button type="button" key={o} class={sel === o ? 'sel' : ''} lang="it" onClick={() => put(o)}><span>{o}</span></button>)}</div>
        <button type="button" class="link center" onClick={() => put(null)}>Bilmiyorum</button>{t.n === 0 && <p class="hint center">Tahmin etme, bilmiyorsan söyle. Sorular sana göre zorlaşır, 12–25 soru sürer.</p>}</div></div>
    </>
  );
}
function Found({ n }: { n: number }) {
  const u = unit(n), go = (x: number) => { startFrom(x, n); closeAll(); toast(x === 1 ? 'Baştan başlıyoruz' : `Ünite ${x} ile başlıyoruz`) }, was = UNITS.slice(Math.max(0, n - 4), n - 1), cur = settings.value.from;
  return (
    <>
      <div class="scroll resview"><div class="dhead fresh"><p class="muted">Seviyen</p><h1>{u.level}<small class="lvt">{LEVEL_TEXT[u.level]}</small></h1></div>
        <p class="prline">{n === 1 ? 'En baştan başlamak sana en iyisi.' : `Ünite ${n}, “${u.title}” ile başla. ${(n - 1) * 6} gün öndesin.`}</p>
        {was.length > 0 && <section class="block"><h3>Şunları biliyorsun</h3><ul class="steps plainl">{was.map(x => <li key={x.n}>{x.can}</li>)}</ul></section>}</div>
      <footer class="foot"><div class="two">{n > 1 && <button type="button" class="btn ghost" onClick={() => (cur ? back() : go(1))}>{cur ? 'Yerimde kalayım' : 'Baştan başla'}</button>}<button type="button" class={`btn ${n === 1 ? 'span' : ''}`} onClick={() => go(n)}>{n === 1 ? 'Başla' : 'Buradan başla'}</button></div></footer>
    </>
  );
}
