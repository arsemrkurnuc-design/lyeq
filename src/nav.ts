import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { uid } from './util';

export type Tab = 'home' | 'lib' | 'prog';
export const tab = signal<Tab>('home');
export const workoutOpen = signal(false);

export interface Layer { id: string; kind: 'page' | 'sheet' | 'tall' | 'over'; view: () => ComponentChildren; closing?: boolean; onClose?: () => void }
export const layers = signal<Layer[]>([]);

// Android geri tuşu / iOS kenar kaydırma: tek bir sahte geçmiş kaydı tut
let armed = false;
const arm = () => { if (!armed) try { history.pushState({ lyeq: 1 }, ''); armed = true } catch { /* çerçeve içinde */ } };
addEventListener('popstate', () => {
  armed = false;
  if (layers.value.some(l => !l.closing)) { back(); if (layers.value.some(l => !l.closing) || workoutOpen.value) arm() }
  else if (workoutOpen.value) workoutOpen.value = false;
  else if (tab.value !== 'home') tab.value = 'home';
});

export function open(kind: Layer['kind'], view: Layer['view'], onClose?: () => void) {
  const id = uid(); layers.value = [...layers.value, { id, kind, view, onClose }]; arm(); return id;
}
export function close(id: string) {
  const l = layers.value.find(x => x.id === id); if (!l || l.closing) return;
  layers.value = layers.value.map(x => (x.id === id ? { ...x, closing: true } : x));
  l.onClose?.();
  setTimeout(() => { layers.value = layers.value.filter(x => x.id !== id) }, 280);
}
/** En üstteki katmanı kapat */
export const back = () => { const l = layers.value.filter(x => !x.closing).at(-1); if (l) close(l.id) };
export const closeAll = () => layers.value.forEach(l => close(l.id));
/** Antrenman ekranı sayfaların altındadır: açık şablon/detay sayfası kalmasın */
export const openWorkout = () => { closeAll(); workoutOpen.value = true; arm() };

export interface Toast { id: string; text: string; undo?: () => void }
export const toastS = signal<Toast | null>(null);
let tt: ReturnType<typeof setTimeout>;
export function toast(text: string, undo?: () => void) {
  clearTimeout(tt); toastS.value = { id: uid(), text, undo };
  tt = setTimeout(() => { toastS.value = null }, undo ? 5000 : 2600);
}
