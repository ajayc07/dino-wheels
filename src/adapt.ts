import { save } from './save';

/**
 * The game quietly fits itself to the child. `save.skill` goes from 0 (needs help) to 1 (very able).
 * 0.5 is the plain game. It moves in small steps from what happens in play; nothing on screen shows it.
 */
const EASY = 0.1, PLAIN = 0.5;
const level = () => (save.challenge === 'easy' ? EASY : save.challenge === 'plain' ? PLAIN : Math.min(1, Math.max(0, Number(save.skill) || 0)));

/** A game number for his level: the easy, plain and hard value, blended. */
export function tune(easy: number, plain: number, hard: number): number {
  const l = level();
  return l < PLAIN ? easy + (plain - easy) * (l / PLAIN) : plain + (hard - plain) * ((l - PLAIN) / (1 - PLAIN));
}
/** Extra help from 0 (plain game or above) to 1. */
export const help = () => Math.max(0, 1 - level() / PLAIN);

const learn = (by: number) => { if (save.challenge === 'auto') save.skill = Math.min(1, Math.max(0, level() + by)); };
let pace = 0, next = 0;
/** A new egg to find, or the boss: `slow` ms is when the game starts to help more. */
export function startPace(slow = 12000): void { pace = 0; next = slow; }
/** Time spent really playing towards the next egg or the boss. Too long: help more, a little at a time. */
export function played(ms: number): void {
  pace += ms;
  if (pace > next) { next += 10000; learn(-0.03); }
}
/** An egg hatched or the boss is done. Only real speed raises the level, and past the plain game it rises half as fast. */
export function success(quick: number): void {
  if (pace < quick) learn(level() < PLAIN ? 0.04 : 0.02);
  startPace();
}
export const knocked = () => learn(-0.02);

/** Trees and rocks block less when he needs help: the size of their solid part, 1 at the plain game and above. */
export const solidSize = () => 1 - 0.4 * help();

/**
 * Help with a stick or a finger: a light push drives slower, so small moves near an egg are easier, and steering
 * that is nearly right bends to the goal, unless something solid is that way (`clear` says so).
 */
export function steer(x: number, y: number, gx?: number, gy?: number, clear?: (angle: number) => boolean): [number, number] {
  const h = help(), m = Math.hypot(x, y);
  if (h <= 0 || m < 0.1) return [x, y];
  const m2 = m * (1 - 0.4 * h * (1 - Math.min(1, m)));
  let a = Math.atan2(y, x);
  if (gx !== undefined && gy !== undefined && Math.hypot(gx, gy) > 90) {
    const d = Math.atan2(gy, gx) - a, off = Math.atan2(Math.sin(d), Math.cos(d));
    // Full help when nearly right, fading to none at 0.8 rad, so the truck never swings at the edge.
    const bent = a + off * 0.6 * h * Math.min(1, Math.max(0, (0.8 - Math.abs(off)) / 0.4));
    if (!clear || clear(bent)) a = bent;
  }
  return [Math.cos(a) * m2, Math.sin(a) * m2];
}
