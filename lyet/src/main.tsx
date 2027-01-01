import { effect } from '@preact/signals';
import { render } from 'preact';
import './style.css';
import { tab, toast, type Tab } from '../../src/nav';
import { applyUpdate, playIntro, registerSw, syncTheme, update } from '../../src/shell';
import { play } from '../../src/sound';
import { Layers, T, Toast } from '../../src/ui';
import { boot, clock, days, done, next, ready, settings } from './store';
import { enabled } from './net';
import { bootPals, me, refresh } from './pals';
import { Home } from './views/home';
import { Pals } from './views/pals';
import { Progress } from './views/progress';
import { Welcome } from './views/start';
import { have, prime, pull, scan, setMix } from './voice';
import tower from './sounds/tower.mp3';

Object.assign(T, { back: 'Geri', cancel: 'Vazgeç', save: 'Kaydet', undo: 'Geri al' });
const Btn = ({ k, l }: { k: Tab; l: string }) => <button type="button" aria-current={k === tab.value ? 'page' : undefined} onClick={() => { if (k === tab.value) document.querySelector('.tabview')?.scrollTo({ top: 0, behavior: 'smooth' }); tab.value = k }}>{l}</button>;
function App() {
  if (!ready.value) return null;
  const t = tab.value;
  return (
    <>
      {settings.value.from === null ? <Welcome /> : <main class="root">
        <div class="views" key={t}>{t === 'home' ? <Home /> : t === 'lib' && enabled ? <Pals /> : <Progress />}</div>
        <div class="bottom">
          {update.value && <button type="button" class="mini upd" onClick={applyUpdate}><span><b>Yeni sürüm hazır</b></span><b>Güncelle</b></button>}
          <nav class={`tabs ${enabled ? 't3' : 't2'}`}><Btn k="home" l="Rota" />{enabled && <Btn k="lib" l="Arkadaşlar" />}<Btn k="prog" l="Gelişim" /></nav>
        </div>
      </main>}
      <Layers /><Toast />
    </>
  );
}
syncTheme(() => settings.value.theme, 'lyet-theme');
setMix(() => settings.value.mix);
boot().then(() => bootPals().catch(() => {})).catch(e => { console.error(e); ready.value = true; toast('Verilerin açılamadı. Uygulamayı kapatıp yeniden aç.') });
render(<App />, document.getElementById('app')!);
playIntro(ready, 1, at => { if (settings.value.intro) play([tower], [at[0] - 1150], () => true) });
// iOS sesi ancak dokunuşla açar: ders içindeki her dokunuşta hazır tut
document.addEventListener('pointerdown', e => { if ((e.target as Element).closest?.('.page')) prime() }, true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') clock.value = Date.now() });
setInterval(() => { clock.value = Date.now() }, 6e4);
effect(() => { if (done.value.size === 1) navigator.storage?.persist?.().catch(() => {}) });
// Ders bitince puanı gönder; uygulamaya dönünce tabloyu tazele
let sent = -1; effect(() => { const n = done.value.size + [...days.value.values()].reduce((a, d) => a + d.less, 0); if (sent >= 0 && n !== sent && me.peek()) refresh(); sent = ready.value ? n : -1 });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh() });
// Sıradaki iki ünitenin sesi önceden insin
effect(() => { const n = next.value; if (!ready.value || settings.value.from === null || !n) return; const u = Number(n.split('.')[0]); setTimeout(() => scan().then(() => pull([u, u + 1].filter(x => x <= 60 && !have.peek().has(x)))).catch(() => {}), 2500) });
registerSw();
