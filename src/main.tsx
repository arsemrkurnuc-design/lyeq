import { effect } from '@preact/signals';
import { render } from 'preact';
import './style.css';
import { tab, toast, workoutOpen, type Tab } from './nav';
import { applyUpdate, playIntro, registerSw, syncTheme, update } from './shell';
import { boot, ready, settings, workouts } from './store';
import { clang, initTimers } from './timer';
import { Layers, Toast } from './ui';
import { Home } from './views/home';
import { Library } from './views/library';
import { Progress } from './views/progress';
import { MiniBar, WorkoutView } from './views/workout';

const TABS: [Tab, string][] = [['home', 'Workout'], ['lib', 'Exercises'], ['prog', 'Progress']];

function App() {
  if (!ready.value) return null;
  const t = tab.value, deep = workoutOpen.value;
  return (
    <>
      <main class={`root ${deep ? 'behind' : ''}`}>
        <div class="views" key={t}>{t === 'home' ? <Home /> : t === 'lib' ? <Library /> : <Progress />}</div>
        <div class="bottom">
          {update.value && !deep && <button type="button" class="mini upd" onClick={applyUpdate}><span><b>New version ready</b></span><b>Update</b></button>}
          <MiniBar />
          <nav class="tabs">{TABS.map(([k, l]) => <button type="button" key={k} aria-current={k === t ? 'page' : undefined} onClick={() => { if (k === t) document.querySelector('.tabview')?.scrollTo({ top: 0, behavior: 'smooth' }); tab.value = k }}>{l}</button>)}</nav>
        </div>
      </main>
      <WorkoutView /><Layers /><Toast />
    </>
  );
}

syncTheme(() => settings.value.theme, 'lyeq-theme');
initTimers();
boot().catch(e => { console.error(e); ready.value = true; toast('Couldn’t open your data. Close the app and open it again.') });
render(<App />, document.getElementById('app')!);
playIntro(ready, 3, clang);

// İlk kayıttan sonra tarayıcıdan verileri kalıcı tutmasını iste
effect(() => { if (workouts.value.length === 1) navigator.storage?.persist?.().catch(() => {}) });

registerSw(w => w?.postMessage('images'));
