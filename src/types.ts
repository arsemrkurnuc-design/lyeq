export type Kind = 'w' | 'b' | 't' | 'c' | 'wt'; // ağırlık×tekrar, vücut, süre, kardiyo, ağırlık+süre
export type Field = 'w' | 'r' | 's' | 'd';
export type SetType = 'n' | 'w' | 'f' | 'd'; // normal, ısınma, failure, drop
export type ModeId = 'std' | 'fail' | 'vol' | 'str' | 'light';

export interface Exercise {
  id: string; name: string; alias: string; group: string; sec: string[]; equip: string;
  kind: Kind; steps: string[]; warn: string; custom?: boolean; photo?: string; thumb?: number;
}
export interface SetRow {
  id: string; type: SetType; done: boolean;
  w: number | null; r: number | null; s: number | null; d: number | null;
  t: Partial<Record<Field, number | null>>; // hedef / öneri
  at?: number; dur?: number; pr?: boolean;
  auto?: boolean; // modun eklediği ısınma
}
export interface Entry { id: string; ex: string; note: string; rest: number; lo: number; hi: number; base: number; sets: SetRow[]; tip?: string; mode: ModeId }
export interface Song { id: string; title: string; artist: string; art?: string; url?: string }
export interface Workout {
  id: string; name: string; tpl?: string; start: number; end: number; note: string;
  songs: Song[]; shots: string[]; entries: Entry[];
}
export interface TplItem { id: string; ex: string; sets: number; lo: number; hi: number; rest: number }
export interface Template { id: string; name: string; items: TplItem[] }
export type Timer =
  | { k: 'set'; eid: string; sid: string; t0: number }
  | { k: 'rest'; t0: number; end: number; rung?: boolean; sid: string };
export interface Active { w: Workout; timer: Timer | null }
export interface Settings {
  theme: 'auto' | 'light' | 'dark'; autoRest: boolean; rest: number; sound: boolean; clang: boolean; awake: boolean;
  lastBackup: number; hideInstall: boolean;
}
