import { useEffect, useRef, useState } from 'preact/hooks';
import { close, open } from '../../../src/nav';
import { Icon, IconBtn, Page } from '../../../src/ui';
import { num, plural, shrink, uid } from '../../../src/util';
import { kcal } from '../logic';
import { check, download, got, look, state, TOTAL, type Spot } from '../see';
import { foodOf, saveImage } from '../store';
import type { Entry, Meal } from '../types';
import { FoodRow, openSearch } from './add';
import { openPortion } from './portion';

const mb = (n: number) => Math.round(n / 1e6);
export function openPhoto(file: File, meal: Meal) {
  const id = open('page', () => <Photo file={file} meal={meal} done={() => close(id)} />);
}
type Res = { at?: Spot; ids: string[] } | 'busy' | 'none' | 'error';
function Photo({ file, meal, done }: { file: File; meal: Meal; done: () => void }) {
  const [src, setSrc] = useState(''), [bad, setBad] = useState(false), [res, setRes] = useState<Res>('busy'), [spot, setSpot] = useState<Spot>(), [all, setAll] = useState(false), [added, setAdded] = useState<Entry[]>([]);
  const im = useRef<HTMLImageElement>(null), run = useRef(0), pid = useRef(uid()), kept = useRef(false), st = state.value;
  useEffect(() => { check(); let on = true; Promise.all([shrink(file, 1400), shrink(file, 480)]).then(([u, s]) => { if (on) { small.current = s; setSrc(u) } }, () => on && setBad(true)); return () => { on = false; run.current++ } }, []);
  const see = async (s?: Spot) => {
    const me = ++run.current; setSpot(s); setRes('busy'); setAll(false);
    try { const r = await look(im.current!, s); if (me === run.current) setRes(r ? { at: s, ids: r.slice(0, 8).map(x => x.id) } : 'none') } catch (e) { if (me === run.current) { console.warn(e); setRes('error') } }
  };
  const [ok, setOk] = useState(false);
  useEffect(() => { if (ok && st === 'ready') see(spot) }, [ok, st]);
  /** Dokunulan yemeğin çevresini kare olarak al (görüntü kutuyu doldurur, kenarı taşabilir) */
  const tap = (e: MouseEvent) => {
    const i = im.current; if (!i || !ok || st !== 'ready') return;
    const b = i.getBoundingClientRect(), W = i.naturalWidth, H = i.naturalHeight, k = Math.max(b.width / W, b.height / H), s = Math.min(W, H) * .5;
    const c = (v: number, m: number) => Math.min(m - s / 2, Math.max(s / 2, v));
    see({ x: c((e.clientX - b.left - (b.width - W * k) / 2) / k, W), y: c((e.clientY - b.top - (b.height - H * k) / 2) / k, H), s });
  };
  const frame = () => { const i = im.current; if (!i || !spot) return undefined; const w = i.clientWidth, h = i.clientHeight, k = Math.max(w / i.naturalWidth, h / i.naturalHeight), z = spot.s * k; return { width: `${z}px`, height: `${z}px`, transform: `translate(${(w - i.naturalWidth * k) / 2 + spot.x * k - z / 2}px,${(h - i.naturalHeight * k) / 2 + spot.y * k - z / 2}px)` } };
  const small = useRef(''), onAdd = (e: Entry) => { if (!kept.current) { kept.current = true; saveImage(pid.current, small.current) } setAdded(a => [...a, e]) };
  const pick = (id: string) => openPortion(foodOf(id)!, { meal, photo: pid.current, onAdd }), find = () => openSearch(meal, { photo: pid.current, onAdd });
  const list = typeof res === 'object' ? res.ids : [], shown = list.slice(0, all ? 8 : 4);
  const type = <button type="button" class="btn ghost wide" onClick={find}><Icon n="search" s={20} />Search by name</button>;
  return (
    <Page title="Photo" foot={added.length > 0 ? <button type="button" class="btn wide" onClick={done}>Done, {num(added.reduce((a, e) => a + kcal(e), 0))} kcal</button> : undefined}>
      <div class={`snap ${spot ? 'sel' : ''}`} onClick={tap}>
        {src && <img ref={im} src={src} alt="Your photo" onLoad={() => setOk(true)} />}
        {spot && <><i class="spot" style={frame()} /><IconBtn n="x" label="Whole photo" onClick={e => { e.stopPropagation(); see() }} /></>}
        {ok && st === 'ready' && res === 'busy' && <span class="scan" />}
      </div>
      {bad ? <><h2 class="ph">Couldn’t open this photo</h2><p class="hint">Try another one, or search by name.</p>{type}</>
        : st === 'none' || st === 'failed' ? <>
          <h2 class="ph">{st === 'failed' ? 'The download stopped' : 'One download first'}</h2>
          <p class="hint">{st === 'failed' ? 'Check your connection. It carries on from where it left off.' : `Food is recognised on your phone, so your photos never leave it. That needs ${mb(TOTAL)} MB, only once. Better on Wi-Fi.`}</p>
          <button type="button" class="btn wide" onClick={() => download()}>{st === 'failed' ? 'Try again' : `Download ${mb(TOTAL)} MB`}</button>{type}
        </> : st === 'loading' ? <>
          <h2 class="ph">Downloading</h2><p class="hint">{mb(got.value)} of {mb(TOTAL)} MB. Keep the app open.</p><div class="prog"><u style={{ transform: `scaleX(${got.value / TOTAL})` }} /></div>{type}
        </> : res === 'none' ? <><h2 class="ph">I can’t see food here</h2><p class="hint">Tap the food in the photo, or search by name.</p>{type}</>
          : res === 'error' ? <><h2 class="ph">That didn’t work</h2><p class="hint">Your phone may be low on memory.</p><button type="button" class="btn wide" onClick={() => see(spot)}>Try again</button>{type}</>
            : <>
              <h2 class="ph">{res === 'busy' ? 'Looking…' : 'Is it one of these?'}</h2>
              <ul class="foods" key={spot ? `${spot.x},${spot.y}` : 'all'}>{res === 'busy' ? [0, 1, 2, 3].map(i => <li key={i} class="wait"><u /><u /></li>) : shown.map(id => <FoodRow key={id} f={foodOf(id)!} on={added.some(e => e.f === id)} onPick={() => pick(id)} />)}
                {list.length > 4 && !all && <li><button type="button" class="frow" onClick={() => setAll(true)}><span class="muted">More guesses</span><Icon n="down" s={20} /></button></li>}</ul>
              {type}
              <p class="hint tip2">{added.length ? `${plural(added.length, 'food')} added. ` : ''}More than one food on the plate? Tap each one in the photo.</p>
            </>}
    </Page>
  );
}

