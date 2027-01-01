import { useEffect, useRef, useState } from 'preact/hooks';
import { back } from '../../../src/nav';
import { IconBtn } from '../../../src/ui';
import { It, Speak } from '../bits';
import { unit } from '../course';
import { shuffle } from '../logic';
import { settings } from '../store';
import { chime, load, say, stop } from '../voice';

/** Ünite sonu diyaloğu: cümle cümle dinle, sonra iki soru. read: yalnızca okuma */
export function TalkView({ u, done, read }: { u: number; done: (pts?: number) => void; read?: boolean }) {
  const t = unit(u).talk, [n, setN] = useState(read ? t.turns.length : 1), [tr, setTr] = useState<Set<number>>(new Set()), [q, setQ] = useState(-1), [sel, setSel] = useState<string | null>(null), pts = useRef(0), box = useRef<HTMLDivElement>(null), alive = useRef(true), [all, setAll] = useState(false);
  const opts = useRef(t.ask.map(a => shuffle([a.a, ...a.no]))), left = t.turns[0].who;
  useEffect(() => { load(u).catch(() => {}); return () => { alive.current = false; stop() } }, []);
  useEffect(() => { if (read || q >= 0) return; const z = setTimeout(() => say(`t.${u}.${n - 1}`), n === 1 ? 420 : 120); box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); return () => clearTimeout(z) }, [n]);
  const playAll = async () => { if (all) { setAll(false); stop(); return } setAll(true); for (let i = 0; i < t.turns.length; i++) { box.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (!alive.current || !await say(`t.${u}.${i}`)) break; await new Promise(r => setTimeout(r, 260)) } if (alive.current) setAll(false) };
  const flip = (i: number) => { const s = new Set(tr); if (!s.delete(i)) s.add(i); setTr(s) };
  const A = t.ask[q];
  const pick = (o: string) => { if (sel) return; const good = o === A.a; setSel(o); if (good) pts.current++; if (settings.value.chime) chime(good) };
  return (
    <>
      <header class={read ? 'bar' : 'pbar'}><IconBtn n={read ? 'back' : 'x'} label={read ? 'Geri' : 'Kapat'} onClick={back} />{read ? <strong /> : <i class="track"><u style={{ transform: `scaleX(${q < 0 ? n / (t.turns.length + 3) : (t.turns.length + q + 1) / (t.turns.length + 3)})` }} /></i>}{read ? <span /> : <span class="rulebtn">Diyalog</span>}</header>
      {q < 0 ? <div class="scroll talk" ref={box}><h2>{t.title}</h2><p class="hint">{read ? 'Cümleye dokununca çevirisi görünür.' : 'Dinle ve takip et. Cümleye dokununca çevirisi görünür.'}</p>
        <ol>{t.turns.slice(0, n).map((x, i) => <li key={i} data-i={i} class={x.who === left ? '' : 'me'}><small>{x.who}</small><div class="bub" onClick={() => flip(i)}><Speak id={`t.${u}.${i}`} /><p><It s={x.it} />{tr.has(i) && <em>{x.tr}</em>}</p></div></li>)}</ol></div>
        : <div class="scroll play" key={q}><div class="q"><h4>Anladın mı?</h4><p class="bigtr ask line">{A.q}</p><div class="opts">{opts.current[q].map((o, i) => <button type="button" key={o} class={sel ? (o === A.a ? 'right' : o === sel ? 'wrong' : 'off') : ''} onClick={() => pick(o)}><i>{i + 1}</i><span>{o}</span></button>)}</div></div></div>}
      <footer class="foot">{read ? <button type="button" class="btn wide" onClick={playAll}>{all ? 'Durdur' : 'Hepsini dinle'}</button>
        : q < 0 ? (n < t.turns.length ? <button type="button" class="btn wide" onClick={() => setN(n + 1)}>Devam</button> : <div class="two"><button type="button" class="btn ghost" onClick={playAll}>{all ? 'Durdur' : 'Baştan dinle'}</button><button type="button" class="btn" onClick={() => { setAll(false); stop(); setQ(0) }}>Sorulara geç</button></div>)
        : <button type="button" class="btn wide" disabled={!sel} onClick={() => { if (q + 1 < t.ask.length) { setQ(q + 1); setSel(null) } else done(pts.current) }}>Devam</button>}</footer>
    </>
  );
}
