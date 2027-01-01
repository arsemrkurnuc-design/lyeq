import { useEffect, useState } from 'preact/hooks';
import { toast } from '../../../src/nav';
import { ask, Icon, menu, prompt } from '../../../src/ui';
import { unit } from '../course';
import { fixCode, link, look, NetError, table, unlink, type Row } from '../net';
import { callMe, enter, invite, me, mine, pals, quit, refresh, state, words } from '../pals';
import { today } from '../store';
import { num } from '../util';

export function Pals() {
  const i = me.value; useEffect(() => { refresh() }, []);
  if (!i) return <Join />;
  const rows = table([...pals.value.filter(p => p.uid !== i.uid), { uid: i.uid, name: i.name, code: i.code, t: 0, me: true, ...mine() }], today.value), alone = rows.length === 1, best = [...rows].sort((a, b) => b.before - a.before)[0];
  const url = `${location.origin}${location.pathname}?e=${i.code}`, text = `Lyet'te İtalyanca çalışıyorum, gel yarışalım. Kodum: ${i.code}`;
  const send = async () => { try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Kopyalandı') } } catch (e: any) { if (e?.name !== 'AbortError') toast(`Kodun: ${i.code}`) } };
  const row = (r: Row) => menu(r.name, r.me ? [{ label: 'Adımı değiştir', run: () => prompt('Adın', i.name, v => { const n = v.slice(0, 20).trim(); if (n && n !== i.name) callMe(n).catch(e => toast(words(e))) }, { ok: 'Kaydet' }) }, { label: 'Listeden çık', sub: 'Adın ve puanın sunucudan silinir', danger: true, run: () => quit().catch(e => toast(words(e))) }]
    : [{ label: 'Arkadaşlıktan çıkar', danger: true, run: () => ask(`${r.name} çıkarılsın mı?`, 'İkiniz de birbirinizin listesinden silinirsiniz.', 'Çıkar', () => unlink(i, r.uid).then(() => { pals.value = pals.value.filter(p => p.uid !== r.uid); refresh() }, e => toast(words(e)))) }], r.me ? 'Sen' : `Gün ${r.day}, ${unit(Math.min(60, Math.ceil(r.day / 6))).level}`);
  return (
    <div class="scroll tabview">
      <header class="big-head"><h1>Arkadaşlar<small>Bu hafta, pazartesi sıfırlanır</small></h1></header>
      {state.value === 'offline' && <p class="hint">Şu an bağlanamadım, son bildiğim hâli bu. <button type="button" class="tolink" onClick={refresh}>Yenile</button></p>}
      {state.value === 'lost' && <p class="hint">Bu telefondaki kaydın artık geçerli değil. <button type="button" class="tolink" onClick={() => quit(true)}>Yeniden katıl</button></p>}
      <ol class="board">{rows.map(r => <li key={r.uid} class={r.me ? 'me' : ''}><button type="button" onClick={() => row(r)}><i>{r.place}</i><span><b>{r.name}</b><small>{r.streak > 1 ? `${r.streak} gün seri, ` : ''}gün {r.day}</small></span><em>{num(r.now)}</em></button></li>)}</ol>
      {alone ? <p class="hint">Henüz arkadaşın yok. Kodunu yolla ya da onun kodunu gir.</p> : best.before > 0 && <p class="hint tiny">Geçen haftanın birincisi: {best.me ? 'sen' : best.name}, {num(best.before)} puan.</p>}
      <section class="block"><div class="mycode"><span><small>Senin kodun</small><b>{i.code}</b></span><button type="button" class="btn" onClick={send}><Icon n="share" s={18} />Yolla</button></div><AddPal /></section>
    </div>
  );
}
function AddPal() {
  const [s, set] = useState(fixCode(invite.value)), [busy, setBusy] = useState(false), i = me.value!;
  const add = async () => {
    if (s.length < 6 || busy) return; if (s === i.code) { toast('Bu senin kodun'); return } setBusy(true);
    try { const p = await look(i, s); ask(`${p.name} eklensin mi?`, 'Birbirinizin adını, haftalık puanını, serisini ve gününü görürsünüz.', 'Ekle', async () => { try { await link(i, p.uid, s); invite.value = ''; set(''); toast(`${p.name} eklendi`); refresh() } catch (e) { toast(words(e)) } }, 'Vazgeç') } catch (e) { toast(e instanceof NetError ? words(e) : 'Olmadı') } finally { setBusy(false) }
  };
  return <form class="addpal" onSubmit={e => { e.preventDefault(); add() }}><input class="field" value={s} placeholder="Arkadaşının kodu" aria-label="Arkadaşının kodu" autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellcheck={false} maxLength={8} enterKeyHint="done" onInput={e => { const v = fixCode(e.currentTarget.value); set(v); e.currentTarget.value = v }} /><button type="submit" class="btn" disabled={s.length < 6 || busy}>Ekle</button></form>;
}
function Join() {
  const [n, set] = useState(''), [busy, setBusy] = useState(false), ok = n.trim().length > 0;
  const go = async () => { if (!ok || busy) return; setBusy(true); try { await enter(n.trim().slice(0, 20)) } catch (e) { toast(words(e)) } finally { setBusy(false) } };
  return (
    <div class="scroll tabview"><header class="big-head"><h1>Arkadaşlar</h1></header><p class="rule">Arkadaşlarını kodla ekle, haftalık puanda yarışın. Her pazartesi sıfırdan başlar.</p>
      <form onSubmit={e => { e.preventDefault(); go() }}><input class="field joinf" value={n} placeholder="Adın" aria-label="Adın" maxLength={20} autoComplete="given-name" enterKeyHint="done" onInput={e => set(e.currentTarget.value)} /><button type="submit" class="btn wide" disabled={!ok || busy}>{busy ? 'Bir saniye' : 'Katıl'}</button></form>
      <p class="hint">Yalnızca eklediğin kişiler adını, puanını, serini ve hangi günde olduğunu görür. Derslerin telefonunda kalır, istediğin an çıkabilirsin.</p></div>
  );
}
