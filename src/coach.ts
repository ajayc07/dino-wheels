import Phaser from 'phaser';
import { padLabels, type Device } from './input';
import type { LessonId } from './scenes/Play';

/**
 * The Learn-mode card: a picture of whatever is in his hands (joystick, keyboard or the tablet's
 * own buttons) with the button for this lesson glowing and pressing. Pictures only, no reading.
 */
const OUT = 0x1d2430;
type S = Phaser.Scene;

function pulse(s: S, target: Phaser.GameObjects.GameObject, scale = 1.25): void {
  s.tweens.add({ targets: target, scale, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
}
function label(s: S, x: number, y: number, t: string, size = 22): Phaser.GameObjects.Text {
  return s.add.text(x, y, t, { fontFamily: 'Arial Black, Arial', fontSize: `${size}px`, color: '#ffffff', stroke: '#1d2430', strokeThickness: 5 }).setOrigin(0.5);
}
function glow(s: S, x: number, y: number, r: number): Phaser.GameObjects.Arc {
  const g = s.add.circle(x, y, r, 0xfff36b, 0.35).setStrokeStyle(6, 0xfff36b);
  pulse(s, g, 1.35);
  return g;
}
/** Shows a press: the button shrinks a little and springs back, again and again. */
function press(s: S, target: Phaser.GameObjects.GameObject): void {
  s.tweens.add({ targets: target, scale: 0.78, duration: 160, yoyo: true, repeat: -1, repeatDelay: 520 });
}

function padCard(s: S, lesson: LessonId): Phaser.GameObjects.GameObject[] {
  // Glow the buttons that really do this, also after a grown-up has changed them.
  const names = lesson === 'move' ? [] : padLabels(lesson === 'jump' ? 'jump' : lesson === 'shoot' ? 'fire' : 'boost');
  const has = (n: string) => names.includes(n);
  const g = s.add.graphics();
  g.fillStyle(0x3a4150); g.lineStyle(5, OUT);
  g.fillCircle(-112, 26, 46); g.strokeCircle(-112, 26, 46); g.fillCircle(112, 26, 46); g.strokeCircle(112, 26, 46);
  g.fillRoundedRect(-150, -52, 300, 100, 46); g.strokeRoundedRect(-150, -52, 300, 100, 46);
  g.fillStyle(0x23272f); g.fillCircle(-82, -10, 27); g.fillCircle(38, 26, 21);
  // d-pad
  g.fillStyle(0x23272f); g.fillRoundedRect(-58, 14, 16, 44, 4); g.fillRoundedRect(-72, 28, 44, 16, 4);
  const items: Phaser.GameObjects.GameObject[] = [g];
  const shoulder = (x: number, t: string, on: boolean) => {
    const r = s.add.rectangle(x, -64, 78, 22, on ? 0xff8a1f : 0x555d6d).setStrokeStyle(4, OUT);
    items.push(r, label(s, x, -64, t, 15));
    if (on) { items.splice(1, 0, glow(s, x, -64, 30)); press(s, r); }
  };
  shoulder(-104, has('LT') && !has('LB') ? 'LT' : 'LB', has('LB') || has('LT'));
  shoulder(104, has('RT') && !has('RB') ? 'RT' : 'RB', has('RB') || (has('RT') && !has('LB')));
  const knob = s.add.circle(-82, -10, 18, 0x9aa3b5).setStrokeStyle(4, OUT);
  if (lesson === 'move') {
    items.push(glow(s, -82, -10, 34), glow(s, -50, 36, 28));
    s.tweens.add({ targets: knob, x: { from: -96, to: -68 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  items.push(knob);
  const face = [
    { x: 92, y: -24, t: 'Y', c: 0xf4b21b, on: has('Y') },
    { x: 122, y: 4, t: 'B', c: 0xe8432e, on: has('B') },
    { x: 92, y: 32, t: 'A', c: 0x39b54a, on: has('A') },
    { x: 62, y: 4, t: 'X', c: 0x2f7de8, on: has('X') }
  ];
  for (const f of face) {
    if (f.on) items.push(glow(s, f.x, f.y, 24));
    const c = s.add.container(f.x, f.y, [s.add.circle(0, 0, 15, f.c).setStrokeStyle(4, OUT), label(s, 0, 1, f.t, 16)]);
    if (f.on) press(s, c);
    items.push(c);
  }
  return items;
}

function keyCap(s: S, x: number, y: number, w: number, t: string, on: boolean, arrow?: number): Phaser.GameObjects.Container {
  const c = s.add.container(x, y);
  if (on) c.add(s.add.rectangle(0, 0, w + 22, 70, 0xfff36b, 0.4).setStrokeStyle(5, 0xfff36b));
  c.add(s.add.rectangle(0, 3, w, 54, 0xb6bfcf).setStrokeStyle(4, OUT));
  c.add(s.add.rectangle(0, -2, w - 10, 42, 0xeef2f8));
  if (arrow !== undefined) c.add(s.add.triangle(0, -2, 12, 0, 24, 22, 0, 22, OUT).setRotation(arrow)); // points from 0,0 so it sits centred
  else c.add(s.add.text(0, -2, t, { fontFamily: 'Arial Black, Arial', fontSize: '20px', color: '#1d2430' }).setOrigin(0.5));
  return c;
}
function keysCard(s: S, lesson: LessonId): Phaser.GameObjects.GameObject[] {
  if (lesson === 'move') {
    const caps = [keyCap(s, 0, -30, 56, '', true, 0), keyCap(s, -64, 30, 56, '', true, -Math.PI / 2), keyCap(s, 0, 30, 56, '', true, Math.PI), keyCap(s, 64, 30, 56, '', true, Math.PI / 2)];
    caps.forEach((c, i) => s.tweens.add({ targets: c, scale: 0.85, duration: 160, yoyo: true, repeat: -1, repeatDelay: 900, delay: i * 260 }));
    return caps;
  }
  const [w, t] = lesson === 'jump' ? [260, 'SPACE'] : lesson === 'shoot' ? [150, 'ENTER'] : [170, 'SHIFT'];
  const c = keyCap(s, 0, 0, w, t, true);
  press(s, c);
  return [c];
}
function touchCard(s: S, lesson: LessonId): Phaser.GameObjects.GameObject[] {
  if (lesson === 'move') {
    const base = s.add.circle(0, 0, 62, 0xffffff, 0.3).setStrokeStyle(4, 0xffffff);
    const knob = s.add.circle(0, 0, 30, 0xffffff, 0.9);
    s.tweens.add({ targets: knob, x: { from: -36, to: 36 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    return [base, knob];
  }
  const [color, icon, sc] = lesson === 'jump' ? [0x39b54a, 'up', 0.9] : lesson === 'shoot' ? [0x2f9fe8, 'bubble', 1.6] : [0xff8a1f, 'arrow', 0.85];
  const c = s.add.container(0, 0, [glow(s, 0, 0, 74), s.add.circle(0, 0, 58, color).setStrokeStyle(6, 0xffffff), s.add.image(0, 0, icon).setScale(sc)]);
  press(s, c);
  return [c];
}

/** What the lesson does, drawn beside the controls: drive to a star, hop, pop an egg, zoom. */
function goalIcon(s: S, lesson: LessonId, paint: number): Phaser.GameObjects.GameObject[] {
  const truck = s.add.image(0, 0, `truck${paint}`).setScale(0.55).setRotation(-Math.PI / 2);
  if (lesson === 'move') {
    const star = s.add.image(0, -70, 'star').setScale(0.45);
    s.tweens.add({ targets: truck, y: { from: 40, to: -30 }, duration: 1100, repeat: -1 });
    return [star, truck];
  }
  if (lesson === 'jump') {
    const shadow = s.add.ellipse(0, 40, 70, 24, 0x000000, 0.25);
    truck.setRotation(0).setPosition(0, 30);
    s.tweens.add({ targets: truck, y: -30, scale: 0.65, duration: 380, yoyo: true, repeat: -1, repeatDelay: 300, ease: 'Quad.out' });
    return [shadow, truck];
  }
  if (lesson === 'shoot') {
    const egg = s.add.image(0, -62, 'egg0-1').setScale(0.6);
    const bub = s.add.image(0, 20, 'bubble').setScale(0.7);
    truck.setPosition(0, 50);
    s.tweens.add({ targets: bub, y: -50, duration: 600, repeat: -1, onRepeat: () => s.tweens.add({ targets: egg, scale: 0.75, duration: 90, yoyo: true }) });
    return [egg, bub, truck];
  }
  const lines = [-18, 0, 18].map((x) => s.add.rectangle(x, 60, 6, 30, 0xfff36b));
  s.tweens.add({ targets: lines, alpha: 0.2, duration: 150, yoyo: true, repeat: -1 });
  s.tweens.add({ targets: truck, y: { from: 30, to: -50 }, duration: 520, repeat: -1, ease: 'Quad.in' });
  return [...lines, truck];
}

export function buildCoach(s: S, x: number, y: number, device: Device, lesson: LessonId, paint: number): Phaser.GameObjects.Container {
  const card = s.add.container(x, y);
  const bg = s.add.graphics();
  bg.fillStyle(0x0d2b4a, 0.78); bg.fillRoundedRect(-300, -100, 600, 200, 34);
  bg.lineStyle(6, 0xffffff, 0.9); bg.strokeRoundedRect(-300, -100, 600, 200, 34);
  bg.fillStyle(0xffffff, 0.15); bg.fillRoundedRect(-290, -90, 160, 180, 26);
  card.add(bg);
  const goal = s.add.container(-210, 0, goalIcon(s, lesson, paint));
  const ctrl = s.add.container(82, 10, device === 'pad' ? padCard(s, lesson) : device === 'keys' ? keysCard(s, lesson) : touchCard(s, lesson));
  ctrl.setScale(device === 'pad' ? 1.22 : 1.1);
  card.add([goal, ctrl]);
  return card;
}
