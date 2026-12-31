import { effect } from '@preact/signals';
import { render } from 'preact';
import './style.css';
import { tab, toast, type Tab } from '../../src/nav';
import { applyUpdate, playIntro, registerSw, syncTheme, update } from '../../src/shell';
import { play } from '../../src/sound';
import { Icon, Layers, Toast } from '../../src/ui';
import { keyOf } from './logic';
import { boot, day, entries, ready, settings, sweep } from './store';
import { openAdd } from './views/add';
import { Progress } from './views/progress';
import { Today } from './views/today';
import slice from './sounds/slice.mp3';

const Btn = ({ k, l }: { k: Tab; l: string }) => <button type="button" aria-current={k === tab.value ? 'page' : undefined} onClick={() => { if (k === 'home') day.value = keyOf(Date.now()); if (k === tab.value) document.querySelector('.tabview')?.scrollTo({ top: 0, behavior: 'smooth' }); tab.value = k }}>{l}</button>;
function App() {
  if (!ready.value) return null;
  const t = tab.value;
  return (
    <>
      <main class="root">
        <div class="views" key={t}>{t === 'home' ? <Today /> : <Progress />}</div>
        <div class="bottom">
          {update.value && <button type="button" class="mini upd" onClick={applyUpdate}><span><b>New version ready</b></span><b>Update</b></button>}
          <nav class="tabs ftabs"><Btn k="home" l="Today" /><button type="button" class="plusbtn" aria-label="Add food" onClick={() => { if (tab.value !== 'home') { day.value = keyOf(Date.now()); tab.value = 'home' } openAdd() }}><Icon n="plus" s={26} /></button><Btn k="prog" l="Progress" /></nav>
        </div>
      </main>
      <Layers /><Toast />
    </>
  );
}

syncTheme(() => settings.value.theme, 'lyew-theme');
boot().then(() => setTimeout(() => sweep().catch(() => {}), 4000)).catch(e => { console.error(e); ready.value = true; toast('Couldn’t open your data. Close the app and open it again.') });
render(<App />, document.getElementById('app')!);
playIntro(ready, 1, at => { if (settings.value.slice) play([slice], at.map(t => t - 190)) });

// Gece yarısını geçince açık kalan ekran yeni güne dönsün
let opened = keyOf(Date.now());
document.addEventListener('visibilitychange', () => { const k = keyOf(Date.now()); if (document.visibilityState === 'visible' && k !== opened) { if (day.value === opened) day.value = k; opened = k } });
effect(() => { if (entries.value.length === 1) navigator.storage?.persist?.().catch(() => {}) });
registerSw();
