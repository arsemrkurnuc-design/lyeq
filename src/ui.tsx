import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ATLAS, PORTRAIT } from './data';
import { back, close, layers, open, toastS, toast, type Layer } from './nav';
import type { Exercise } from './types';

const P: Record<string, string> = {
  back: 'M15 5l-7 7 7 7', down: 'M5 9l7 7 7-7', up: 'M5 15l7-7 7 7', right: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', dots: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16.2 16.2L20.5 20.5', tune: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.8a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4zM9 13.8a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4z',
  note: 'M9 17.5a2.5 2 0 11-5 0 2.5 2 0 015 0zM20 15.5a2.5 2 0 11-5 0 2.5 2 0 015 0zM9 17.5V6l11-2v11.5', image: 'M4 5.5h16v13H4zM4 15.5l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.5h.01',
  grip: 'M5 9h14M5 15h14', del: 'M9 6h11v12H9l-6-6zM12.5 9.5l5 5M17.5 9.5l-5 5', play: 'M8 5.5v13l10.5-6.5z', share: 'M12 15V4M8 7.5L12 3.5l4 4M6 11H5v9h14v-9h-1',
};
export const Icon = ({ n, s = 22 }: { n: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={n === 'play' ? 'currentColor' : 'none'} stroke="currentColor" stroke-width={n === 'dots' ? 2.6 : 1.8} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
);
export const IconBtn = ({ n, label, onClick, cls = '' }: { n: string; label: string; onClick: (e: MouseEvent) => void; cls?: string }) =>
  <button type="button" class={`ib ${cls}`} aria-label={label} onClick={onClick}><Icon n={n} /></button>;

export function Thumb({ ex, size = 56 }: { ex: Exercise; size?: number }) {
  if (ex.photo) return <span class="th" style={{ width: `${size}px`, height: `${size}px`, backgroundImage: `url(${ex.photo})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />;
  if (ex.thumb == null) return <span class="th mono" style={{ width: `${size}px`, height: `${size}px` }}>{ex.name.slice(0, 1).toUpperCase()}</span>;
  const { cols, rows } = ATLAS, x = ex.thumb % cols, y = Math.floor(ex.thumb / cols);
  return <span class="th atlas" style={{ width: `${size}px`, height: `${size}px`, backgroundSize: `${cols * 100}% ${rows * 100}%`, backgroundPosition: `${x / (cols - 1) * 100}% ${y / (rows - 1) * 100}%` }} />;
}
export const photoUrl = (ex: Exercise) => (ex.photo ? ex.photo : ex.thumb == null ? '' : `img/${ex.id}.webp`);

/** İki kareli fotoğraf: başlangıç ↔ bitiş arasında yumuşak geçiş */
export function Motion({ ex }: { ex: Exercise }) {
  const [ok, setOk] = useState(false), [play, setPlay] = useState(true), [err, setErr] = useState(false);
  const src = photoUrl(ex);
  if (!src || err) return <div class="motion empty"><Thumb ex={ex} size={120} /></div>;
  if (ex.photo) return <div class="motion"><img class="solo" src={src} alt={ex.name} /></div>;
  return (
    <button type="button" class={`motion ${PORTRAIT.has(ex.id) ? 'tall' : ''} ${ok ? 'ok' : ''} ${play ? 'play' : ''}`} onClick={() => setPlay(!play)} aria-label={`${ex.name} photo, ${play ? 'pause' : 'play'}`}>
      <img src={src} alt="" onLoad={() => setOk(true)} onError={() => setErr(true)} draggable={false} />
      <img src={src} alt="" class="b" draggable={false} />
    </button>
  );
}

// —— Katmanlar ——
function LayerView({ l }: { l: Layer }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (l.kind === 'page' || l.kind === 'over') return;
    const el = ref.current!, body = el.querySelector('.sh-body') as HTMLElement;
    let y0 = 0, x0 = 0, t0 = 0, dy = 0, on: null | boolean = null;
    const down = (e: TouchEvent) => { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = e.timeStamp; dy = 0; on = (e.target as Element).closest('input,textarea,[data-nodrag]') ? false : null };
    const move = (e: TouchEvent) => {
      if (on === false) return;
      dy = e.touches[0].clientY - y0;
      if (on === null) {
        const dx = Math.abs(e.touches[0].clientX - x0);
        if (Math.abs(dy) < 6 && dx < 6) return;
        on = dy > 0 && dy > dx && (!body.contains(e.target as Node) || body.scrollTop <= 0);
        if (!on) return;
        y0 = e.touches[0].clientY; dy = 0; el.style.transition = 'none';
      }
      if (e.cancelable) e.preventDefault();
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
    };
    const up = (e: TouchEvent) => {
      if (on !== true) return;
      on = false; el.style.transition = '';
      if (dy > el.offsetHeight * .35 || (dy > 40 && dy / Math.max(1, e.timeStamp - t0) > .5)) close(l.id);
      else el.style.transform = '';
    };
    el.addEventListener('touchstart', down, { passive: true }); el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    return () => { el.removeEventListener('touchstart', down); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', up); el.removeEventListener('touchcancel', up) };
  }, []);
  useLayoutEffect(() => { if (l.closing && ref.current) ref.current.style.transform = '' }, [l.closing]);
  if (l.kind === 'page' || l.kind === 'over') return <div class={`${l.kind} ${l.closing ? 'out' : ''}`}>{l.view()}</div>;
  return (
    <div class={`wrap ${l.closing ? 'out' : ''}`}>
      <div class="scrim" onClick={() => close(l.id)} />
      <div class={`sheet ${l.kind}`} ref={ref} role="dialog" aria-modal="true"><i class="grab" />{l.view()}</div>
    </div>
  );
}
export const Layers = () => <>{layers.value.map(l => <LayerView key={l.id} l={l} />)}</>;

export const Sheet = ({ title, sub, children, foot }: { title?: ComponentChildren; sub?: ComponentChildren; children?: ComponentChildren; foot?: ComponentChildren }) => (
  <>
    {title && <header class="sh-head"><h2>{title}</h2>{sub && <p>{sub}</p>}</header>}
    <div class="sh-body">{children}</div>
    {foot && <footer class="sh-foot">{foot}</footer>}
  </>
);
export const Page = ({ title, right, children, foot, bare }: { title?: ComponentChildren; right?: ComponentChildren; children: ComponentChildren; foot?: ComponentChildren; bare?: boolean }) => {
  const [sc, setSc] = useState(false);
  return (
    <>
      <header class={`bar ${sc ? 'lined' : ''} ${bare ? 'bare' : ''}`}><IconBtn n="back" label="Back" onClick={back} /><strong>{title}</strong><span class="r">{right}</span></header>
      <div class="scroll" onScroll={e => setSc((e.currentTarget as HTMLElement).scrollTop > 4)}>{children}</div>
      {foot && <footer class="foot">{foot}</footer>}
    </>
  );
};

export interface MenuItem { label: string; sub?: string; danger?: boolean; on?: boolean; run: () => void }
export function menu(title: string | null, items: MenuItem[], sub?: string) {
  const id = open('sheet', () => (
    <Sheet title={title} sub={sub}>
      <ul class="menu">{items.map(m => <li key={m.label}><button type="button" class={m.danger ? 'danger' : ''} onClick={() => { close(id); m.run() }}><span>{m.label}{m.sub && <small>{m.sub}</small>}</span>{m.on && <Icon n="check" />}</button></li>)}</ul>
    </Sheet>
  ));
}
export function ask(title: string, text: string, yes: string, run: () => void, no = 'Cancel') {
  const id = open('sheet', () => (
    <Sheet title={title} sub={text} foot={<><button type="button" class="btn ghost" onClick={() => close(id)}>{no}</button><button type="button" class="btn" onClick={() => { close(id); run() }}>{yes}</button></>} />
  ));
}
export function prompt(title: string, value: string, save: (v: string) => void, o: { area?: boolean; ph?: string; ok?: string } = {}) {
  const id = open('tall', () => <PromptView {...{ title, value, save, o }} close={() => close(id)} />);
}
function PromptView({ title, value, save, o, close }: any) {
  const [v, setV] = useState<string>(value), ref = useRef<any>(null);
  useEffect(() => { const t = setTimeout(() => ref.current?.focus({ preventScroll: true }), 60); return () => clearTimeout(t) }, []);
  const go = () => { save(v.trim()); close() };
  return (
    <Sheet title={<span class="row-head">{title}<button type="button" class="btn sm" onClick={go}>{o.ok ?? 'Save'}</button></span>}>
      {o.area
        ? <textarea ref={ref} class="field" rows={7} value={v} placeholder={o.ph} onInput={e => setV(e.currentTarget.value)} />
        : <input ref={ref} class="field" value={v} placeholder={o.ph} maxLength={60} enterKeyHint="done" onInput={e => setV(e.currentTarget.value)} onKeyDown={e => e.key === 'Enter' && go()} />}
    </Sheet>
  );
}

export const Toast = () => {
  const t = toastS.value;
  return <div class="toasts" aria-live="polite">{t && <div class="toast" key={t.id}><span>{t.text}</span>{t.undo && <button type="button" onClick={() => { t.undo!(); toastS.value = null }}>Undo</button>}</div>}</div>;
};

export function Stepper({ label, value, text, set, min = 0, max = 999, step = 1 }: { label: string; value: number; text?: string; set: (n: number) => void; min?: number; max?: number; step?: number }) {
  const c = (n: number) => set(Math.min(max, Math.max(min, n)));
  return (
    <div class="stepper"><span>{label}</span>
      <div><button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => c(value - step)}><Icon n="minus" s={18} /></button><b>{text ?? value}</b><button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => c(value + step)}><Icon n="plus" s={18} /></button></div>
    </div>
  );
}
export const Toggle = ({ label, sub, on, set }: { label: string; sub?: string; on: boolean; set: (v: boolean) => void }) => (
  <button type="button" class="toggle" role="switch" aria-checked={on} onClick={() => set(!on)}><span>{label}{sub && <small>{sub}</small>}</span><i /></button>
);
export const Seg = <T extends string,>({ value, set, items, label }: { value: T; set: (v: T) => void; items: [T, string][]; label: string }) => (
  <div class="seg" role="radiogroup" aria-label={label}>{items.map(([k, t]) => <button type="button" role="radio" aria-checked={k === value} key={k} onClick={() => set(k)}>{t}</button>)}</div>
);

/** Tutamaçtan sürükleyerek sıralama */
export function reorder<T extends { id: string }>(items: T[], label: (t: T) => ComponentChildren, save: (t: T[]) => void) {
  open('tall', () => <ReorderView items={items} label={label as any} save={save as any} />);
}
function ReorderView({ items, label, save }: { items: { id: string }[]; label: (t: any) => ComponentChildren; save: (t: any[]) => void }) {
  const [l, setL] = useState(items), [d, setD] = useState<{ i: number; dy: number } | null>(null);
  const cur = useRef(l), drag = useRef<{ i: number; y: number } | null>(null), H = 64;
  const upd = (n: typeof l) => { cur.current = n; setL(n) };
  const move = (i: number, j: number) => { const n = [...cur.current]; const [x] = n.splice(i, 1); n.splice(j, 0, x); upd(n) };
  const props = (i: number): Record<string, any> => ({
    onPointerDown: (e: any) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { i, y: e.clientY }; setD({ i, dy: 0 }) },
    onPointerMove: (e: any) => {
      const g = drag.current; if (!g) return;
      const dy = e.clientY - g.y, j = Math.min(cur.current.length - 1, Math.max(0, g.i + Math.round(dy / H)));
      if (j !== g.i) { move(g.i, j); g.y += (j - g.i) * H; g.i = j }
      setD({ i: g.i, dy: e.clientY - g.y });
    },
    onPointerUp: () => { if (drag.current) { drag.current = null; setD(null); save(cur.current) } },
    onPointerCancel: () => { drag.current = null; setD(null); save(cur.current) },
    onKeyDown: (e: any) => { const j = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1; if (j >= 0 && j < l.length) { e.preventDefault(); move(i, j); save(cur.current) } },
  });
  return (
    <Sheet title="Reorder" sub="Drag by the handle.">
      <ul class="reorder" data-nodrag>{l.map((x, i) => (
        <li key={x.id} class={d?.i === i ? 'lift' : ''} style={{ height: `${H}px`, transform: d?.i === i ? `translateY(${d.dy}px)` : '' }}>
          <span>{label(x)}</span><button type="button" class="grip" aria-label="Move" {...props(i)}><Icon n="grip" /></button>
        </li>))}</ul>
    </Sheet>
  );
}
export const viewImage = (src: string, remove?: () => void) => {
  const id = open('over', () => (
    <div class="viewer" onClick={() => close(id)}><img src={src} alt="" /><div class="vbar"><IconBtn n="x" label="Close" onClick={() => close(id)} />{remove && <button type="button" onClick={e => { e.stopPropagation(); close(id); remove() }}>Delete</button>}</div></div>
  ));
};
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ComponentChildren }) => <div class="empty-state"><h3>{title}</h3><p>{text}</p>{children}</div>;
export { toast };
