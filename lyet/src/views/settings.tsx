import { useEffect } from 'preact/hooks';
import { persistent } from '../../../src/db';
import { toast } from '../../../src/nav';
import { ask, Page, Seg, Toggle } from '../../../src/ui';
import { UNITS } from '../course';
import { adopt, me } from '../pals';
import { cards, done, exportData, importData, setSettings, settings, wipe } from '../store';
import { forget, have, pull, pulling, scan, TOTAL } from '../voice';
import { openTest } from './start';

declare const __VERSION__: string;
let file: File | null = null; // iOS paylaşım penceresi dokunuşla aynı anda açılmalı
async function backup() {
  try {
    const d = new Date(), n = `lyet-yedek-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; file = new File([exportData(me.value ?? undefined)], n, { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4) }
    setSettings({ lastBackup: Date.now() }); toast('Yedek hazır');
  } catch (e: any) { if (e?.name !== 'AbortError') toast('Yedek alınamadı') }
}
export function SettingsView() {
  const s = settings.value, mb = Math.round(TOTAL / 1e6), n = have.value.size, all = UNITS.length, days = s.lastBackup ? Math.floor((Date.now() - s.lastBackup) / 864e5) : -1;
  useEffect(() => { scan() }, []);
  const restore = async (f?: File) => { if (!f) return; try { const r = await importData(await f.text()); adopt(r.me); toast(`${r.days} gün geri yüklendi`) } catch (e: any) { toast(e?.message ?? 'Yedek yüklenemedi') } };
  return (
    <Page>
      <div class="dhead"><h1>Ayarlar</h1></div>
      {!persistent && <p class="hint">Bu tarayıcı veri saklamaya izin vermiyor. Gizli sekmedeysen normal sekmede aç, yoksa ilerlemen kaybolur.</p>}
      <section class="block"><h3>Seviye</h3><button type="button" class="nrow" onClick={openTest}><span>Seviye testi<small>{s.level ? `Son sonuç: ünite ${s.level}, ${UNITS[s.level - 1].level}` : 'Kendine uygun üniteden başla'}</small></span><b>{s.level ? 'Yeniden' : 'Başla'}</b></button></section>
      <section class="block"><h3>Görünüm</h3><Seg label="Tema" value={s.theme} set={theme => setSettings({ theme })} items={[['auto', 'Otomatik'], ['light', 'Beyaz'], ['dark', 'Siyah']]} /></section>
      <section class="block"><h3>Ders</h3><Toggle label="Doğruda kendiliğinden geç" sub="Kelime sorularında Devam'a basmadan" on={s.auto} set={auto => setSettings({ auto })} /></section>
      <section class="block"><h3>Ses</h3>
        <Toggle label="Müzikle birlikte çal" sub="Açıkken müziğin durmaz, ama telefon sessizdeyken dersler duyulmaz" on={s.mix} set={mix => setSettings({ mix })} />
        <Toggle label="Doğru ve yanlış sesi" on={s.chime} set={chime => setSettings({ chime })} /><Toggle label="Açılış sesi" on={s.intro} set={intro => setSettings({ intro })} />
        <button type="button" class="nrow" onClick={() => { if (pulling.value) pulling.value = false; else if (n >= all) ask('Sesler silinsin mi?', `${mb} MB yer açılır. Gerektikçe yeniden iner.`, 'Sil', () => { forget().then(() => toast('Silindi')) }, 'Vazgeç'); else pull(UNITS.map(u => u.n), () => toast('İndirilemedi. İnternetini kontrol et.')) }}><span>İnternetsiz kullan<small>{pulling.value ? `${n}/${all} ünite indi` : n >= all ? 'Bütün sesler telefonunda' : `Bütün sesleri indir, ${mb} MB. ${n ? `${n} ünite hazır` : 'Açtıkların zaten kalır'}`}</small></span><b>{pulling.value ? 'Durdur' : n >= all ? 'Sil' : 'İndir'}</b></button></section>
      <section class="block"><h3>Yedek</h3><p class="hint">İlerlemen yalnızca bu telefonda. Ayda bir yedek al, telefon değiştirince geri yükle.{days >= 0 ? ` Son yedek ${days === 0 ? 'bugün' : `${days} gün önce`}.` : ''}</p>
        <div class="two"><button type="button" class="btn" onClick={backup}>Yedek al</button><label class="btn line">Geri yükle<input type="file" accept=".json,application/json" hidden onChange={e => { restore(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} /></label></div></section>
      <button type="button" class="link center" onClick={() => ask('Her şey silinsin mi?', `${done.value.size} günlük yol ve ${cards.value.size} kart silinir. Geri alınamaz.`, 'Hepsini sil', () => { wipe().then(() => toast('Silindi')) }, 'Vazgeç')}>Bütün verimi sil</button>
      <p class="credit">Lyet {__VERSION__}<br />Ses: Piper, Paola (CC0). Tekrar sistemi: FSRS (MIT). Konu sırası CILS ve Genova Üniversitesi programlarına göre. Yazı tipi: Mona Sans (OFL).</p>
    </Page>
  );
}
