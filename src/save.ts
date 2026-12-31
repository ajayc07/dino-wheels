export interface Save { paint: number; wins: number; hatched: number; stickers: string[]; muted: boolean; guided: boolean }
const KEY = 'dino-wheels-v1';
const fresh: Save = { paint: 0, wins: 0, hatched: 0, stickers: [], muted: false, guided: false };

export const save: Save = (() => {
  try { return { ...fresh, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...fresh }; }
})();
export function persist(): void {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play without saving */ }
}
