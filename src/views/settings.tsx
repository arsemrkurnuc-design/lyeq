import { persistent } from '../db';
import { open, toast } from '../nav';
import { exportData, importData, setSettings, settings, wipe, workouts } from '../store';
import { ask, Page, Seg, Stepper, Toggle } from '../ui';
import { ago, clock } from '../util';

declare const __VERSION__: string;
export const openSettings = () => open('page', () => <SettingsView />);

let ready: File | null = null; // iOS paylaşım penceresi dokunuşla aynı anda açılmalı
async function backup() {
  try {
    if (!ready) {
      const d = new Date(), n = `lyeq-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
      ready = new File([await exportData()], n, { type: 'application/json' });
    }
    const f = ready, cl = (window as any).claude;
    if (window.top !== window && cl?.use) {
      const d = await cl.use('downloads'); if (!d) throw new Error('no download');
      await d.save({ filename: f.name, data: await f.text() }); ready = null; setSettings({ lastBackup: Date.now() }); toast('Backup ready'); return;
    }
    const touch = matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4) }
    ready = null; setSettings({ lastBackup: Date.now() }); toast('Backup ready');
  } catch (e: any) {
    if (e?.name === 'AbortError') { ready = null; return }
    if (e?.name === 'NotAllowedError') { toast('Backup prepared, tap once more'); return }
    ready = null; toast('Backup failed');
  }
}
function SettingsView() {
  const s = settings.value;
  const restore = async (f?: File) => { if (!f) return; try { toast(`${await importData(await f.text())} workouts restored`) } catch (e: any) { toast(e?.message ?? 'Couldn’t restore the backup') } };
  return (
    <Page>
      <div class="dhead"><h1>Settings</h1></div>
      {!persistent && <p class="hint">This browser won’t let the app save data. If you’re in a private tab, open it in a normal one or your workouts will be lost.</p>}
      <section class="block"><h3>Appearance</h3><Seg label="Theme" value={s.theme} set={theme => setSettings({ theme })} items={[['auto', 'Auto'], ['light', 'White'], ['dark', 'Black']]} /></section>
      <section class="block"><h3>Timer</h3>
        <Toggle label="Start rest after each set" on={s.autoRest} set={autoRest => setSettings({ autoRest })} />
        <Stepper label="Default rest" value={s.rest} text={clock(s.rest)} min={15} max={600} step={15} set={rest => setSettings({ rest })} />
        <Toggle label="Keep screen on during workouts" sub="If the phone locks, the countdown keeps going but can’t alert you" on={s.awake} set={awake => setSettings({ awake })} />
        <Toggle label="Beep when rest ends" sub="Plays over your music without stopping it. Silent mode mutes it." on={s.sound} set={sound => setSettings({ sound })} />
      </section>
      <section class="block"><h3>Sound</h3>
        <Toggle label="Plates clang" sub="When the app opens and when you start a workout. Mixes with your music." on={s.clang} set={clang => setSettings({ clang })} />
      </section>
      <section class="block"><h3>Backup</h3><p class="hint">Your workouts live only on this phone. Back up once a month, and restore if you change phones.{s.lastBackup ? ` Last backup ${ago(s.lastBackup)}.` : ''}</p>
        <div class="two"><button type="button" class="btn" onClick={backup}>Back up</button><label class="btn line">Restore<input type="file" accept=".json,application/json" hidden onChange={e => { restore(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} /></label></div>
      </section>
      <button type="button" class="link center" onClick={() => ask('Delete everything?', `This deletes ${workouts.value.length} workouts, your templates and your own exercises. It can’t be undone.`, 'Delete all', () => { wipe().then(() => toast('Deleted')) })}>Delete all data</button>
      <p class="credit">Lyeq {__VERSION__}<br />Photos: Free Exercise DB (public domain). Sounds: Kenney (CC0). Typeface: Mona Sans (OFL).</p>
    </Page>
  );
}
