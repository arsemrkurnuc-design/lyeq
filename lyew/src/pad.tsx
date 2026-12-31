import { useState } from 'preact/hooks';
import { close, open } from '../../src/nav';
import { Icon, Sheet } from '../../src/ui';

/** Tuş takımı. Telefonun klavyesi açılmaz, pencere yerinden oynamaz. */
export function Keys({ buf, set, next, label, dec = true }: { buf: string; set: (s: string) => void; next: () => void; label: string; dec?: boolean }) {
  const add = (k: string) => { const s = buf === '0' && k !== '.' ? k : buf + k; if (s.replace('.', '').length <= 5 && !(k === '.' && buf.includes('.')) && !/\.\d\d/.test(s)) set(s === '.' ? '0.' : s) };
  const K = (k: string) => <button type="button" key={k} onClick={() => add(k)}>{k}</button>;
  return (
    <div class="keys npad" data-nodrag>
      {['1', '2', '3'].map(K)}<button type="button" class="fn" aria-label="Delete" onClick={() => set(buf.slice(0, -1))}><Icon n="del" /></button>
      {['4', '5', '6'].map(K)}<button type="button" class="fn" disabled={!dec} onClick={() => add('.')}>.</button>
      {['7', '8', '9'].map(K)}<button type="button" class="fn txt" onClick={() => set('')}>Clear</button>
      <span />{K('0')}<button type="button" class="next" onClick={next}>{label}</button>
    </div>
  );
}
export function askNumber(title: string, unit: string, value: number | null, save: (n: number) => void, o: { sub?: string; min?: number; max?: number; dec?: boolean; ok?: string } = {}) {
  const id = open('sheet', () => <Num {...{ title, unit, value, o }} done={n => { close(id); save(n) }} />);
}
function Num({ title, unit, value, o, done }: { title: string; unit: string; value: number | null; o: { sub?: string; min?: number; max?: number; dec?: boolean; ok?: string }; done: (n: number) => void }) {
  const [b, setB] = useState<string | null>(null), n = b === null ? value : b === '' ? null : Number(b), min = o.min ?? 1, max = o.max ?? 9999, bad = n === null || n < min || n > max;
  return (
    <Sheet title={title} sub={o.sub}>
      <p class={`bignum ${b === null ? 'ghost' : ''}`}><b>{b ?? (value ?? '')}{b === '' || (b === null && value === null) ? '0' : ''}</b> {unit}</p>
      {b !== null && b !== '' && bad && <p class="hint center">Between {min} and {max} {unit}</p>}
      <Keys buf={b ?? ''} set={setB} label={o.ok ?? 'Save'} dec={o.dec ?? false} next={() => { if (!bad) done(n!) }} />
    </Sheet>
  );
}
