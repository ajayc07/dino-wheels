import { save, Bind, PadAction, PadMap } from './save';

/** One input model for gamepad, keyboard, TV remote and touch. Game code only reads `input`. */
export type Device = 'pad' | 'keys' | 'touch';

export const input = {
  x: 0, y: 0,
  /** The direction comes from a stick or a finger, not from keys or a d-pad. */
  analog: false,
  fire: false, boost: false, jump: false,
  firePressed: false, boostPressed: false, jumpPressed: false,
  pausePressed: false,
  /** True once when Select or M has been held for a second, so mashing never changes the sound. */
  mutePressed: false,
  /** Menus: OK (A, Enter, Space) and Back (B, Backspace). These, pause and fireMenu ignore a
   *  turbo (auto-repeating) button, so holding Turbo can never race through screens. */
  okPressed: false, backPressed: false, fireMenu: false,
  /** A fresh press of any key or button, a stick push or a tap: ends the pause the game made by itself. */
  anyPressed: false,
  /** Set by the touch overlay. */
  touch: { x: 0, y: 0, fire: false, boost: false, jump: false, pause: false, tap: false },
  /** The device he used last, so pictures and hints match what is in his hands. */
  device: (typeof window !== 'undefined' && 'ontouchstart' in window ? 'touch' : 'keys') as Device
};

const keys = new Set<string>(), tapped = new Set<string>();
const BLOCK = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Backspace'];
// TV remotes may report an empty or unusual `code` for OK and the d-pad, but `key` is right.
const keyName = (e: KeyboardEvent) => (/^(Arrow|Enter$|Escape$)/.test(e.key) ? e.key : e.code || e.key);
window.addEventListener('keydown', (e) => {
  const k = keyName(e);
  if (BLOCK.includes(k)) e.preventDefault();
  if (!keys.has(k)) tapped.add(k);
  keys.add(k); input.device = 'keys';
});
window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
window.addEventListener('blur', () => keys.clear());

type Btns = { fire: boolean; boost: boolean; jump: boolean; pause: boolean; mute: boolean; ok: boolean; back: boolean; any: boolean };
let prev: Btns = { fire: false, boost: false, jump: false, pause: false, mute: false, ok: false, back: false, any: false };
/** How long each menu button has been up. Turbo releases last well under REST_MS. Long frames count as 50 ms. */
const REST_MS = 250, rest = { fire: 0, pause: 0, ok: 0, back: 0, any: 0 };
const MUTE_HOLD_MS = 1000;
let muteHeld = 0;
let lastPoll = 0;
const down = (...k: string[]) => k.some((c) => keys.has(c) || tapped.has(c));

const btns = (...n: number[]): Bind[] => n.map((b) => ({ b }));
/** Xbox layout: A jump, B / X / RB shoot, Y / LB / LT / RT turbo, Start pause, Select sound. */
const XBOX: PadMap = { jump: btns(0), fire: btns(1, 2, 5), boost: btns(3, 4, 6, 7), pause: btns(9), mute: btns(8) };
/** A common "PS3/PC" joystick outside Xbox mode numbers its buttons differently (measured on a real one). */
const PC_PAD: PadMap = { jump: btns(2), fire: btns(1, 3, 5), boost: btns(0, 4, 6, 7), pause: btns(9, 12), mute: btns(8) };
/** The grown-ups' choice for this joystick, or the usual layout. */
export function padMap(p: Gamepad): PadMap {
  return save.pads[p.id] ?? (p.mapping !== 'standard' && /2563.*0575/.test(p.id) ? PC_PAD : XBOX);
}
/** The names printed on the buttons that do this on the joystick in use, for the Learn card. */
export function padLabels(a: PadAction): string[] {
  const p = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((g) => !!g);
  const names = p && p.mapping !== 'standard' && /2563.*0575/.test(p.id) ? ['Y', 'B', 'A', 'X', 'LB', 'RB', 'LT', 'RT'] : ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'];
  return ((p ? padMap(p) : XBOX)[a] ?? []).map((k) => ('b' in k ? names[k.b] ?? '' : ''));
}
const isHat = (rest: number) => Math.abs(rest) > 1.05;
export function bindDown(p: Gamepad, k: Bind): boolean {
  if ('b' in k) return !!p.buttons[k.b]?.pressed;
  const v = p.axes[k.a] ?? k.rest;
  return isHat(k.rest) ? Math.abs(v - k.v) < 0.1 : (v - k.rest) * Math.sign(k.v - k.rest) > 0.5;
}
/** Outside Xbox mode the d-pad is often one axis: eight steps clockwise from up, out of range when let go. */
function hat(p: Gamepad): [number, number] {
  if (p.mapping === 'standard' || p.axes.length < 10) return [0, 0];
  const s = (p.axes[9] + 1) * 3.5, n = Math.round(s);
  if (n < 0 || n > 7 || Math.abs(s - n) > 0.1) return [0, 0];
  return [Math.sign(Math.round(Math.sin(n * Math.PI / 4) * 2)), -Math.sign(Math.round(Math.cos(n * Math.PI / 4) * 2))];
}

export function pollInput(): void {
  let x = 0, y = 0, analog = false;
  if (down('ArrowLeft', 'KeyA')) x -= 1;
  if (down('ArrowRight', 'KeyD')) x += 1;
  if (down('ArrowUp', 'KeyW')) y -= 1;
  if (down('ArrowDown', 'KeyS')) y += 1;
  const now: Btns = {
    jump: down('Space', 'KeyJ') || input.touch.jump,
    fire: down('Enter', 'NumpadEnter', 'KeyZ', 'KeyF') || input.touch.fire,
    boost: down('ShiftLeft', 'ShiftRight', 'KeyX') || input.touch.boost,
    pause: down('Escape', 'KeyP') || input.touch.pause,
    mute: down('KeyM'),
    ok: down('Space', 'Enter', 'NumpadEnter'),
    back: down('Backspace'),
    any: keys.size > 0 || tapped.size > 0
  };

  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const b = (i: number) => !!p.buttons[i]?.pressed;
    const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0;
    let used = false;
    if (Math.hypot(ax, ay) > 0.25) { x += ax; y += ay; used = analog = true; }
    const map = padMap(p), on = (l?: Bind[]) => !!l?.some((k) => bindDown(p, k));
    // Buttons 12 to 15 are the d-pad, unless this joystick uses the number for something else.
    const taken = (i: number) => Object.values(map).some((l) => l?.some((k) => 'b' in k && k.b === i));
    const d = (i: number) => b(i) && !taken(i), [hx, hy] = hat(p);
    const dx = (d(15) ? 1 : 0) - (d(14) ? 1 : 0) + hx, dy = (d(13) ? 1 : 0) - (d(12) ? 1 : 0) + hy;
    x += dx; y += dy;
    const j = on(map.jump), f = on(map.fire), t = on(map.boost), ps = on(map.pause);
    if (used || dx || dy || j || f || t || ps) input.device = 'pad';
    now.jump ||= j; now.fire ||= f; now.boost ||= t; now.pause ||= ps; now.mute ||= on(map.mute);
    now.ok ||= j; now.back ||= on(map.fire?.slice(0, 1));
    // Also buttons that do nothing in the game.
    now.any ||= used || !!(dx || dy) || j || f || t || ps || on(map.mute) || p.buttons.some((k) => k.pressed);
  }
  if (input.touch.x || input.touch.y) { x = input.touch.x; y = input.touch.y; analog = true; }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  input.x = x; input.y = y; input.analog = analog;
  now.any ||= !!(x || y) || now.jump || now.fire || now.boost || now.pause || now.mute;
  input.fire = now.fire; input.boost = now.boost; input.jump = now.jump;
  input.firePressed = now.fire && !prev.fire;
  input.boostPressed = now.boost && !prev.boost;
  input.jumpPressed = now.jump && !prev.jump;
  const t = performance.now(), step = Math.min(50, t - lastPoll);
  lastPoll = t;
  const rested = (k: keyof typeof rest) => {
    const fresh = now[k] && !prev[k] && rest[k] >= REST_MS;
    rest[k] = now[k] ? 0 : rest[k] + step;
    return fresh;
  };
  input.pausePressed = rested('pause');
  const before = muteHeld;
  muteHeld = now.mute ? muteHeld + step : 0;
  input.mutePressed = before < MUTE_HOLD_MS && muteHeld >= MUTE_HOLD_MS;
  input.okPressed = rested('ok'); input.backPressed = rested('back'); input.fireMenu = rested('fire');
  // A tap is always a fresh press.
  input.anyPressed = rested('any') || input.touch.tap;
  prev = now;
  input.touch.pause = input.touch.tap = false;
  tapped.clear();
}

/** Treat buttons already held as used, so one press never acts in two screens. */
export function swallow(): void {
  prev = { fire: true, boost: true, jump: true, pause: true, mute: true, ok: true, back: true, any: true };
  Object.assign(rest, { fire: 0, pause: 0, ok: 0, back: 0, any: 0 });
  muteHeld = Infinity; // A hold that started on the last screen does not count.
}

export function rumble(strength: number, ms: number): void {
  if (!save.vibrate) return;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) (p as any)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength })?.catch?.(() => {});
  if (input.device === 'touch') navigator.vibrate?.(Math.min(ms, 120));
}
