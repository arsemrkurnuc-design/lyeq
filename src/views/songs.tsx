import { useEffect, useRef, useState } from 'preact/hooks';
import * as db from '../db';
import { close, open, toast } from '../nav';
import { workouts } from '../store';
import type { Song, Workout } from '../types';
import { Icon, IconBtn, Sheet, viewImage } from '../ui';
import { shrink, uid } from '../util';

type Hit = Omit<Song, 'id'>;

/** Apple arada bir rastgele 403 döner: kısa beklemelerle iki kez daha dene */
async function appleJson(url: string, signal?: AbortSignal): Promise<any> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { signal }); if (r.ok) return r.json();
    if (i === 2) throw new Error(`${r.status}`);
    await new Promise(ok => setTimeout(ok, 350 * (i + 1))); signal?.throwIfAborted();
  }
}
/** Apple'ın açık arama servisi: anahtar istemez, yalnızca aranan metni gönderir */
export async function searchSongs(q: string, signal: AbortSignal): Promise<Hit[]> {
  // media=music yazılırsa Apple, iPhone'dan gelen isteği musics:// adresine yönlendirir ve arama bozulur
  const url = `https://itunes.apple.com/search?media=all&entity=song&limit=12&country=TR&term=${encodeURIComponent(q)}`;
  let d: any;
  try { d = await appleJson(url, signal) }
  catch (e) { if (signal.aborted) throw e; d = await jsonp(url, signal) }
  const seen = new Set<string>();
  return (d.results ?? []).filter((r: any) => r.trackName).map((r: any): Hit => ({ title: r.trackName, artist: r.artistName ?? '', art: r.artworkUrl100?.replace('100x100', '200x200'), url: r.trackViewUrl }))
    .filter((h: Hit) => { const k = `${h.title}|${h.artist}`.toLowerCase(); return seen.has(k) ? false : (seen.add(k), true) }).slice(0, 8);
}
function jsonp(url: string, signal: AbortSignal): Promise<any> {
  return new Promise((ok, no) => {
    const cb = `lyeq_${uid()}`, s = document.createElement('script');
    const end = () => { clearTimeout(t); delete (window as any)[cb]; s.remove() };
    const t = setTimeout(() => { end(); no(new Error('timeout')) }, 6000);
    (window as any)[cb] = (d: any) => { end(); ok(d) };
    s.onerror = () => { end(); no(new Error('network')) };
    signal.addEventListener('abort', () => { end(); no(new Error('aborted')) });
    s.src = `${url}&callback=${cb}`; document.head.append(s);
  });
}
const LINK = /https?:\/\/(open\.spotify\.com|spotify\.link|music\.apple\.com|music\.youtube\.com|(?:www\.)?youtube\.com|youtu\.be)\/\S+/i;
/** Yapıştırılan bağlantıyı şarkı adına çevir */
export async function fromLink(url: string): Promise<Hit> {
  const u = new URL(url), host = u.hostname;
  const site = host.includes('spotify') ? 'Spotify' : host.includes('apple') ? 'Apple Music' : 'YouTube';
  const o = site === 'Spotify' ? 'https://open.spotify.com/oembed?url=' : site === 'YouTube' ? 'https://www.youtube.com/oembed?format=json&url=' : '';
  try {
    if (site === 'Apple Music') {
      const id = u.searchParams.get('i') ?? u.pathname.match(/\/song\/.*?(\d+)$/)?.[1];
      if (id) { const r = (await appleJson(`https://itunes.apple.com/lookup?country=TR&id=${id}`)).results?.[0]; if (r) return { title: r.trackName, artist: r.artistName, art: r.artworkUrl100, url } }
    } else if (o) {
      const r = await fetch(o + encodeURIComponent(url)); if (r.ok) { const d = await r.json(); if (d.title) return { title: d.title, artist: d.author_name ?? (/\/playlist\//.test(url) ? 'Spotify playlist' : /\/album\//.test(url) ? 'Spotify album' : 'Spotify'), art: d.thumbnail_url, url } }
    }
  } catch { /* çevrimdışı: bağlantıyı olduğu gibi sakla */ }
  return { title: `${site} link`, artist: u.pathname.split('/').filter(Boolean).slice(0, 2).join('/').slice(0, 40), url };
}
/** "Sanatçı - Şarkı" satırı */
export const fromText = (l: string): Hit => { const m = l.trim().replace(/^\d+[.)]\s*/, '').split(/\s+[-–—]\s+/); return m.length > 1 ? { artist: m[0], title: m.slice(1).join(' - ') } : { title: m[0], artist: '' } };

const Art = ({ s, size = 48 }: { s: Hit; size?: number }) => {
  const [bad, setBad] = useState(false);
  return <span class="art" style={{ width: `${size}px`, height: `${size}px` }}>{s.art && !bad ? <img src={s.art} alt="" loading="lazy" onError={() => setBad(true)} /> : <Icon n="note" s={20} />}</span>;
};
export const SongRow = ({ s, right, onClick }: { s: Hit; right?: any; onClick?: () => void }) => (
  <li>{onClick ? <button type="button" class="song" onClick={onClick}><Art s={s} /><span><b>{s.title}</b><small>{s.artist}</small></span></button>
    : s.url ? <a class="song" href={s.url} target="_blank" rel="noopener noreferrer"><Art s={s} /><span><b>{s.title}</b><small>{s.artist}</small></span></a>
      : <div class="song"><Art s={s} /><span><b>{s.title}</b><small>{s.artist}</small></span></div>}{right}</li>
);

export function Shots({ ids, remove }: { ids: string[]; remove?: (id: string) => void }) {
  const [m, setM] = useState<Record<string, string>>({});
  useEffect(() => { ids.forEach(i => { if (!m[i]) db.get<string>('images', i).then(v => v && setM(o => ({ ...o, [i]: v }))).catch(() => {}) }) }, [ids.join()]);
  return ids.length ? <div class="shots">{ids.map(i => <button type="button" key={i} aria-label="Open screenshot" onClick={() => m[i] && viewImage(m[i], remove && (() => remove(i)))}>{m[i] && <img src={m[i]} alt="" />}</button>)}</div> : null;
}

export function Songs({ w, mut, ro }: { w: Workout; mut: (f: (w: Workout) => void) => void; ro?: boolean }) {
  if (ro && !w.songs.length && !w.shots.length) return null;
  const add = () => {
    const id = open('tall', () => <AddSongs close={() => close(id)} have={w.songs} add={h => mut(x => { x.songs.push(...h.map(s => ({ ...s, id: uid() }))) })} addShot={k => mut(x => { x.shots.push(k) })} />);
  };
  const drop = (s: Song) => { const i = w.songs.findIndex(x => x.id === s.id); mut(x => { x.songs = x.songs.filter(y => y.id !== s.id) }); toast('Song removed', () => mut(x => { x.songs.splice(i, 0, s) })) };
  return (
    <section class="block"><h3>Songs</h3>
      <ul class="songs">{w.songs.map(s => <SongRow key={s.id} s={s} right={!ro && <IconBtn n="x" label={`Remove ${s.title}`} onClick={() => drop(s)} />} />)}</ul>
      <Shots ids={w.shots} remove={ro ? undefined : i => mut(x => { x.shots = x.shots.filter(y => y !== i) })} />
      {!ro && <button type="button" class="btn wide line" onClick={add}><Icon n="note" s={20} />Add songs</button>}
    </section>
  );
}

function AddSongs({ add, addShot, have, close }: { add: (h: Hit[]) => void; addShot: (k: string) => void; have: Song[]; close: () => void }) {
  const [q, setQ] = useState(''), [hits, setHits] = useState<Hit[]>([]), [st, setSt] = useState<'' | 'wait' | 'none' | 'off'>(''), [n, setN] = useState(0), ref = useRef<HTMLTextAreaElement>(null);
  const [recent] = useState(() => {
    const seen = new Set(have.map(s => (s.title + s.artist).toLowerCase())), out: Song[] = [];
    for (const w of workouts.value) for (const s of w.songs) { const k = (s.title + s.artist).toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(s) } if (out.length >= 15) return out }
    return out;
  });
  const lines = q.split('\n').map(l => l.trim()).filter(Boolean), multi = lines.length > 1 || LINK.test(q);
  useEffect(() => { const t = setTimeout(() => ref.current?.focus({ preventScroll: true }), 60); return () => clearTimeout(t) }, []);
  useEffect(() => {
    setHits([]); if (multi || q.trim().length < 2) { setSt(''); return }
    const c = new AbortController(); setSt('wait');
    const t = setTimeout(() => searchSongs(q.trim(), c.signal).then(h => { if (!c.signal.aborted) { setHits(h); setSt(h.length ? '' : 'none') } }).catch(() => { if (!c.signal.aborted) setSt('off') }), 320);
    return () => { clearTimeout(t); c.abort() };
  }, [q]);
  const push = (h: Hit[]) => { add(h.map(({ title, artist, art, url }) => ({ title, artist, art, url }))); setN(x => x + h.length); setQ(''); ref.current?.focus() };
  const bulk = async () => { setSt('wait'); const r = await Promise.all(lines.map(l => { const u = l.match(LINK)?.[0]; return u ? fromLink(u) : fromText(l) })); push(r) };
  const shot = async (files: FileList | null) => {
    for (const f of [...(files ?? [])]) try { const k = uid(); await db.put('images', k, await shrink(f, 1400)); addShot(k); setN(x => x + 1) } catch { toast('Couldn’t add this image') }
  };
  return (
    <Sheet title={<span class="row-head">Add songs<button type="button" class="btn sm" onClick={close}>{n ? 'Done' : 'Close'}</button></span>}>
      <label class="search area"><Icon n="search" s={20} /><textarea ref={ref} rows={Math.min(5, Math.max(1, q.split('\n').length))} value={q} placeholder="Search a song or paste a link" aria-label="Search a song or paste a link" autocomplete="off" autocorrect="off" spellcheck={false}
        onInput={e => setQ(e.currentTarget.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !multi) { e.preventDefault(); if (hits[0]) push([hits[0]]); else if (q.trim()) push([fromText(q)]) } }} /></label>
      {multi ? <button type="button" class="btn wide" disabled={st === 'wait'} onClick={bulk}>{st === 'wait' ? 'Adding…' : `Add ${lines.length} ${lines.length === 1 ? 'song' : 'songs'}`}</button> : <>
        {st === 'off' && <p class="hint">Search isn’t responding right now. You can add what you typed as it is.</p>}
        {st === 'none' && <p class="hint">No results. You can add what you typed as it is.</p>}
        <ul class="songs">{hits.map((h, i) => <SongRow key={i} s={h} onClick={() => push([h])} right={<span class="plus"><Icon n="plus" s={20} /></span>} />)}
          {q.trim().length > 1 && st !== 'wait' && <SongRow s={fromText(q)} onClick={() => push([fromText(q)])} right={<span class="plus"><Icon n="plus" s={20} /></span>} />}</ul>
        {!q && n > 0 && <p class="hint">{n} added. Keep going if you like.</p>}
        {!q && recent.length > 0 && <section class="lgroup"><h3>From past workouts</h3><ul class="songs">{recent.map(s => <SongRow key={s.id} s={s} onClick={() => push([s])} right={<span class="plus"><Icon n="plus" s={20} /></span>} />)}</ul></section>}
        {!q && <><label class="btn wide line"><Icon n="image" s={20} />Add a screenshot<input type="file" accept="image/*" multiple hidden onChange={e => { shot(e.currentTarget.files); e.currentTarget.value = '' }} /></label>
          <p class="hint">In Spotify, use Share › Copy link on a song or playlist and paste it here. You can paste several lines at once.</p></>}
      </>}
    </Sheet>
  );
}
