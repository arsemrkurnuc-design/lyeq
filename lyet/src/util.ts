import { timeOf } from './logic';
const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat('tr-TR', o); return (k: string) => x.format(timeOf(k)) };
export const fmtDate = f({ day: 'numeric', month: 'long' });
export const fmtShort = f({ day: 'numeric', month: 'short' });
export const fmtMonth = f({ month: 'long', year: 'numeric' });
const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
export const num = (n: number) => nf.format(n);
export const minutes = (sec: number) => { const m = Math.max(1, Math.round(sec / 60)); return m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ''}` };
