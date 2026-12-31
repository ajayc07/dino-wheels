/** One joystick control: a button, or an axis (some triggers) with its resting and pressed values. */
export type Bind = { b: number } | { a: number; rest: number; v: number };
export type PadAction = 'jump' | 'fire' | 'boost' | 'pause' | 'mute';
export type PadMap = Partial<Record<PadAction, Bind[]>>;
export interface Save { paint: number; wins: number; hatched: number; stickers: string[]; muted: boolean; guided: boolean; pads: Record<string, PadMap>;
  /** Grown-ups: minutes of play a day (0 = no limit), today's play so far, volume 0-2, vibration, touch button size. */
  limit: number; day: { date: string; ms: number }; volume: number; vibrate: boolean; btn: number;
  /** How well he plays, 0 to 1 (see adapt.ts), and whether the game follows it. */
  skill: number; challenge: 'auto' | 'easy' | 'plain' }
const KEY = 'dino-wheels-v1';
const fresh: Save = { paint: 0, wins: 0, hatched: 0, stickers: [], muted: false, guided: false, pads: {}, limit: 30, day: { date: '', ms: 0 }, volume: 1, vibrate: true, btn: 1, skill: 0.5, challenge: 'auto' };

export const save: Save = (() => {
  try { return { ...fresh, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...fresh }; }
})();
export function persist(): void {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play without saving */ }
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/** Milliseconds played today. Below zero when a grown-up gave extra time. */
export const playedToday = () => (save.day.date === today() ? save.day.ms : 0);
export function addPlay(ms: number): void { save.day = { date: today(), ms: playedToday() + ms }; }
/** Play time left today in ms. */
export const timeLeft = () => (save.limit > 0 ? save.limit * 60000 - playedToday() : Infinity);
