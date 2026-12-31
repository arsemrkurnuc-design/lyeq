import { useLayoutEffect, useRef, useState } from 'preact/hooks';

function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!; setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
/** Tek seri sütun grafiği. Seçili sütunun değeri başlıkta yazar. */
export function Bars({ data, sel, onSel, label, line }: { data: { x: string; v: number }[]; sel: number; onSel: (i: number) => void; label: (i: number) => string; line?: number }) {
  const [ref, W] = useWidth(), H = 148, base = H - 22;
  const max = Math.max(1, line ?? 0, ...data.map(d => d.v)), slot = W / data.length, bw = Math.min(24, slot - 4);
  return (
    <div class="chart" ref={ref}>
      {W > 0 && <svg width={W} height={H}>
        <line x1="0" x2={W} y1={base + .5} y2={base + .5} class="axis" />
        {data.map((d, i) => {
          const h = d.v ? Math.max(4, (d.v / max) * (base - 8)) : 0, x = i * slot + (slot - bw) / 2, r = Math.min(4, h);
          return (
            <g key={i} class={`bar-g ${i === sel ? 'on' : ''}`} role="button" tabIndex={0} aria-label={label(i)} onClick={() => onSel(i)} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onSel(i)}>
              <rect x={i * slot} y="0" width={slot} height={H} fill="transparent" />
              {h > 0 && <path d={`M${x},${base} v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z`} />}
              {(i === sel || i === 0 || i === data.length - 1) && <text x={i === 0 ? 0 : i === data.length - 1 ? W : i * slot + slot / 2} y={H - 5} text-anchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
                visibility={i !== sel && Math.abs(i - sel) * slot < 58 ? 'hidden' : 'visible'}>{d.x}</text>}
            </g>);
        })}
        {line && <line x1="0" x2={W} y1={base - line / max * (base - 8)} y2={base - line / max * (base - 8)} class="goalline" />}
      </svg>}
    </div>
  );
}
/** Tek seri çizgi. Dokununca en yakın nokta seçilir. */
export function Line({ data, fmt, date }: { data: { t: number; v: number }[]; fmt: (v: number) => string; date: (t: number) => string }) {
  const [ref, W] = useWidth(), H = 170, [sel, setSel] = useState<number | null>(null);
  const pad = { l: 6, r: 6, t: 34, b: 24 };
  const vs = data.map(d => d.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || Math.max(1, hi * .1);
  const t0 = data[0].t, t1 = data.at(-1)!.t;
  const X = (i: number) => (t1 === t0 ? W / 2 : pad.l + (data[i].t - t0) / (t1 - t0) * (W - pad.l - pad.r));
  const Y = (v: number) => pad.t + (1 - (v - lo + span * .08) / (span * 1.16)) * (H - pad.t - pad.b);
  const i = Math.min(sel ?? data.length - 1, data.length - 1);
  const pick = (e: PointerEvent) => {
    const x = e.clientX - ref.current!.getBoundingClientRect().left; let b = 0;
    data.forEach((_, k) => { if (Math.abs(X(k) - x) < Math.abs(X(b) - x)) b = k }); setSel(b);
  };
  const lx = W ? Math.min(W - 60, Math.max(60, X(i))) : 0;
  return (
    <div class="chart" ref={ref} onPointerDown={pick as any} onPointerMove={(e: any) => (e.pressure > 0 || e.pointerType === 'mouse') && pick(e)} onPointerLeave={() => setSel(null)}>
      {W > 0 && <svg width={W} height={H} role="img" aria-label={`From ${fmt(vs[0])} to ${fmt(vs.at(-1)!)}`}>
        <line x1="0" x2={W} y1={H - pad.b + .5} y2={H - pad.b + .5} class="axis" />
        <line x1={X(i)} x2={X(i)} y1={pad.t - 8} y2={H - pad.b} class="axis" />
        <path class="ln" d={data.map((d, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)},${Y(d.v).toFixed(1)}`).join('')} />
        {data.length < 14 && data.map((d, k) => <circle key={k} cx={X(k)} cy={Y(d.v)} r="2.5" class="pt" />)}
        <circle cx={X(i)} cy={Y(data[i].v)} r="5.5" class="dot" />
        <text x={lx} y="16" text-anchor="middle" class="val">{fmt(data[i].v)}</text>
        {t1 !== t0 && <><text x="0" y={H - 6}>{date(t0)}</text><text x={W} y={H - 6} text-anchor="end">{date(t1)}</text></>}
        {data.length > 2 && i > 0 && i < data.length - 1 && X(i) > 70 && X(i) < W - 70 && <text x={X(i)} y={H - 6} text-anchor="middle" class="val sm">{date(data[i].t)}</text>}
      </svg>}
    </div>
  );
}
export function Spark({ v }: { v: number[] }) {
  const W = 72, H = 26, lo = Math.min(...v), s = Math.max(...v) - lo || 1;
  const p = v.map((x, i) => [3 + i / Math.max(1, v.length - 1) * (W - 6), H - 4 - (x - lo) / s * (H - 8)]);
  return <svg width={W} height={H} class="spark" aria-hidden="true"><path class="ln" d={p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('')} /><circle cx={p.at(-1)![0]} cy={p.at(-1)![1]} r="3" class="end" /></svg>;
}
