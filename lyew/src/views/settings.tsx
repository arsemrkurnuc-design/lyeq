import { useEffect } from 'preact/hooks';
import { persistent } from '../../../src/db';
import { toast } from '../../../src/nav';
import { ask, Page, Seg, Toggle } from '../../../src/ui';
import { ago, num } from '../../../src/util';
import { check, download, forget, got, state, TOTAL } from '../see';
import { entries, exportData, importData, setSettings, settings, wipe } from '../store';
import { openGoal } from './goal';

declare const __VERSION__: string;
let ready: File | null = null; // iOS paylaşım penceresi dokunuşla aynı anda açılmalı
async function backup() {
  try {
    if (!ready) { const d = new Date(), n = `lyew-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; ready = new File([await exportData()], n, { type: 'application/json' }) }
    const f = ready;
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4) }
    ready = null; setSettings({ lastBackup: Date.now() }); toast('Backup ready');
  } catch (e: any) {
    if (e?.name === 'AbortError') { ready = null; return }
    if (e?.name === 'NotAllowedError') { toast('Backup prepared, tap once more'); return }
    ready = null; toast('Backup failed');
  }
}
export function SettingsView() {
  const s = settings.value, st = state.value, mb = Math.round(TOTAL / 1e6);
  useEffect(() => { check() }, []);
  const restore = async (f?: File) => { if (!f) return; try { toast(`${await importData(await f.text())} foods restored`) } catch (e: any) { toast(e?.message ?? 'Couldn’t restore the backup') } };
  return (
    <Page>
      <div class="dhead"><h1>Settings</h1></div>
      {!persistent && <p class="hint">This browser won’t let the app save data. If you’re in a private tab, open it in a normal one or what you log will be lost.</p>}
      <section class="block"><h3>Daily goal</h3><button type="button" class="nrow" onClick={openGoal}><span>{s.goal ? `${num(s.goal[0])} kcal` : 'Not set'}{s.goal && <small>{s.goal[1]} g protein, {s.goal[2]} g carbs, {s.goal[3]} g fat</small>}</span><b>{s.goal ? 'Change' : 'Set'}</b></button></section>
      <section class="block"><h3>Appearance</h3><Seg label="Theme" value={s.theme} set={theme => setSettings({ theme })} items={[['auto', 'Auto'], ['light', 'White'], ['dark', 'Black']]} /></section>
      <section class="block"><h3>Photos</h3>
        <button type="button" class="nrow" disabled={st === 'loading' || st === 'unknown'} onClick={() => (st === 'ready' ? ask('Remove it?', `Frees about ${mb} MB. You can download it again any time.`, 'Remove', () => { forget().then(() => toast('Removed')) }) : download())}><span>Food recognition<small>{st === 'ready' ? 'On your phone, works offline' : st === 'loading' ? `${Math.round(got.value / 1e6)} of ${mb} MB` : `${mb} MB, only once. Photos stay on your phone`}</small></span><b>{st === 'ready' ? 'Remove' : st === 'loading' ? '' : 'Download'}</b></button></section>
      <section class="block"><h3>Sound</h3><Toggle label="Apple slice" sub="When the app opens. Mixes with your music." on={s.slice} set={slice => setSettings({ slice })} /></section>
      <section class="block"><h3>Backup</h3><p class="hint">What you log lives only on this phone. Back up once a month, and restore if you change phones.{s.lastBackup ? ` Last backup ${ago(s.lastBackup)}.` : ''}</p>
        <div class="two"><button type="button" class="btn" onClick={backup}>Back up</button><label class="btn line">Restore<input type="file" accept=".json,application/json" hidden onChange={e => { restore(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} /></label></div></section>
      <button type="button" class="link center" onClick={() => ask('Delete everything?', `This deletes ${num(entries.value.length)} logged foods, your weights, your goal and your own foods. It can’t be undone.`, 'Delete all', () => { wipe().then(() => toast('Deleted')) })}>Delete all data</button>
      <p class="credit">Lyew {__VERSION__}<br />Nutrition: USDA FoodData Central (public domain); dishes are estimated from typical recipes. Recognition: SigLIP 2 (Apache 2.0), ONNX Runtime (MIT), tuned with TurkishFoods-25 (Apache 2.0). Sound: Kenney (CC0). Typeface: Mona Sans (OFL).</p>
    </Page>
  );
}
