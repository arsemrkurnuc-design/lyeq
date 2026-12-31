import { useState } from 'preact/hooks';
import { BASE, LEVELS, MUSCLES } from './muscles';

/** Önden ve arkadan figür. load: kas kodu → 1–5 */
export function Body({ load, sel, onSel }: { load: Record<string, number>; sel?: string | null; onSel?: (m: string | null) => void }) {
  const View = ({ v }: { v: 'front' | 'back' }) => {
    const half = (flip: boolean) => (
      <g transform={flip ? 'scale(-1 1)' : undefined}>
        {Object.entries(MUSCLES).map(([k, m]) => m[v]?.map((d, i) => <path key={k + i} d={d} class={`mu l${load[k] ?? 0} ${sel ? (sel === k ? 'on' : 'dim') : ''}`} onClick={() => onSel?.(sel === k ? null : k)} />))}
      </g>);
    const base = (flip: boolean) => <g transform={flip ? 'scale(-1 1)' : undefined}>{BASE[v].map((d, i) => <path key={i} d={d} />)}{Object.entries(MUSCLES).map(([k, m]) => m[v]?.map((d, i) => <path key={k + i} d={d} />))}</g>;
    return <figure><svg viewBox="-84 2 168 408" role="img" aria-label={v === 'front' ? 'Front of the body' : 'Back of the body'}><g class="base">{base(false)}{base(true)}</g>{half(false)}{half(true)}</svg><figcaption>{v === 'front' ? 'Front' : 'Back'}</figcaption></figure>;
  };
  return <div class="body"><View v="front" /><View v="back" /></div>;
}
export function MuscleMap({ load }: { load: Record<string, number> }) {
  const [sel, setSel] = useState<string | null>(null);
  const l = Object.entries(load).filter(([k, v]) => v > 0 && MUSCLES[k]).sort((a, b) => b[1] - a[1]);
  return (
    <div class="mmap">
      <Body load={load} sel={sel} onSel={setSel} />
      <div class="scale" aria-hidden="true"><span>Light</span><i /><span>Main</span></div>
      <ul class="mlist">{l.map(([k, v]) => <li key={k}><button type="button" aria-pressed={sel === k} onClick={() => setSel(sel === k ? null : k)}><span>{MUSCLES[k].name}</span><i class="meter">{[1, 2, 3, 4, 5].map(n => <u key={n} class={n <= v ? `l${v}` : ''} />)}</i><small>{LEVELS[v]}</small></button></li>)}</ul>
      <p class="hint">An estimate based on how the lift loads your joints. Form and body shape change it a little.</p>
    </div>
  );
}
