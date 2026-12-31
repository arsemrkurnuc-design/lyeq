export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const nf = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
export const num = (n: number) => nf.format(n);
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
export const DAY = 864e5;

/** 95 → "1:35", 3700 → "1:01:40" */
export function clock(sec: number) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
export function mins(ms: number) {
  const m = Math.max(1, Math.round(ms / 6e4));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
export const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` };
/** Pazartesi 00.00 */
export function weekStart(t: number) {
  const d = new Date(dayStart(t));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
export const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime() };
export const daysBetween = (a: number, b: number) => Math.round((dayStart(b) - dayStart(a)) / DAY);
export function ago(t: number, now = Date.now()) {
  const d = daysBetween(t, now);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  return `${Math.round(d / 30)} months ago`;
}
const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat('en-GB', o); return (t: number) => x.format(t) };
export const fmtDay = f({ weekday: 'long' });
export const fmtDate = f({ day: 'numeric', month: 'long' });
export const fmtShort = f({ day: 'numeric', month: 'short' });
export const fmtFull = f({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtMonth = f({ month: 'long', year: 'numeric' });
export const fmtTime = f({ hour: '2-digit', minute: '2-digit' });
/** Türkçe karakterlerden bağımsız arama */
export const fold = (s: string) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-’']/g, ' ');

export async function shrink(file: Blob, max = 1200, gray = false): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('Could not open the image')); im.src = url });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const g = c.getContext('2d')!;
    g.drawImage(im, 0, 0, c.width, c.height);
    if (gray) {
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114;
      g.putImageData(d, 0, 0);
    }
    return c.toDataURL('image/jpeg', .82);
  } finally { URL.revokeObjectURL(url) }
}
