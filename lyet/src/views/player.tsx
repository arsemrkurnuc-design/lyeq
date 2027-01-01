import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { back, open } from '../../../src/nav';
import { Icon, IconBtn, Sheet } from '../../../src/ui';
import { It, Rich, Speak } from '../bits';
import { lesson, line, meaning, word } from '../course';
import { check, clean, gapText, passes, shuffle, soft, tokens, twin, type Mark } from '../logic';
import { answered, finish, session, settings } from '../store';
import type { Item } from '../types';
import { chime, mute, playing, ready, rest, say, stop } from '../voice';
import { Result, type Summary } from './result';
import { TalkView } from './talk';

const PRAISE = ['Bravo!', 'Esatto!', 'Giusto!', 'Perfetto!', 'Ottimo!', 'Benissimo!'];
const NOTE: Record<Mark, string> = { twin: 'O da olur. Burada sorduğumuz:', self: 'Peki, doğru saydım. Bizim cümlemiz:', ok: '', no: '', accent: 'Doğru, yalnız aksana dikkat:', typo: 'Doğru sayıldı, yazımı şöyle:', order: 'Böyle de olur. Bizim cümlemiz:', article: 'Doğru. Artikeliyle birlikte:' };
interface Verdict { good: boolean; mark?: Mark; it?: string; tr?: string; miss?: string[]; plea?: boolean }

export function openPlayer() {
  const step = session.value?.step, kind = session.value?.kind;
  open('page', () => <Player step={step} kind={kind!} />, () => { stop(); rest() });
}
const textOf = (i: Item) => ('w' in i ? { it: word(i.w).it, tr: word(i.w).tr } : 's' in i ? (i.s[0] === 'w' ? { it: word(i.s).it, tr: word(i.s).tr } : { it: line(i.s).it, tr: line(i.s).tr }) : { it: '', tr: '' });
export const showNote = (step: string) => open('sheet', () => { const l = lesson(step); return <Sheet title={l.title}><p class="rule"><Rich s={l.note} /></p></Sheet> });

function Player({ step, kind }: { step?: string; kind: string }) {
  const s = session.value, it = s?.items[s.i], [v, setV] = useState<Verdict | null>(null), t0 = useRef(Date.now()), [talk, setTalk] = useState(false), [sum, setSum] = useState<Summary | null>(null), busy = useRef(false);
  const last = useRef(s); if (s) last.current = s;
  // Sorular bitti: tekrar gününde diyalog, sonra sonuç
  const over = !!s && !it;
  const end = (pts = 0) => { const x = session.value!; setSum({ kind: x.kind, step: x.step, title: x.title, ok: x.ok, no: x.no, sec: x.sec, pts: x.pts + 10 + pts, bad: x.bad }); stop(); finish() };
  useEffect(() => { if (over && !sum) { if (kind === 'check') setTalk(true); else end() } }, [over]);
  useEffect(() => { t0.current = Date.now(); busy.current = false; setV(null); const n = s?.items[s.i + 1]; if (n) { const id = 'w' in n ? n.w : 's' in n ? n.s : n.ws[0]; ready(id) } }, [s?.i]);
  if (sum) return <Result s={sum} />;
  if (talk && step) return <TalkView u={Number(step.split('.')[0])} done={end} />;
  if (!s || !it) return null;
  const sec = () => Math.min(60, (Date.now() - t0.current) / 1000);
  const go = (x = v) => { if (busy.current) return; busy.current = true; answered(x ? x.good : null, { soft: x?.mark ? soft(x.mark) : false, miss: x?.miss, sec: sec() }) };
  const judge = (x: Verdict) => {
    if (v) return; setV(x); if (settings.value.chime) chime(x.good);
    const quick = ['pick', 'pickIt', 'hear', 'match'].includes(it.k);
    if (x.good && quick && settings.value.auto) setTimeout(() => go(x), it.k === 'match' ? 350 : 750);
  };
  const quiet = v?.good && ['pick', 'pickIt', 'hear', 'match'].includes(it.k) && settings.value.auto;
  return (
    <>
      <header class="pbar"><IconBtn n="x" label="Kapat" onClick={back} /><i class="track" role="progressbar" aria-valuenow={s.i} aria-valuemax={s.items.length}><u style={{ transform: `scaleX(${s.i / s.items.length})` }} /></i>{step && kind === 'lesson' ? <button type="button" class="rulebtn" onClick={() => showNote(step)}>Kural</button> : <span class="rulebtn">{s.items.length - s.i}</span>}</header>
      <div class="scroll play" key={`${s.i}`}>{it.again && !v && <p class="retry">Bir daha deneyelim</p>}<Question it={it} v={v} judge={judge} go={() => go(null)} /></div>
      {v && !quiet && <Verdictbar key={v.mark} v={v} go={() => go()} plead={() => setV({ ...v, good: true, mark: 'self', plea: false })} />}
    </>
  );
}
function Verdictbar({ v, go, plead }: { v: Verdict; go: () => void; plead: () => void }) {
  const word1 = useMemo(() => PRAISE[Math.floor(Math.random() * PRAISE.length)], []), ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, []);
  const note = v.mark ? NOTE[v.mark] : '';
  return (
    <div class={`verdict ${v.good ? 'good' : 'bad'}`} role="status">
      <div><b class="vh"><Icon n={v.good ? 'check' : 'x'} />{v.good ? word1 : 'Olmadı'}</b>{note && <small>{note}</small>}{v.it && (!v.good || note) && <p class="va">{v.it}</p>}{v.tr && <p class="vt">{v.tr}</p>}{v.plea && <button type="button" class="plea" onClick={plead}>Benimki de doğruydu</button>}</div>
      <button type="button" class="btn wide" ref={ref} onClick={go}>Devam</button>
    </div>
  );
}

interface Q { it: Item; v: Verdict | null; judge: (v: Verdict) => void; go: () => void }
function Question(p: Q) {
  const k = p.it.k;
  if (k === 'meet') return <Meet {...p} />; if (k === 'match') return <Match {...p} />; if (k === 'gap') return <Gap {...p} />;
  if (k === 'tiles' || k === 'hearTiles') return <Tiles {...p} />; if (k === 'type' || k === 'dict') return <Typing {...p} />; if (k === 'say') return <Aloud {...p} />;
  return <Pick {...p} />;
}
const auto = (id: string, on = true) => useEffect(() => { if (!on) return; const t = setTimeout(() => say(id), 260); return () => clearTimeout(t) }, []);
const Hear = ({ id, slow = true }: { id: string; slow?: boolean }) => <div class="hear"><Speak id={id} big />{slow && <button type="button" class="slow" onClick={() => say(id, true)}>Yavaş</button>}{mute.value === id && !playing.value && <p class="hint">Ses açılamadı. İnternetini kontrol et, sonra tekrar dokun.</p>}</div>;

function Meet({ it, go }: Q) {
  const id = (it as any).w, w = word(id); auto(id);
  return <div class="q"><h4>Yeni kelime</h4><div class="meet"><p class="bigit" lang="it">{w.it}</p><Hear id={id} slow={w.it.includes(' ')} /><p class="bigtr">{w.tr}</p>{w.en && <p class="en" lang="en">{w.en}</p>}</div><div class="act"><button type="button" class="btn wide" onClick={go}>Anladım</button></div></div>;
}
function Pick({ it, v, judge }: Q) {
  const x = it as Extract<Item, { o: string[]; w: string }>, w = word(x.w), toIt = x.k === 'pickIt', [sel, set] = useState<string | null>(null); auto(x.w, !toIt);
  const pick = (o: string) => { if (v) return; set(o); if (toIt) say(x.w); judge({ good: o === x.w, it: w.it, tr: w.tr, miss: o === x.w ? undefined : [x.c!] }) };
  return (
    <div class="q"><h4>{x.k === 'hear' ? 'Ne duydun?' : toIt ? 'İtalyancası hangisi?' : 'Anlamı ne?'}</h4>
      {x.k === 'hear' ? <Hear id={x.w} /> : toIt ? <p class="bigtr ask">{w.tr}{w.en && <small lang="en">{w.en}</small>}</p> : <div class="askit"><Speak id={x.w} /><p class="bigit" lang="it">{w.it}</p></div>}
      <div class="opts">{x.o.map((o, i) => <button type="button" key={o} disabled={!!v && o !== sel && o !== x.w} class={v ? (o === x.w ? 'right' : o === sel ? 'wrong' : 'off') : ''} onClick={() => pick(o)}><i>{i + 1}</i><span lang={toIt || x.k === 'hear' ? 'it' : 'tr'}>{toIt || x.k === 'hear' ? word(o).it : word(o).tr}</span></button>)}</div></div>
  );
}
function Match({ it, v, judge }: Q) {
  const ws = (it as any).ws as string[], [L, R] = useMemo(() => [shuffle(ws), shuffle(ws)], []), [a, setA] = useState<[0 | 1, string] | null>(null), [ok, setOk] = useState<string[]>([]), [no, setNo] = useState<string[]>([]), miss = useRef<Set<string>>(new Set());
  const tap = (side: 0 | 1, w: string) => {
    if (v || ok.includes(w) || no.length) return; if (side === 0) say(w);
    if (!a || a[0] === side) { setA([side, w]); return }
    if (a[1] === w) { const n = [...ok, w]; setOk(n); setA(null); if (n.length === ws.length) judge({ good: true }) }
    else { miss.current.add(w); setNo([`${a[0]}${a[1]}`, `${side}${w}`]); setTimeout(() => { setNo([]); setA(null) }, 420) }
  };
  const B = (side: 0 | 1, w: string) => <button type="button" key={w} class={`${ok.includes(w) ? 'gone' : ''} ${a?.[0] === side && a[1] === w ? 'sel' : ''} ${no.includes(`${side}${w}`) ? 'wrong' : ''}`} disabled={ok.includes(w)} lang={side ? 'tr' : 'it'} onClick={() => tap(side, w)}>{side ? word(w).tr : word(w).it}</button>;
  return <div class="q"><h4>Eşleştir</h4><div class="match"><div>{L.map(w => B(0, w))}</div><div>{R.map(w => B(1, w))}</div></div></div>;
}
function Gap({ it, v, judge }: Q) {
  const x = it as Extract<Item, { k: 'gap' }>, l = line(x.s), g = l.gap!, a = gapText(l), [sel, set] = useState<string | null>(null);
  const pick = (o: string) => { if (v) return; set(o); say(x.s); judge({ good: o === a, it: l.it, tr: l.tr }) };
  return (
    <div class="q"><h4>Boşluğa hangisi gelir?</h4><p class="bigit line">{l.it.slice(0, g.a).trim() && <It s={l.it.slice(0, g.a)} />}<u class={`blank ${v ? (v.good ? 'vok' : 'vno') : ''}`}>{v ? a : ' '}</u><It s={l.it.slice(g.a + g.n)} /></p><p class="sub">{l.tr}</p>
      <div class="opts row">{x.o.map(o => <button type="button" key={o} class={v ? (o === a ? 'right' : o === sel ? 'wrong' : 'off') : ''} onClick={() => pick(o)} lang="it"><span>{o}</span></button>)}</div></div>
  );
}
function Tiles({ it, v, judge }: Q) {
  const x = it as Extract<Item, { k: 'tiles' | 'hearTiles' }>, l = line(x.s), [on, set] = useState<number[]>([]), hear = x.k === 'hearTiles'; auto(x.s, hear);
  const test = () => { const got = on.map(i => x.o[i]).join(' '), m = check(got, tokens(l.it).join(' ')); say(x.s); judge({ good: passes(m), mark: m === 'order' ? m : undefined, it: l.it, tr: hear || m === 'no' ? l.tr : undefined, plea: !hear && m === 'no' }) };
  return (
    <div class="q"><h4>{hear ? 'Duyduğunu kur' : 'İtalyancasını kur'}</h4>{hear ? <Hear id={x.s} /> : <p class="bigtr ask line">{l.tr}</p>}
      <div class={`built ${v ? (v.good ? 'vok' : 'vno') : ''}`} lang="it" aria-label="Cümlen">{on.map(i => <button type="button" key={i} disabled={!!v} onClick={() => set(on.filter(y => y !== i))}>{x.o[i]}</button>)}{!on.length && <span>Kelimelere dokun</span>}</div>
      <div class="bank" lang="it">{x.o.map((t, i) => <button type="button" key={i} class={on.includes(i) ? 'used' : ''} disabled={!!v || on.includes(i)} onClick={() => set([...on, i])}>{t}</button>)}</div>
      {!v && <div class="act"><button type="button" class="btn wide" disabled={!on.length} onClick={test}>Kontrol et</button></div>}</div>
  );
}
function Typing({ it, v, judge }: Q) {
  const x = it as Extract<Item, { k: 'type' | 'dict' }>, t = textOf(x), isW = x.s[0] === 'w', hear = x.k === 'dict', [s, set] = useState(''), ref = useRef<HTMLInputElement>(null); auto(x.s, hear);
  useEffect(() => { const z = setTimeout(() => ref.current?.focus({ preventScroll: true }), 420); return () => clearTimeout(z) }, []);
  const test = () => { if (v || !clean(s)) return; let m = check(s, t.it, { word: isW, known: w => !!meaning(w) }); if (m === 'no' && isW && twin(s, x.s)) m = 'twin'; ref.current?.blur(); say(x.s); judge({ good: passes(m), mark: m, it: t.it, tr: hear || !passes(m) ? t.tr : undefined, plea: !isW && !hear && !passes(m) }) };
  const add = (c: string) => { const i = ref.current!, a = i.selectionStart ?? s.length, b = i.selectionEnd ?? a; set(s.slice(0, a) + c + s.slice(b)); requestAnimationFrame(() => { i.focus({ preventScroll: true }); i.setSelectionRange(a + 1, a + 1) }) };
  const en = isW ? word(x.s).en : undefined;
  return (
    <div class="q"><h4>{hear ? 'Duyduğunu yaz' : 'İtalyancasını yaz'}</h4>{hear ? <Hear id={x.s} /> : <p class="bigtr ask line">{t.tr}{en && <small lang="en">{en}</small>}</p>}
      <input ref={ref} class={`field tin ${v ? (v.good ? 'vok' : 'vno') : ''}`} lang="it" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellcheck={false} enterKeyHint="done" aria-label="Cevabın" readOnly={!!v} value={s} onInput={e => set(e.currentTarget.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); test() } }} />
      {!v && <><div class="accents">{'àèéìòù’'.split('').map(c => <button type="button" key={c} aria-label={`${c} ekle`} onPointerDown={e => e.preventDefault()} onClick={() => add(c === '’' ? "'" : c)}>{c}</button>)}</div>
        <div class="two"><button type="button" class="btn ghost" onPointerDown={e => e.preventDefault()} onClick={() => { ref.current?.blur(); say(x.s); judge({ good: false, it: t.it, tr: t.tr }) }}>Bilmiyorum</button><button type="button" class="btn" disabled={!clean(s)} onClick={test}>Kontrol et</button></div></>}</div>
  );
}
function Aloud({ it, go }: Q) {
  const id = (it as any).s, l = line(id), [show, set] = useState(false);
  return (
    <div class="q"><h4>Sesli söyle</h4><p class="bigtr ask line">{l.tr}</p>{show ? <div class="reveal"><p class="bigit line"><It s={l.it} /></p><Hear id={id} /><p class="hint">Aynısını bir de onunla birlikte söyle.</p></div> : <p class="hint">Bu cümleyi İtalyanca, yüksek sesle söyle. Takılırsan dert değil.</p>}
      <div class="act">{show ? <button type="button" class="btn wide" onClick={go}>Devam</button> : <button type="button" class="btn wide" onClick={() => { set(true); say(id) }}>Dinle ve karşılaştır</button>}</div></div>
  );
}
