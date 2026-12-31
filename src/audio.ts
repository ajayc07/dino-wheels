import { save, persist } from './save';

const LOUD = [0.3, 0.7, 1.1];
/** Applies the sound switch and the volume. */
export function applyVolume(): void { if (ctx) master.gain.value = save.muted ? 0 : LOUD[save.volume] ?? 0.7; }
let hush = false;
/** No music on the good-night screen. */
export function setHush(on: boolean): void { hush = on; }

/** All sound is synthesised, so there are no audio files to load or license. */
let ctx: AudioContext | null = null;
let master: GainNode, engineOsc: OscillatorNode, engineGain: GainNode;
let musicTimer = 0, step = 0, nextNote = 0, tense = false;

export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const c: AudioContext = new AC();
    ctx = c;
    master = c.createGain(); applyVolume(); master.connect(c.destination);
    engineOsc = c.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
    engineGain = c.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp).connect(engineGain).connect(master); engineOsc.start();
    nextNote = c.currentTime;
    musicTimer = window.setInterval(music, 90);
    document.addEventListener('visibilitychange', () => { document.hidden ? c.suspend() : c.resume(); });
  }
  if (ctx.state === 'suspended') void ctx.resume();
  void musicTimer;
}
export function toggleMute(): boolean {
  save.muted = !save.muted; persist();
  applyVolume();
  return save.muted;
}
export function engine(amount: number): void {
  if (!ctx) return;
  engineGain.gain.setTargetAtTime(amount > 0 ? 0.035 + amount * 0.035 : 0, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(48 + amount * 62, ctx.currentTime, 0.08);
}
function tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slide = 0): void {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
const seq = (notes: number[], gap: number, type: OscillatorType, vol: number) => notes.forEach((n, i) => tone(n, gap * 1.6, type, vol, i * gap));
export const sfx = {
  shoot: () => tone(520, 0.14, 'sine', 0.22, 0, 500),
  hit: () => tone(240, 0.09, 'square', 0.1, 0, -100),
  pop: () => { tone(700, 0.08, 'triangle', 0.3, 0, 600); tone(300, 0.15, 'sine', 0.25, 0.04, -180); },
  coin: () => seq([988, 1319], 0.06, 'square', 0.07),
  bump: () => tone(160, 0.22, 'sine', 0.35, 0, -90),
  honk: () => { tone(330, 0.25, 'square', 0.09); tone(415, 0.25, 'square', 0.09); },
  boost: () => tone(180, 0.45, 'sawtooth', 0.08, 0, 620),
  crack: () => { tone(900, 0.05, 'square', 0.14); tone(600, 0.06, 'square', 0.12, 0.05); },
  hatch: () => seq([523, 659, 784, 1047, 784, 1047], 0.09, 'triangle', 0.25),
  splash: () => tone(500, 0.3, 'triangle', 0.14, 0, -420),
  mega: () => seq([262, 330, 392, 523, 659, 784, 1047], 0.08, 'square', 0.1),
  roar: () => { tone(150, 0.9, 'sawtooth', 0.22, 0, -100); tone(97, 0.9, 'square', 0.12, 0.02, -50); },
  jump: () => tone(220, 0.3, 'sine', 0.3, 0, 520),
  lullaby: () => seq([659, 523, 587, 392, 523, 440, 392], 0.42, 'sine', 0.16),
  ding: () => seq([1319, 1760], 0.12, 'sine', 0.2),
  stomp: () => tone(90, 0.18, 'sine', 0.5, 0, -50),
  win: () => seq([523, 523, 523, 659, 784, 659, 784, 1047, 1047], 0.14, 'triangle', 0.3)
};
export function setTense(on: boolean): void { tense = on; }
// A short original loop: bass plus a pentatonic tune.
const TUNE = [0, 7, 9, 7, 4, 0, 2, -1, 4, 7, 12, 9, 7, 4, 2, -1];
const BASS = [0, 0, -3, -3, -7, -7, -5, -5];
function music(): void {
  if (!ctx || ctx.state !== 'running' || save.muted || hush) return;
  const len = tense ? 0.17 : 0.24;
  if (nextNote < ctx.currentTime) nextNote = ctx.currentTime;
  while (nextNote < ctx.currentTime + 0.2) {
    const when = nextNote - ctx.currentTime;
    const n = TUNE[step % TUNE.length];
    if (n >= 0) tone(392 * 2 ** ((n - (tense ? 3 : 0)) / 12), len * 0.9, 'triangle', 0.07, when);
    if (step % 2 === 0) tone(98 * 2 ** (BASS[(step >> 1) % BASS.length] / 12), len * 1.7, 'sine', 0.16, when);
    step++; nextNote += len;
  }
}
