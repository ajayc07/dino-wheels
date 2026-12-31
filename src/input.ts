/** One input model for gamepad, keyboard, TV remote and touch. Game code only reads `input`. */
export type Device = 'pad' | 'keys' | 'touch';

export const input = {
  x: 0, y: 0,
  fire: false, boost: false, jump: false,
  firePressed: false, boostPressed: false, jumpPressed: false,
  pausePressed: false, mutePressed: false,
  /** Menus: OK (A, Enter, Space) and Back (B, Backspace). These, pause, mute and fireMenu ignore a
   *  turbo (auto-repeating) button, so holding Turbo can never race through screens. */
  okPressed: false, backPressed: false, fireMenu: false,
  /** Set by the touch overlay. */
  touch: { x: 0, y: 0, fire: false, boost: false, jump: false, pause: false },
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

type Btns = { fire: boolean; boost: boolean; jump: boolean; pause: boolean; mute: boolean; ok: boolean; back: boolean };
let prev: Btns = { fire: false, boost: false, jump: false, pause: false, mute: false, ok: false, back: false };
/** How long each menu button has been up. Turbo releases last well under REST_MS. Long frames count as 50 ms. */
const REST_MS = 250, rest = { fire: 0, pause: 0, mute: 0, ok: 0, back: 0 };
let lastPoll = 0;
const down = (...k: string[]) => k.some((c) => keys.has(c) || tapped.has(c));

export function pollInput(): void {
  let x = 0, y = 0;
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
    back: down('Backspace')
  };

  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const b = (i: number) => !!p.buttons[i]?.pressed;
    const ax = p.axes[0] ?? 0, ay = p.axes[1] ?? 0;
    let used = false;
    if (Math.hypot(ax, ay) > 0.25) { x += ax; y += ay; used = true; }
    if (b(14)) x -= 1;
    if (b(15)) x += 1;
    if (b(12)) y -= 1;
    if (b(13)) y += 1;
    // Xbox layout: A jump, B / X / RB shoot, Y / LB / LT / RT turbo, Start pause, Select sound.
    const j = b(0), f = b(1) || b(2) || b(5), t = b(3) || b(4) || b(6) || b(7);
    if (used || j || f || t || b(9) || b(12) || b(13) || b(14) || b(15)) input.device = 'pad';
    now.jump ||= j; now.fire ||= f; now.boost ||= t; now.pause ||= b(9); now.mute ||= b(8);
    now.ok ||= j; now.back ||= b(1);
  }
  if (input.touch.x || input.touch.y) { x = input.touch.x; y = input.touch.y; }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  input.x = x; input.y = y;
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
  input.pausePressed = rested('pause'); input.mutePressed = rested('mute');
  input.okPressed = rested('ok'); input.backPressed = rested('back'); input.fireMenu = rested('fire');
  prev = now;
  input.touch.pause = false;
  tapped.clear();
}

/** Treat buttons already held as used, so one press never acts in two screens. */
export function swallow(): void {
  prev = { fire: true, boost: true, jump: true, pause: true, mute: true, ok: true, back: true };
  Object.assign(rest, { fire: 0, pause: 0, mute: 0, ok: 0, back: 0 });
}

export function rumble(strength: number, ms: number): void {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) (p as any)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength })?.catch?.(() => {});
  if (input.device === 'touch') navigator.vibrate?.(Math.min(ms, 120));
}
