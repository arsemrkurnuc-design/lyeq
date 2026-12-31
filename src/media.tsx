import { useState } from 'preact/hooks';
import { ATLAS, PORTRAIT } from './data';
import type { Exercise } from './types';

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
