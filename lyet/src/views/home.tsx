import { useState } from 'preact/hooks';
import { open } from '../../../src/nav';
import { Icon, IconBtn } from '../../../src/ui';
import { Ring } from '../bits';
import { DAYS, dayOf, LEVEL_TEXT, LEVELS, stepTitle, unit, UNITS } from '../course';
import { shift, unitDone, weekKey } from '../logic';
import { days, done, due, next, REVIEW, run, session, setSettings, settings, startReview, startStep, today, WARM } from '../store';
import { fmtDate } from '../util';
import { prime } from '../voice';
import { openPlayer } from './player';
import { SettingsView } from './settings';
import { openStep, UnitView } from './unit';

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function Home() {
  const nx = next.value, d = days.value.get(today.value), did = (d?.less ?? 0) > 0, n = due.value.length, s = session.value, w0 = weekKey(today.value), u = nx ? unit(Number(nx.split('.')[0])) : UNITS.at(-1)!;
  const go = () => { prime(); if (s) openPlayer(); else if (nx) { if (nx.endsWith('.5') || done.value.has(nx)) { startStep(nx); openPlayer() } else openStep(nx) } else { startReview(); openPlayer() } };
  const warm = Math.min(WARM, n), left = s ? s.items.length - s.i : 0;
  return (
    <div class="scroll tabview">
      <header class="big-head"><h1>{nx ? `Gün ${dayOf(nx)}` : 'Bitti!'}<small>{DAYS} günlük yol, {u.level} {LEVEL_TEXT[u.level].toLocaleLowerCase('tr')}</small></h1><IconBtn n="tune" label="Ayarlar" onClick={() => open('page', () => <SettingsView />)} /></header>
      <ol class="week" aria-label="Bu hafta">{Array.from({ length: 7 }, (_, i) => shift(w0, i)).map((k, i) => { const on = (days.value.get(k)?.less ?? 0) > 0; return <li key={k} class={`${on ? 'did' : ''} ${k === today.value ? 'today' : ''}`}><button type="button" disabled aria-label={`${fmtDate(k)}${on ? ', çalışıldı' : ''}`}><span>{['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'][i]}</span><b>{Number(k.slice(8))}</b></button></li> })}</ol>
      {isIOS && !standalone() && window.top === window && !settings.value.hideInstall && <div class="install"><p><b>Önce ana ekrana ekle</b>Safari'de <Icon n="share" s={18} /> Paylaş › Ana Ekrana Ekle. İlerlemen ana ekrandaki uygulamada durur, oradan başla.</p><IconBtn n="x" label="Kapat" onClick={() => setSettings({ hideInstall: true })} /></div>}
      <section class="next-card solo today-card"><span><small>{s ? 'Yarım kaldı' : did ? 'Bugünlük tamam. İstersen' : nx ? `Ünite ${u.n}, ${u.title}` : 'Yolu bitirdin'}</small><b>{s ? s.title : nx ? stepTitle(nx) : 'Tekrarla taze tut'}</b><small>{s ? `${left} soru kaldı` : nx ? (nx.endsWith('.5') ? 'Tekrar ve diyalog' : 'Yeni ders') + (warm ? `, önce ${warm} tekrar` : '') : `${n} tekrar hazır`}</small></span><button type="button" class="btn" disabled={!s && !nx && !n} onClick={go}>{s ? 'Devam' : 'Başla'}</button></section>
      {n > 0 && (!s || s.kind !== 'review') && nx && <button type="button" class="nrow rev" onClick={() => { prime(); startReview(); openPlayer() }}><span>Tekrar<small>{n > REVIEW ? `${n} tanesi bekliyor, ${REVIEW}'şer ${REVIEW}'şer` : `${n} tanesinin vakti geldi`}</small></span><Icon n="right" /></button>}
      {run.value > 1 && <p class="hint tiny">{run.value} gündür ara vermedin.</p>}
      <Route here={u.n} />
    </div>
  );
}
function Route({ here }: { here: number }) {
  const lv = unit(here).level, [openLv, set] = useState<string>(lv), from = settings.value.from ?? 1;
  return (
    <section class="block route"><h2>Rota</h2>{LEVELS.map(L => { const us = UNITS.filter(u => u.level === L), c = us.filter(u => unitDone(done.value, u.n) === 6).length, on = openLv === L; return (
      <div key={L} class="lv"><button type="button" class="lvh" aria-expanded={on} onClick={() => set(on ? '' : L)}><span><b>{L}</b><small>{LEVEL_TEXT[L]}, {c ? `${c}/${us.length}` : us.length} ünite</small></span><Icon n={on ? 'up' : 'down'} /></button>
        {on && <ol>{us.map(u => { const k = unitDone(done.value, u.n); return <li key={u.n} class={u.n === here ? 'here' : k === 6 ? 'past' : u.n < from && !k ? 'skip' : ''}><button type="button" onClick={() => open('page', () => <UnitView n={u.n} />)}><Ring p={k / 6} n={k === 6 ? <Icon n="check" s={20} /> : u.n} /><span><b>{u.title}</b><small>{u.can}</small></span></button></li> })}</ol>}</div>) })}</section>
  );
}
