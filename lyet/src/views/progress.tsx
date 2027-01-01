import { useMemo, useState } from 'preact/hooks';
import { Bars } from '../../../src/charts';
import { open } from '../../../src/nav';
import { Icon, IconBtn, Page } from '../../../src/ui';
import { fold } from '../../../src/util';
import { LEVEL_TEXT, LEVELS, steps, UNITS, word } from '../course';
import { keyOf, shift } from '../logic';
import { cards, days, done, known, points, run, today } from '../store';
import { fmtDate, fmtMonth, fmtShort, minutes, num } from '../util';
import { Words } from './unit';

const cap = (s: string) => s[0].toLocaleUpperCase('tr') + s.slice(1);
export function Progress() {
  const N = 14, [sel, setSel] = useState(N - 1), ks = Array.from({ length: N }, (_, i) => shift(today.value, i - N + 1)), ds = ks.map(k => days.value.get(k)), d = ds[sel], total = [...days.value.values()].reduce((a, x) => a + x.sec, 0);
  const name = (i: number) => (i === N - 1 ? 'bugün' : i === N - 2 ? 'dün' : fmtDate(ks[i]));
  return (
    <div class="scroll tabview">
      <header class="big-head"><h1>Gelişim</h1></header>
      <dl class="stats top"><div><dt>Kelime</dt><dd>{num(known.value)}</dd></div><div><dt>Seri</dt><dd>{run.value} gün</dd></div><div><dt>Bu hafta puan</dt><dd>{num(points.value)}</dd></div>{total > 59 && <div><dt>Süre</dt><dd>{minutes(total)}</dd></div>}</dl>
      {known.value > 0 && <button type="button" class="nrow rev" onClick={() => open('page', () => <WordList />)}><span>Kelimelerim<small>Ara, dinle, hatırla</small></span><Icon n="right" /></button>}
      <section class="block"><h3>Yol</h3><ul class="hbars lvb">{LEVELS.map(L => { const ids = steps.filter(s => UNITS[Number(s.split('.')[0]) - 1].level === L), c = ids.filter(s => done.value.has(s)).length; return <li key={L}><span><b>{L}</b> {LEVEL_TEXT[L]}</span><i><u style={{ width: `${c / ids.length * 100}%` }} /></i><em>{c}/{ids.length}</em></li> })}</ul></section>
      <Calendar />
      <section class="block"><h3>Son 14 gün</h3><p class="figure"><b>{num(d?.pts ?? 0)}</b><span>puan, {name(sel)}{d?.sec ? `, ${minutes(d.sec)}` : ''}</span></p>
        <Bars data={ks.map((k, i) => ({ x: fmtShort(k), v: ds[i]?.pts ?? 0 }))} sel={sel} onSel={setSel} label={i => `${name(i)}: ${ds[i]?.pts ?? 0} puan`} /></section>
    </div>
  );
}
function Calendar() {
  const n = new Date(), [off, setOff] = useState(0), d = new Date(n.getFullYear(), n.getMonth() + off, 1, 12), pad = (d.getDay() + 6) % 7, len = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const ks = Array.from({ length: len }, (_, i) => keyOf(new Date(d.getFullYear(), d.getMonth(), i + 1, 12).getTime())), on = (k: string) => (days.value.get(k)?.less ?? 0) > 0, c = ks.filter(on).length;
  return (
    <section class="cal block">
      <div class="h3row"><h3>{cap(fmtMonth(ks[0]))}<small>{c ? `${c} gün çalıştın` : 'henüz çalışma yok'}</small></h3><span><IconBtn n="back" label="Önceki ay" onClick={() => setOff(off - 1)} /><IconBtn n="right" label="Sonraki ay" cls={off >= 0 ? 'off' : ''} onClick={() => off < 0 && setOff(off + 1)} /></span></div>
      <div class="grid" aria-hidden="true">{['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map(x => <span key={x} class="dow">{x}</span>)}</div>
      <div class="grid" key={off}>{Array.from({ length: pad }, (_, i) => <span key={`p${i}`} />)}{ks.map((k, i) => <span key={k} class={on(k) ? 'did' : k === today.value ? 'today' : k > today.value ? 'muted' : ''} aria-label={`${fmtDate(k)}${on(k) ? ', çalışıldı' : ''}`}>{i + 1}</span>)}</div>
    </section>
  );
}
function WordList() {
  const [q, set] = useState(''), [n, setN] = useState(80), all = useMemo(() => [...cards.value.values()].filter(c => c.id[0] === 'w').sort((a, b) => b.at - a.at).map(c => ({ id: c.id, h: fold(`${word(c.id).it} ${word(c.id).tr} ${word(c.id).en ?? ''}`) })), [cards.value]);
  const f = fold(q.trim()), l = f ? all.filter(x => x.h.includes(f)) : all;
  return (
    <Page title="Kelimelerim"><label class="search words"><Icon n="search" /><input type="search" value={q} placeholder="İtalyanca, Türkçe ya da İngilizce" aria-label="Kelime ara" autoCapitalize="off" autoCorrect="off" onInput={e => { set(e.currentTarget.value); setN(80) }} /></label>
      {l.length ? <Words ids={l.slice(0, n).map(x => x.id)} /> : <p class="hint">“{q}” öğrendiklerin arasında yok.</p>}{l.length > n && <button type="button" class="link center" onClick={() => setN(n + 200)}>Daha fazla</button>}</Page>
  );
}
