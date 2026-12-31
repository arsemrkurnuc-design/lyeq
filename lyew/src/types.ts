/** Kalori, protein, karbonhidrat, yağ */
export type Macro = [number, number, number, number];
/** g: normal porsiyonun ya da bir birimin gramı; u: birim adı; q: birimden kaç tane; e: tariften hesaplandı */
export interface Food { id: string; n: string; tr?: string; it?: string; c?: string; v: Macro; g: number; u?: string; q?: number; e?: 1; own?: 1 }
export type Meal = 0 | 1 | 2 | 3;
/** v: 100 g değeri, kayıt anındaki haliyle. x: yalnızca kalori yazıldı, gramı yok */
export interface Entry { id: string; d: string; m: Meal; t: number; f: string; n: string; g: number; v: Macro; x?: 1; ph?: string }
export interface Weight { d: string; kg: number }
export interface Body { sex: 'm' | 'f'; age: number; cm: number; kg: number; act: number; aim: 'lose' | 'keep' | 'gain' }
export interface Settings { theme: 'auto' | 'light' | 'dark'; slice: boolean; goal: Macro | null; body: Body | null; lastBackup: number; hideInstall: boolean }
