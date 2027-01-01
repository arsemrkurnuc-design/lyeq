import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../../src/ui';
import { meaning, split } from './course';
import { playing, say } from './voice';

/** **kalın** işaretli kısa yazı */
export const Rich = ({ s }: { s: string }) => <>{s.split('**').map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x))}</>;

/** Dokununca anlamı çıkan İtalyanca yazı */
export function It({ s, cls = '' }: { s: string; cls?: string }) {
  const [on, set] = useState<number | null>(null), ref = useRef<HTMLSpanElement>(null), ps = split(s), m = on === null ? null : meaning(ps[on]);
  useEffect(() => { set(null) }, [s]);
  useEffect(() => { if (on === null) return; const f = (e: Event) => { if (!(e.target as Element).closest?.('.w.on')) set(null) }; const t = setTimeout(() => set(null), 4500); document.addEventListener('pointerdown', f, true); return () => { clearTimeout(t); document.removeEventListener('pointerdown', f, true) } }, [on]);
  // Balon ekranın dışına taşmasın
  useEffect(() => { const b = ref.current?.querySelector('.tipb') as HTMLElement | null; if (!b) return; b.style.setProperty('--dx', '0px'); const r = b.getBoundingClientRect(), a = document.getElementById('app')!.getBoundingClientRect(); const d = r.left < a.left + 10 ? a.left + 10 - r.left : r.right > a.right - 10 ? a.right - 10 - r.right : 0; b.style.setProperty('--dx', `${d}px`) }, [on]);
  return (
    <span class={`itx ${cls}`} lang="it" ref={ref}>{ps.map((w, i) => (/^\p{L}/u.test(w) && meaning(w)
      ? <span key={i} class={`w ${on === i ? 'on' : ''}`} role="button" tabIndex={-1} onClick={e => { e.stopPropagation(); set(on === i ? null : i) }}>{w}{on === i && m && <span class="tipb" lang="tr"><b>{m.tr}</b>{m.base && <small lang="it">{m.base}</small>}</span>}</span>
      : <span key={i}>{w}</span>))}</span>
  );
}
export const Speak = ({ id, big, label = 'Dinle' }: { id: string; big?: boolean; label?: string }) => (
  <button type="button" class={`speak ${big ? 'big' : ''} ${playing.value === id ? 'on' : ''}`} aria-label={label} onClick={e => { e.stopPropagation(); say(id) }}><Icon n="sound" s={big ? 34 : 22} /></button>
);
export const Ring = ({ p, n, size = 44 }: { p: number; n: ComponentChildren; size?: number }) => {
  const r = size / 2 - 1.5, c = 2 * Math.PI * r, h = size / 2;
  return <i class={`uring ${p >= 1 ? 'full' : ''}`} style={{ width: `${size}px`, height: `${size}px` }}><svg width={size} height={size} aria-hidden="true"><circle cx={h} cy={h} r={r} class="ring0" />{p > 0 && p < 1 && <circle cx={h} cy={h} r={r} class="ring1" stroke-dasharray={`${p * c} ${c}`} transform={`rotate(-90 ${h} ${h})`} />}</svg><b>{n}</b></i>;
};
