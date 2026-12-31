import Phaser from 'phaser';
import { PAINTS, DINO_KINDS, DINO_COLORS, WORLD, LAKE, VOLCANO, THEMES, Theme, coast, DinoKind } from './config';

/** Every picture in the game is drawn here once, at start-up. */
type C = CanvasRenderingContext2D;
const OUT = '#1d2430';

function tex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: C) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h)!;
  const c = t.getContext();
  c.lineJoin = 'round'; c.lineCap = 'round';
  draw(c);
  t.refresh();
}
const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const m = (v: number) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
  return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`;
};
function ell(c: C, x: number, y: number, rx: number, ry: number, fill: string, line = 0, rot = 0): void {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = OUT; c.stroke(); }
}
function box(c: C, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, line = 4): void {
  c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = OUT; c.stroke(); }
}
function poly(c: C, pts: number[], fill: string, line = 4): void {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath(); c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = OUT; c.stroke(); }
}
function eye(c: C, x: number, y: number, r: number, look = 1, angry = false): void {
  ell(c, x, y, r, r * 1.1, '#fff', 3);
  ell(c, x + r * 0.28 * look, y + r * 0.1, r * 0.55, r * 0.6, OUT);
  ell(c, x + r * 0.45 * look, y - r * 0.2, r * 0.18, r * 0.18, '#fff');
  if (angry) { c.strokeStyle = OUT; c.lineWidth = r * 0.45; c.beginPath(); c.moveTo(x - r * 1.1, y - r * 1.45); c.lineTo(x + r * 1.1, y - r * 0.85); c.stroke(); }
}

// ---------- vehicles (seen from above, facing right) ----------
function wheel(c: C, x: number, y: number): void {
  box(c, x - 24, y - 13, 48, 26, 9, '#2b303b', 3);
  c.strokeStyle = '#59606f'; c.lineWidth = 4;
  for (let i = -14; i <= 14; i += 9) { c.beginPath(); c.moveTo(x + i, y - 10); c.lineTo(x + i + 4, y + 10); c.stroke(); }
}
function truck(c: C, p: (typeof PAINTS)[number], form: 'truck' | 'boat' | 'fly'): void {
  const g = c.createLinearGradient(0, 20, 0, 100); g.addColorStop(0, p.light); g.addColorStop(0.45, p.main); g.addColorStop(1, p.dark);
  if (form === 'truck') { wheel(c, 36, 24); wheel(c, 100, 24); wheel(c, 36, 96); wheel(c, 100, 96); }
  if (form === 'fly') {
    poly(c, [70, 40, 38, 2, 22, 6, 44, 44], '#dfe7f2'); poly(c, [70, 80, 38, 118, 22, 114, 44, 76], '#dfe7f2');
    for (const y of [46, 74]) { ell(c, 14, y, 13, 8, '#ffb020'); ell(c, 18, y, 7, 4, '#fff3a0'); }
  }
  if (form === 'boat') {
    poly(c, [8, 28, 100, 24, 136, 60, 100, 96, 8, 92], '#e9eef5', 5);
    box(c, 16, 34, 84, 52, 16, g);
  } else box(c, 14, 30, 110, 60, 18, g);
  box(c, 66, 38, 34, 44, 11, '#8fd8ff', 4);
  poly(c, [72, 42, 86, 42, 74, 78, 70, 70], 'rgba(255,255,255,.6)', 0);
  box(c, 22, 40, 36, 40, 9, p.dark, 3);
  ell(c, 42, 60, 16, 16, '#cfd6e2', 4); box(c, 42, 52, 38, 16, 7, '#8d96a8', 4); ell(c, 80, 60, 6, 9, OUT);
  ell(c, form === 'boat' ? 112 : 119, 45, 5, 6, '#fff7b0', 2); ell(c, form === 'boat' ? 112 : 119, 75, 5, 6, '#fff7b0', 2);
}

// ---------- dinosaurs (side view, facing right) ----------
function dino(c: C, kind: DinoKind, col: string): void {
  const dk = shade(col, -0.28), lt = shade(col, 0.45);
  const leg = (x: number) => box(c, x, 72, 16, 24, 7, dk);
  leg(36); leg(64);
  poly(c, [34, 56, 2, 74, 32, 80], col);
  if (kind === 'stego') for (let i = 0; i < 4; i++) poly(c, [30 + i * 14, 48, 39 + i * 14, 24 + Math.abs(i - 1.5) * 7, 48 + i * 14, 48], '#ffb83d', 3);
  ell(c, 52, 62, 30, 23, col, 4); ell(c, 56, 72, 19, 11, lt);
  leg(44); leg(70);
  if (kind === 'bronto') {
    c.strokeStyle = OUT; c.lineWidth = 25; c.beginPath(); c.moveTo(68, 58); c.quadraticCurveTo(88, 46, 86, 22); c.stroke();
    c.strokeStyle = col; c.lineWidth = 17; c.stroke();
    ell(c, 93, 21, 18, 14, col, 4); eye(c, 96, 17, 6);
  } else {
    const hx = 82, hy = kind === 'rex' ? 38 : 52;
    if (kind === 'trike') ell(c, hx - 10, hy - 4, 16, 23, '#ffb83d', 4);
    ell(c, hx, hy, kind === 'rex' ? 26 : 22, 20, col, 4);
    if (kind === 'trike') { poly(c, [84, 38, 92, 14, 96, 40], '#fff4d6', 3); poly(c, [96, 46, 112, 34, 104, 54], '#fff4d6', 3); }
    if (kind === 'rex') { c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(88, 48); c.quadraticCurveTo(98, 52, 107, 44); c.stroke(); poly(c, [93, 49, 96, 55, 99, 49], '#fff', 2); }
    eye(c, hx + 4, hy - 8, 7.5);
    ell(c, hx + 2, hy + 7, 5, 3, 'rgba(255,90,120,.55)');
  }
  for (const [x, y] of [[42, 52], [54, 48], [34, 62]]) ell(c, x, y, 4, 3.5, dk);
}
function megaRex(c: C, p: (typeof PAINTS)[number]): void {
  const metal = c.createLinearGradient(0, 20, 0, 200); metal.addColorStop(0, p.light); metal.addColorStop(0.5, p.main); metal.addColorStop(1, p.dark);
  const tyre = (x: number) => { ell(c, x, 184, 27, 27, '#2b303b', 5); ell(c, x, 184, 11, 11, '#cfd6e2', 4); };
  tyre(72);
  poly(c, [70, 112, 6, 164, 30, 172, 90, 150], p.dark, 5);
  for (let i = 0; i < 3; i++) poly(c, [46 + i * 24, 116 - i * 20, 46 + i * 24, 84 - i * 20, 72 + i * 24, 100 - i * 20], '#ffd23d', 4);
  box(c, 56, 90, 100, 84, 34, metal, 5);
  box(c, 84, 112, 52, 36, 12, '#8fd8ff', 5); ell(c, 110, 130, 10, 10, '#fff7b0', 4);
  box(c, 98, 42, 100, 62, 22, metal, 5);
  box(c, 140, 88, 56, 22, 9, p.dark, 5);
  for (let i = 0; i < 4; i++) poly(c, [144 + i * 13, 90, 150 + i * 13, 102, 156 + i * 13, 90], '#fff', 2);
  eye(c, 142, 64, 14);
  box(c, 142, 126, 40, 18, 8, '#cfd6e2', 4); ell(c, 184, 135, 8, 10, OUT);
  tyre(132);
}
function lavaRex(c: C): void {
  const rock = '#5b3b4d', dk = '#3d2736';
  const leg = (x: number) => box(c, x, 178, 46, 56, 18, dk, 6);
  leg(78); leg(152);
  poly(c, [78, 130, 8, 196, 90, 196], rock, 6);
  for (let i = 0; i < 4; i++) poly(c, [62 + i * 30, 112 - i * 17, 64 + i * 30, 58 - i * 17, 100 + i * 30, 92 - i * 17], '#ff7b1c', 5);
  ell(c, 128, 148, 76, 62, rock, 6); ell(c, 142, 172, 46, 30, '#8b5a62');
  box(c, 146, 40, 130, 90, 36, rock, 6);
  box(c, 190, 108, 84, 30, 13, dk, 6);
  for (let i = 0; i < 5; i++) poly(c, [196 + i * 15, 110, 203 + i * 15, 126, 210 + i * 15, 110], '#fff4d6', 3);
  eye(c, 212, 72, 18, 1, true);
  c.strokeStyle = '#ffae2b'; c.lineWidth = 6;
  for (const s of [[100, 120, 118, 142, 104, 164], [160, 130, 180, 150, 172, 176], [160, 62, 176, 80, 164, 96]]) { c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.lineTo(s[4], s[5]); c.stroke(); }
}

// ---------- things ----------
function critter(c: C, col: string): void {
  poly(c, [12, 66, 8, 40, 24, 16, 46, 8, 70, 18, 84, 42, 80, 68, 60, 80, 30, 80], col, 5);
  poly(c, [24, 20, 46, 12, 62, 22, 40, 28], shade(col, 0.3), 0);
  eye(c, 34, 42, 10, 1, true); eye(c, 60, 42, 10, -1, true);
  c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(47, 68, 11, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  box(c, 18, 74, 18, 14, 6, shade(col, -0.35)); box(c, 56, 74, 18, 14, 6, shade(col, -0.35));
}
function egg(c: C, col: string, crack: number): void {
  ell(c, 40, 88, 30, 8, 'rgba(0,0,0,.22)');
  c.beginPath(); c.moveTo(40, 6); c.bezierCurveTo(70, 8, 76, 62, 70, 74); c.bezierCurveTo(60, 96, 20, 96, 10, 74); c.bezierCurveTo(4, 62, 10, 8, 40, 6);
  c.fillStyle = '#fff6dd'; c.fill(); c.lineWidth = 5; c.strokeStyle = OUT; c.stroke();
  for (const [x, y, r] of [[28, 30, 8], [54, 48, 10], [26, 66, 7], [52, 22, 5]]) ell(c, x, y, r, r, col);
  c.strokeStyle = OUT; c.lineWidth = 3;
  const lines = [[40, 8, 32, 26, 46, 38, 36, 52], [68, 58, 52, 62, 58, 76, 44, 82]];
  for (let i = 0; i < crack; i++) { const l = lines[i]; c.beginPath(); c.moveTo(l[0], l[1]); for (let k = 2; k < 8; k += 2) c.lineTo(l[k], l[k + 1]); c.stroke(); }
}
function things(s: Phaser.Scene): void {
  DINO_COLORS.slice(0, 4).forEach((col, i) => { for (let k = 0; k < 3; k++) tex(s, `egg${i}-${k}`, 80, 98, (c) => egg(c, col, k)); });
  ['#8f9bb3', '#b07bd9', '#d98a5b'].forEach((col, i) => tex(s, `critter${i}`, 92, 92, (c) => critter(c, col)));
  tex(s, 'coin', 40, 40, (c) => { ell(c, 20, 20, 17, 17, '#ffcc2e', 4); ell(c, 20, 20, 9, 9, '#ffe889'); ell(c, 15, 14, 3, 3, '#fff'); });
  tex(s, 'bubble', 44, 44, (c) => { ell(c, 22, 22, 18, 18, 'rgba(120,225,255,.85)'); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); ell(c, 15, 15, 5, 5, '#fff'); });
  tex(s, 'spark', 20, 20, (c) => { const g = c.createRadialGradient(10, 10, 1, 10, 10, 10); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 20, 20); });
  tex(s, 'bit', 14, 14, (c) => box(c, 1, 1, 12, 12, 3, '#fff', 0));
  tex(s, 'lavaball', 60, 60, (c) => { ell(c, 30, 30, 26, 26, '#ff6a1c', 4); ell(c, 30, 30, 15, 15, '#ffc12e'); ell(c, 24, 22, 6, 6, '#fff3b0'); });
  tex(s, 'shadow', 120, 60, (c) => ell(c, 60, 30, 56, 26, 'rgba(0,0,0,.25)'));
  tex(s, 'ramp', 150, 110, (c) => { poly(c, [8, 20, 142, 4, 142, 106, 8, 90], '#e39b42', 5); c.strokeStyle = '#fff'; c.lineWidth = 9;
    for (let x = 36; x < 130; x += 34) { c.beginPath(); c.moveTo(x, 34); c.lineTo(x + 22, 55); c.lineTo(x, 76); c.stroke(); } });
  tex(s, 'up', 64, 72, (c) => poly(c, [32, 6, 60, 36, 44, 36, 44, 66, 20, 66, 20, 36, 4, 36], '#ffffff', 5));
  tex(s, 'arrow', 70, 60, (c) => poly(c, [6, 20, 34, 20, 34, 4, 66, 30, 34, 56, 34, 40, 6, 40], '#fff36b', 5));
  tex(s, 'star', 100, 100, (c) => { const p: number[] = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 21 : 46; p.push(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); } poly(c, p, '#ffd12e', 6); });
}

// ---------- scenery per island ----------
function scenery(s: Phaser.Scene, t: Theme, n: number): void {
  tex(s, `tree0-${n}`, 130, 170, (c) => { ell(c, 65, 156, 40, 11, 'rgba(0,0,0,.22)'); box(c, 55, 84, 20, 74, 8, '#9a6238');
    for (const [x, y, r] of [[38, 76, 32], [92, 76, 32], [65, 48, 42], [65, 82, 34]]) ell(c, x, y, r, r, t.leaf, 4);
    for (const [x, y, r] of [[54, 36, 16], [34, 68, 10], [92, 64, 11]]) ell(c, x, y, r, r, t.leafLight); });
  tex(s, `tree1-${n}`, 190, 200, (c) => { c.translate(20, 18); ell(c, 72, 166, 38, 10, 'rgba(0,0,0,.22)');
    c.strokeStyle = OUT; c.lineWidth = 22; c.beginPath(); c.moveTo(72, 164); c.quadraticCurveTo(58, 110, 82, 52); c.stroke(); c.strokeStyle = '#b07a46'; c.lineWidth = 14; c.stroke();
    for (const a of [-2.9, -2.2, -1.4, -0.6, 0.15, 0.9]) ell(c, 82 + Math.cos(a) * 40, 50 + Math.sin(a) * 28, 40, 13, t.palm, 4, a * 0.7);
    ell(c, 76, 58, 9, 9, '#8a5a30', 3); ell(c, 92, 60, 9, 9, '#8a5a30', 3); });
  tex(s, `rock-${n}`, 110, 90, (c) => { ell(c, 55, 74, 50, 13, 'rgba(0,0,0,.22)'); poly(c, [10, 70, 20, 32, 46, 14, 80, 24, 100, 54, 94, 76, 50, 82], t.rock, 5); poly(c, [28, 34, 48, 20, 70, 28, 46, 40], t.rockLight, 0); });
}

// ---------- the island ----------
function island(c: C, k: number, t: Theme): void {
  const blob = (scale: number, fill: string) => {
    c.beginPath();
    for (let i = 0; i <= 200; i++) {
      const a = (i / 200) * Math.PI * 2, r = coast(a) * scale;
      const x = WORLD.cx + Math.cos(a) * WORLD.rx * r, y = WORLD.cy + Math.sin(a) * WORLD.ry * r;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.fillStyle = fill; c.fill();
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.save(); c.scale(k, k);
  c.fillStyle = t.sea; c.fillRect(0, 0, WORLD.w, WORLD.h);
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 6;
  for (let i = 0; i < 420; i++) { const x = rnd() * WORLD.w, y = rnd() * WORLD.h; c.beginPath(); c.arc(x, y, 18 + rnd() * 14, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke(); }
  blob(1.14, t.sea1); blob(1.07, t.sea2); blob(1.022, t.foam); blob(1.0, t.shore); blob(0.93, t.ground);
  c.save(); c.beginPath(); c.ellipse(WORLD.cx, WORLD.cy, WORLD.rx * 0.86, WORLD.ry * 0.86, 0, 0, 7); c.clip();
  for (let i = 0; i < 260; i++) ell(c, rnd() * WORLD.w, rnd() * WORLD.h, 40 + rnd() * 90, 25 + rnd() * 50, t.patch[rnd() < 0.5 ? 0 : 1]);
  c.restore();
  // dirt road loop, so there is somewhere to drive
  const road = () => { c.beginPath(); c.ellipse(WORLD.cx, WORLD.cy + 90, 860, 540, 0, 0, 7); c.moveTo(WORLD.cx, WORLD.cy + 630); c.lineTo(VOLCANO.x, VOLCANO.y + 150); };
  road(); c.strokeStyle = t.road[0]; c.lineWidth = 118; c.stroke(); road(); c.strokeStyle = t.road[1]; c.lineWidth = 96; c.stroke();
  road(); c.setLineDash([30, 40]); c.strokeStyle = t.road[2]; c.lineWidth = 8; c.stroke(); c.setLineDash([]);
  // lake
  ell(c, LAKE.x, LAKE.y, LAKE.r + 34, LAKE.r + 34, t.shore); ell(c, LAKE.x, LAKE.y, LAKE.r + 6, LAKE.r + 6, t.foam); ell(c, LAKE.x, LAKE.y, LAKE.r - 6, LAKE.r - 6, t.lake);
  for (let i = 0; i < 6; i++) ell(c, LAKE.x + (rnd() - 0.5) * 260, LAKE.y + (rnd() - 0.5) * 260, 24, 16, t.pad);
  // volcano
  const { x, y } = VOLCANO;
  ell(c, x, y + 40, 330, 180, 'rgba(0,0,0,.18)');
  poly(c, [x - 320, y + 70, x - 110, y - 250, x + 110, y - 250, x + 320, y + 70, x + 180, y + 130, x - 180, y + 130], t.mount, 8);
  poly(c, [x - 110, y - 250, x - 190, y - 20, x - 60, y - 90, x - 20, y + 20, x + 40, y - 130, x + 80, y - 250], t.slope, 0);
  ell(c, x, y - 250, 112, 34, '#4a2c2c', 8); ell(c, x, y - 248, 86, 22, t.lava); ell(c, x, y - 248, 50, 12, t.core);
  poly(c, [x - 40, y - 225, x - 62, y - 100, x - 38, y - 88, x - 18, y - 224], t.lava, 0);
  poly(c, [x + 46, y - 224, x + 70, y - 140, x + 90, y - 152, x + 82, y - 228], t.lava, 0);
  // flowers and tufts
  for (let i = 0; i < 700; i++) {
    const a = rnd() * 7, r = Math.sqrt(rnd()) * 0.87, px = WORLD.cx + Math.cos(a) * WORLD.rx * r, py = WORLD.cy + Math.sin(a) * WORLD.ry * r;
    if (Math.hypot(px - LAKE.x, py - LAKE.y) < LAKE.r + 40 || Math.hypot(px - x, py - y) < 340) continue;
    if (i % 3) { c.strokeStyle = t.tuft; c.lineWidth = 4; c.beginPath(); c.moveTo(px - 8, py - 6); c.lineTo(px, py + 4); c.lineTo(px + 8, py - 8); c.stroke(); }
    else { const col = t.petals[((i % 9) / 3) | 0]; for (let p = 0; p < 5; p++) ell(c, px + Math.cos(p * 1.26) * 7, py + Math.sin(p * 1.26) * 7, 5, 5, col); ell(c, px, py, 4, 4, '#ffb020'); }
  }
  c.restore();
}

export const ISLAND_SCALE = 0.6;

export function makeArt(s: Phaser.Scene): void {
  PAINTS.forEach((p, i) => {
    for (const f of ['truck', 'boat', 'fly'] as const) tex(s, `${f}${i}`, 140, 120, (c) => truck(c, p, f));
    tex(s, `mega${i}`, 210, 214, (c) => megaRex(c, p));
  });
  DINO_KINDS.forEach((k) => DINO_COLORS.forEach((col, i) => tex(s, `${k}${i}`, 114, 100, (c) => dino(c, k, col))));
  tex(s, 'lava', 290, 242, lavaRex);
  things(s);
}

/** Island pictures are large, so each one is drawn only when first visited. */
export function makeIsland(s: Phaser.Scene, n: number): void {
  // Keep one island in memory: each is about 13 MB on the graphics chip and again as a canvas.
  THEMES.forEach((_, k) => { if (k !== n && s.textures.exists(`island-${k}`)) s.textures.remove(`island-${k}`); });
  scenery(s, THEMES[n], n);
  tex(s, `island-${n}`, WORLD.w * ISLAND_SCALE, WORLD.h * ISLAND_SCALE, (c) => island(c, ISLAND_SCALE, THEMES[n]));
}
