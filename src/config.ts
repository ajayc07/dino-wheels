export const VIEW_H = 720;
export const WORLD = { w: 3600, h: 2600, cx: 1800, cy: 1350, rx: 1420, ry: 1000 };
export const LAKE = { x: 1150, y: 1650, r: 210 };
export const VOLCANO = { x: 1800, y: 560 };
export const EGGS_TOTAL = 10;
export const EGGS_FOR_BOSS = 8;
export const BOSS_HITS = 42;
export const POWER_FULL = 24;
export const MEGA_MS = 14000;
export const JUMP_MS = 700;
export const SPEED = { truck: 330, boat: 270, turbo: 1.75, mega: 390 };

export const PAINTS = [
  { main: '#e8432e', dark: '#a7261a', light: '#ff8a6e' },
  { main: '#2f7de8', dark: '#1b4f9c', light: '#7fb4ff' },
  { main: '#f4b21b', dark: '#b37a05', light: '#ffdc74' },
  { main: '#39b54a', dark: '#20752c', light: '#86e08f' },
  { main: '#9b51e0', dark: '#63289a', light: '#c99bf5' },
  { main: '#ff6fae', dark: '#bd3c76', light: '#ffabd0' }
];
export const DINO_KINDS = ['rex', 'trike', 'stego', 'bronto'] as const;
export type DinoKind = (typeof DINO_KINDS)[number];
export const DINO_COLORS = ['#6fcf5b', '#ff9b3d', '#5bc8e8', '#c58cf0', '#ff7b8a', '#ffd94a'];

/** Island outline: radius multiplier for an angle, so the coast looks natural. */
export const coast = (a: number) => 1 + 0.07 * Math.sin(3 * a + 1) + 0.045 * Math.sin(5 * a + 2.3) + 0.02 * Math.sin(11 * a);
/** 1 = coastline, below = land, above = sea. */
export function islandDist(x: number, y: number): number {
  const dx = (x - WORLD.cx) / WORLD.rx, dy = (y - WORLD.cy) / WORLD.ry;
  return Math.hypot(dx, dy) / coast(Math.atan2(dy, dx));
}
export const isWater = (x: number, y: number) => islandDist(x, y) > 1 || Math.hypot(x - LAKE.x, y - LAKE.y) < LAKE.r;

/** Each island saved unlocks a different-looking one next: jungle, snow, sunset desert. */
export const THEMES = [
  { sea: '#1f7fc4', sea1: '#2e98d6', sea2: '#55c3e6', foam: '#e8fbff', shore: '#f4d690', ground: '#86cf58', patch: ['rgba(125,200,80,.5)', 'rgba(150,220,100,.45)'], road: ['#c99a5a', '#e2bb79', '#f5dfae'], tuft: '#5aa93c', petals: ['#fff', '#ffe34d', '#ff9ec4'], lake: '#3fb0e0', pad: '#4cbf5f', mount: '#8a5d52', slope: '#a7745f', lava: '#ff7b1c', core: '#ffd12e', leaf: '#2f9e52', leafLight: '#58c46f', palm: '#35b060', rock: '#9aa3b5', rockLight: '#c3cadb', boss: 0xffffff, shot: 0xffffff, weather: 0, dusk: 0 },
  { sea: '#2b6ca3', sea1: '#3f86bd', sea2: '#8fd0ea', foam: '#ffffff', shore: '#cfe4f2', ground: '#eef6fc', patch: ['rgba(200,224,242,.6)', 'rgba(255,255,255,.7)'], road: ['#a9bccd', '#c6d6e3', '#e4eef6'], tuft: '#a8c4da', petals: ['#9fd8ff', '#fff', '#c9b8ff'], lake: '#a5e4f5', pad: '#dff6ff', mount: '#7486a3', slope: '#e8f2fb', lava: '#7fe6ff', core: '#e6fbff', leaf: '#2d7a6b', leafLight: '#ffffff', palm: '#4f9c8a', rock: '#b5dff0', rockLight: '#e8faff', boss: 0x9fdcff, shot: 0x9fdcff, weather: 0xffffff, dusk: 0 },
  { sea: '#35568f', sea1: '#4a6da3', sea2: '#7fa6c4', foam: '#ffe9d0', shore: '#e8a860', ground: '#f2c46d', patch: ['rgba(224,160,80,.45)', 'rgba(250,210,130,.55)'], road: ['#b5763f', '#cf9254', '#efc084'], tuft: '#b9853c', petals: ['#ff7b5a', '#fff0b0', '#d56fc0'], lake: '#4fc0c8', pad: '#5aa06a', mount: '#9c4f3d', slope: '#c46a4a', lava: '#ff5a2a', core: '#ffd12e', leaf: '#6a9a3a', leafLight: '#9cc25a', palm: '#7aa83e', rock: '#c98d68', rockLight: '#e8b592', boss: 0xffd08a, shot: 0xffffff, weather: 0xffdf9e, dusk: 0xffc9a8 }
];
export type Theme = (typeof THEMES)[number];
