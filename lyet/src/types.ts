export interface Word { it: string; tr: string; en?: string }
/** gap: boşluğun yeri (a), uzunluğu (n) ve yanlış seçenekler */
export interface Line { it: string; tr: string; gap?: { a: number; n: number; no: string[] } }
export interface Lesson { title: string; note: string; words: Word[]; lines: Line[] }
export interface Talk { title: string; turns: { who: string; it: string; tr: string }[]; ask: { q: string; a: string; no: string[] }[] }
export interface Unit { n: number; level: 'A1' | 'A2' | 'B1' | 'B2'; title: string; can: string; lessons: Lesson[]; talk: Talk }

/** Bir kelimenin (w.3.0.2) ya da bir dersin kuralının (g.3.0) hafızadaki durumu. Zamanlar ms. */
export interface Card { id: string; due: number; s: number; d: number; n: number; miss: number; at: number; st: number }
/** Bir günün özeti */
export interface Day { d: string; pts: number; sec: number; ok: number; no: number; less: number }
/** Bitmiş adım: 3.0 … 3.4 dersler, 3.5 tekrar günü */
export interface Done { id: string; t: number; ok: number; skip?: 1 }

/** Ses: w.3.0.2 kelime, s.3.0.1 cümle, t.3.4 diyalog */
export type Ex =
  | { k: 'meet'; w: string }
  | { k: 'pick' | 'pickIt' | 'hear'; w: string; o: string[] }
  | { k: 'match'; ws: string[] }
  | { k: 'gap'; s: string; o: string[] }
  | { k: 'tiles' | 'hearTiles'; s: string; o: string[] }
  | { k: 'type' | 'dict'; s: string }
  | { k: 'say'; s: string };
/** again: ilk denemede bilinemedi, sona eklendi; c: etkilediği hafıza kartı */
export type Item = Ex & { c?: string; again?: 1 };
export interface Session { kind: 'lesson' | 'check' | 'review'; step?: string; title: string; items: Item[]; i: number; ok: number; no: number; sec: number; bad: string[]; soft: string[]; seen: string[]; pts: number; day: string }

export interface Settings { theme: 'auto' | 'light' | 'dark'; chime: boolean; intro: boolean; mix: boolean; auto: boolean; from: number | null; level: number | null; lastBackup: number; hideInstall: boolean }
export type { Id, Person } from './net';
