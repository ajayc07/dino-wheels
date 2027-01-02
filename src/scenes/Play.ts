import Phaser from 'phaser';
import { WORLD, LAKE, VOLCANO, EGGS_TOTAL, EGGS_FOR_BOSS, BOSS_HITS, POWER_FULL, MEGA_MS, SPEED, JUMP_MS, DINO_KINDS, DINO_COLORS, THEMES, islandDist, isWater } from '../config';
import { ISLAND_SCALE, makeIsland } from '../art';
import { input, pollInput, swallow, rumble } from '../input';
import { save, persist, addPlay, timeLeft } from '../save';
import { sfx, engine, setTense, toggleMute } from '../audio';
import { tune, help, startPace, played, success, knocked, steer, solidSize } from '../adapt';

type Img = Phaser.GameObjects.Image;
interface Solid { x: number; y: number; r: number; img?: Img; rock?: boolean }
interface Egg { img: Img; x: number; y: number; hp: number; kind: number; color: number; cool: number; first?: boolean }
interface Critter { img: Img; x: number; y: number; hp: number; vx: number; vy: number; t: number }
interface Shot { img: Img; vx: number; vy: number; life: number }
interface Coin { img: Img; x: number; y: number; vx: number; vy: number; age: number }
interface Ball { img: Img; vx: number; vy: number; life: number }
interface Follower { img: Img; base: number }

const START = { x: WORLD.cx, y: WORLD.cy + 630 };
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const rand = Phaser.Math.FloatBetween;

/** Learn mode: one control per lesson. */
export const LESSONS = [
  { id: 'move', need: 3 },
  { id: 'jump', need: 3 },
  { id: 'shoot', need: 3 },
  { id: 'turbo', need: 2 }
] as const;
export type LessonId = (typeof LESSONS)[number]['id'];

export class Play extends Phaser.Scene {
  px = START.x; py = START.y;
  hatched = 0; power = 0; megaLeft = 0; flyLeft = 0; jumpLeft = 0;
  guideMode = false; lesson = 0; lessonCount = 0; lessonIdle = 0; lessonWait = 0; guideDone = false;
  private guideTarget?: Img;
  private goal?: { x: number; y: number };
  private still = 0; private unsaved = 0;
  private fightMs = 0; private fightPlayed = 0;
  bossHp = 0; bossMax = BOSS_HITS; bossOn = false; won = false; paused = false;
  /** The game paused itself because nobody was playing: anything resumes, and there is no way to the menu. */
  idlePaused = false;
  private heading = 0; private kx = 0; private ky = 0; private turbo = 0; private turboCool = 0;
  private fireCool = 0; private idleFire = 0; private bumpCool = 0; private stepT = 0; private trailT = 0;
  private car!: Img; private shadow!: Img; private arrow!: Img; private flag?: Img; private extra!: Phaser.GameObjects.Container;
  private solids: Solid[] = []; private eggs: Egg[] = []; private critters: Critter[] = [];
  private shots: Shot[] = []; private coins: Coin[] = []; private balls: Ball[] = []; private ramps: Img[] = [];
  private followers: Follower[] = []; private trail: { x: number; y: number }[] = [];
  private boss?: Img; private bossX = 0; private bossY = 0; private bossT = 0; private bossAge = 0;
  private fx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private wasWater = false; private n = 0; winShown = false;

  constructor() { super('Play'); }

  create(data?: { guide?: boolean }): void {
    Object.assign(this, {
      guideMode: !!data?.guide, lesson: 0, lessonCount: 0, lessonIdle: 0, lessonWait: 0, guideDone: false, guideTarget: undefined, goal: undefined, jumpLeft: 0, still: 0, unsaved: 0,
      px: START.x, py: START.y, hatched: 0, power: 0, megaLeft: 0, flyLeft: 0, bossHp: 0, bossOn: false, won: false, paused: false, idlePaused: false,
      heading: -Math.PI / 2, kx: 0, ky: 0, turbo: 0, turboCool: 0, fireCool: 500, idleFire: 0, bumpCool: 0, stepT: 0, trailT: 0,
      winShown: false, solids: [], eggs: [], critters: [], shots: [], coins: [], balls: [], ramps: [], followers: [], trail: [], boss: undefined, bossAge: 0, wasWater: false
    });
    swallow(); startPace();
    this.tweens.resumeAll();
    setTense(false);
    this.n = save.wins % 3;
    makeIsland(this, this.n);
    const theme = THEMES[this.n];
    this.add.image(0, 0, `island-${this.n}`).setOrigin(0).setScale(1 / ISLAND_SCALE).setDepth(-10);
    this.cameras.main.setBounds(0, 0, WORLD.w, WORLD.h);
    this.guideMode ? this.scatterGuide() : this.scatter();
    this.shadow = this.add.image(this.px, this.py, 'shadow');
    this.car = this.add.image(this.px, this.py, `truck${save.paint}`);
    this.extra = this.add.container(0, 0);
    if (save.wins >= 2) this.extra.add(this.add.triangle(0, 0, 0, 0, 34, 10, 0, 22, 0xffe14d).setStrokeStyle(3, 0x1d2430).setOrigin(0));
    if (save.wins >= 3) this.extra.add(this.add.image(8, -18, 'star').setScale(0.3));
    this.arrow = this.add.image(0, 0, 'arrow').setDepth(9000).setVisible(false);
    this.fx = this.add.particles(0, 0, 'bit', { speed: { min: 90, max: 340 }, lifespan: { min: 300, max: 750 }, scale: { start: 1.1, end: 0 }, rotate: { min: 0, max: 360 }, emitting: false }).setDepth(9500);
    this.cameras.main.startFollow(this.car, false, 0.12, 0.12);
    if (theme.dusk) this.add.rectangle(0, 0, WORLD.w, WORLD.h, theme.dusk).setOrigin(0).setDepth(9800).setBlendMode(Phaser.BlendModes.MULTIPLY);
    // Falling snow or drifting sand.
    if (theme.weather) this.add.particles(0, -40, 'spark', { x: { min: 0, max: this.scale.width }, y: 0, lifespan: 6000, speedY: { min: 70, max: 150 }, speedX: { min: -50, max: 30 }, scale: { min: 0.35, max: 0.8 }, alpha: 0.85, frequency: 90, advance: 6000, tint: theme.weather }).setScrollFactor(0).setDepth(9850);
    if (this.guideMode) this.startLesson();
    this.scene.launch('Hud');
    const hidden = () => { if (document.hidden && !this.won && !this.paused) this.setPaused(true); };
    document.addEventListener('visibilitychange', hidden);
    this.events.once('shutdown', () => { document.removeEventListener('visibilitychange', hidden); this.scene.stop('Hud'); engine(0); persist(); });
  }

  /** Somebody is at the controls: input in the last few seconds. Only then does play say anything about him. */
  private get playing(): boolean { return this.still < 5000; }

  // ---------- setup ----------
  private freeSpot(taken: { x: number; y: number }[], gap: number, maxDist = 0.82): { x: number; y: number } {
    for (let i = 0; i < 400; i++) {
      const x = rand(WORLD.cx - WORLD.rx, WORLD.cx + WORLD.rx), y = rand(WORLD.cy - WORLD.ry, WORLD.cy + WORLD.ry);
      if (islandDist(x, y) > maxDist || dist(x, y, LAKE.x, LAKE.y) < LAKE.r + 90 || dist(x, y, VOLCANO.x, VOLCANO.y) < 430 || dist(x, y, START.x, START.y) < 260) continue;
      if (taken.every((t) => dist(x, y, t.x, t.y) > gap)) return { x, y };
    }
    return { x: START.x + rand(-300, 300), y: START.y - rand(200, 400) };
  }
  private scatter(): void {
    const taken: { x: number; y: number }[] = [];
    // First egg is right in front of him: success within seconds.
    this.addEgg(START.x + 330, START.y - 20, 0);
    this.eggs[0].first = true;
    taken.push(this.eggs[0]);
    for (let i = 1; i < EGGS_TOTAL; i++) { const s = this.freeSpot(taken, 430); taken.push(s); this.addEgg(s.x, s.y, i); }
    for (let i = 0; i < 3; i++) {
      const s = this.freeSpot(taken, 260, 0.6); taken.push(s);
      this.ramps.push(this.add.image(s.x, s.y, 'ramp').setDepth(-1).setRotation(Math.atan2(WORLD.cy - s.y, WORLD.cx - s.x)));
    }
    for (let i = 0; i < 70; i++) {
      const s = this.freeSpot(taken, 140, 0.9); taken.push(s);
      const rock = i % 4 === 0;
      // No palm trees on the snow island.
      const key = `${rock ? 'rock' : this.n !== 1 && islandDist(s.x, s.y) > 0.68 ? 'tree1' : 'tree0'}-${this.n}`;
      const img = this.add.image(s.x, s.y, key).setOrigin(0.5, rock ? 0.75 : 0.9).setDepth(s.y);
      this.solids.push({ x: s.x, y: s.y, r: rock ? 42 : 24, img, rock });
    }
    for (let i = 0; i < 45; i++) { const s = this.freeSpot(taken, 80, 0.9); this.addCoin(s.x, s.y, false); }
    for (let i = 0; i < Math.round(tune(6, 9, 12)); i++) this.addCritter();
  }
  private scatterGuide(): void {
    // A calm, empty space around the start, with a few trees further away.
    const taken: { x: number; y: number }[] = [{ x: START.x, y: START.y - 300 }];
    for (let i = 0; i < 45; i++) {
      const s = this.freeSpot(taken, 150, 0.9);
      if (dist(s.x, s.y, START.x, START.y) < 650) continue;
      taken.push(s);
      const rock = i % 4 === 0;
      const key = `${rock ? 'rock' : this.n !== 1 && islandDist(s.x, s.y) > 0.68 ? 'tree1' : 'tree0'}-${this.n}`;
      const img = this.add.image(s.x, s.y, key).setOrigin(0.5, rock ? 0.75 : 0.9).setDepth(s.y);
      this.solids.push({ x: s.x, y: s.y, r: rock ? 42 : 24, img, rock });
    }
  }
  get lessonId(): LessonId | undefined { return LESSONS[this.lesson]?.id; }
  get lessonNeed(): number { return LESSONS[this.lesson]?.need ?? 0; }
  private landSpot(r: number): { x: number; y: number } {
    for (let i = 0; i < 60; i++) {
      const a = rand(0, Math.PI * 2), x = this.px + Math.cos(a) * r, y = this.py + Math.sin(a) * r;
      if (islandDist(x, y) < 0.85 && !isWater(x, y) && dist(x, y, VOLCANO.x, VOLCANO.y) > 380 && this.solids.every((s) => dist(x, y, s.x, s.y) > 110)) return { x, y };
    }
    return { x: START.x + rand(-250, 250), y: START.y - 250 };
  }
  private startLesson(): void {
    this.lessonCount = 0; this.lessonIdle = 0;
    if (this.lessonId === 'move') this.spawnGuideStar();
    if (this.lessonId === 'shoot') for (let i = 0; i < 3; i++) {
      const s = this.landSpot(260 + i * 40);
      this.addEgg(s.x, s.y, i);
      this.eggs[this.eggs.length - 1].hp = 1;
    }
  }
  private spawnGuideStar(): void {
    const s = this.landSpot(380);
    this.guideTarget = this.add.image(s.x, s.y, 'star').setScale(0.9).setDepth(s.y);
    this.tweens.add({ targets: this.guideTarget, scale: 1.15, angle: 20, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  /** One step of the current lesson done. */
  private lessonStep(): void {
    if (!this.guideMode || this.lessonWait > 0 || this.guideDone) return;
    this.lessonCount++; this.lessonIdle = 0;
    const star = this.add.image(this.px, this.py - 60, 'star').setScale(0.2).setDepth(9000);
    this.tweens.add({ targets: star, y: star.y - 110, scale: 0.6, alpha: 0, duration: 800, onComplete: () => star.destroy() });
    sfx.coin();
    if (this.lessonCount < this.lessonNeed) return;
    sfx.win(); rumble(0.6, 300);
    this.burst(this.px, this.py - 40, 0xffe14d, 50);
    this.lessonWait = 2200;
  }
  private updateGuide(ms: number): void {
    if (this.guideDone) return;
    if (this.lessonWait > 0) {
      this.lessonWait -= ms;
      if (this.lessonWait <= 0) {
        this.lesson++;
        if (this.lesson >= LESSONS.length) return this.finishGuide();
        this.startLesson();
      }
      return;
    }
    this.lessonIdle += ms;
    // Never stuck: a TV remote has no Jump or Turbo, and a child may simply not find the button.
    // After three nudges the lesson moves on by itself, with no fuss.
    if (this.lessonIdle > 22000) {
      this.guideTarget?.destroy(); this.guideTarget = undefined;
      this.eggs.forEach((e) => { this.tweens.killTweensOf(e.img); e.img.destroy(); }); this.eggs = [];
      this.lessonWait = 900;
      return;
    }
    const t = this.guideTarget;
    if (t && dist(this.px, this.py, t.x, t.y) < 85) {
      this.tweens.killTweensOf(t); t.destroy(); this.guideTarget = undefined;
      this.lessonStep();
      if (this.lessonCount < this.lessonNeed) this.spawnGuideStar();
    }
  }
  private finishGuide(): void {
    this.guideDone = true;
    save.guided = true; persist();
    sfx.hatch(); sfx.win();
    this.events.emit('guide-done');
    this.time.addEvent({ delay: 250, repeat: 10, callback: () => this.burst(this.px + rand(-400, 400), this.py + rand(-250, 200), Phaser.Display.Color.HSVToRGB(Math.random(), 0.7, 1).color!, 30) });
    this.time.delayedCall(3500, () => this.scene.start('Title'));
  }

  private addEgg(x: number, y: number, i: number): void {
    const color = i % 4;
    const img = this.add.image(x, y, `egg${color}-0`).setOrigin(0.5, 0.85).setDepth(y);
    this.tweens.add({ targets: img, angle: { from: -5, to: 5 }, duration: 380 + i * 20, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.eggs.push({ img, x, y, hp: 3, kind: i % DINO_KINDS.length, color, cool: 0 });
  }
  private addCritter(): void {
    let x = 0, y = 0;
    for (let i = 0; i < 40; i++) {
      x = rand(500, WORLD.w - 500); y = rand(400, WORLD.h - 400);
      if (islandDist(x, y) < 0.85 && !isWater(x, y) && dist(x, y, this.px, this.py) > 620 && dist(x, y, VOLCANO.x, VOLCANO.y) > 380) break;
    }
    const img = this.add.image(x, y, `critter${Phaser.Math.Between(0, 2)}`).setOrigin(0.5, 0.8);
    this.critters.push({ img, x, y, hp: 2, vx: 0, vy: 0, t: 0 });
  }
  private addCoin(x: number, y: number, burst: boolean): void {
    const img = this.add.image(x, y, 'coin').setDepth(y);
    if (this.coins.length >= 120) this.coins.shift()!.img.destroy(); // Uncollected coins must not pile up for ever.
    this.coins.push({ img, x, y, vx: burst ? rand(-190, 190) : 0, vy: burst ? rand(-190, 190) : 0, age: burst ? 0 : 1000 });
  }

  // ---------- frame ----------
  update(_t: number, dms: number): void {
    pollInput();
    if (input.mutePressed) toggleMute();
    if (this.won) return;
    if (this.paused) {
      if (this.idlePaused) { if (input.anyPressed) this.setPaused(false); }
      else if (input.okPressed || input.pausePressed) this.setPaused(false);
      else if (input.backPressed) this.scene.start('Title');
      return;
    }
    if (input.pausePressed) return this.setPaused(true);
    // Grown-ups' daily play time: a calm moon screen when it is used up.
    const real = Math.min(dms, 1000);
    addPlay(real); this.unsaved += real;
    if (this.unsaved > 5000) { this.unsaved = 0; persist(); }
    if (timeLeft() <= 0) { this.scene.start('Rest'); return; }
    // Nobody playing for a while: pause.
    this.still = input.x || input.y || input.fire || input.boost || input.jump ? 0 : this.still + real;
    if (this.still > 120000) { this.still = 0; swallow(); return this.setPaused(true, true); }
    const dt = Math.min(dms, 50) / 1000, ms = dt * 1000;
    // Timing starts after the first hatch: the egg at the start is too easy to tell anything.
    if (!this.guideMode && this.hatched > 0 && this.playing) played(ms);
    if (this.bossOn) { this.fightMs += ms; if (this.playing) this.fightPlayed += ms; }
    this.drive(dt, ms);
    this.cannon(ms);
    this.updateEggs(ms);
    this.updateCritters(dt);
    this.updateShots(dt);
    this.updateCoins(dt);
    this.updateFollowers(dt);
    if (this.bossOn) this.updateBoss(dt, ms);
    if (this.guideMode) this.updateGuide(ms);
    this.updateArrow();
  }

  setPaused(on: boolean, idle = false): void {
    this.paused = on; this.idlePaused = on && idle;
    on ? this.tweens.pauseAll() : this.tweens.resumeAll();
    if (on) engine(0);
  }

  private drive(dt: number, ms: number): void {
    const mega = this.megaLeft > 0, flying = this.flyLeft > 0, air = flying || this.jumpLeft > 0, water = !flying && isWater(this.px, this.py);
    this.turbo = Math.max(0, this.turbo - ms); this.turboCool -= ms; this.bumpCool -= ms;
    if (input.boostPressed && this.turboCool <= 0) {
      this.turbo = 900; this.turboCool = 1500; sfx.boost(); rumble(0.4, 200);
      if (this.lessonId === 'turbo') this.lessonStep();
    }
    // Jump: one hop at a time, so mashing A is harmless.
    if (input.jumpPressed && !air) {
      this.jumpLeft = JUMP_MS; sfx.jump(); rumble(0.3, 90);
      this.burst(this.px, this.py + 10, 0xf4d690, 10);
      if (this.lessonId === 'jump') this.lessonStep();
    }
    let [mx, my] = this.guideMode || !input.analog ? [input.x, input.y] : steer(input.x, input.y, this.goal && this.goal.x - this.px, this.goal && this.goal.y - this.py, (a) => air || this.clearWay(a, mega));
    const moving = Math.hypot(mx, my) > 0.1;
    if (moving) this.heading = Phaser.Math.Angle.RotateTo(this.heading, Math.atan2(my, mx), 9 * dt);
    else if (this.turbo > 0 || flying) { mx = Math.cos(this.heading); my = Math.sin(this.heading); }
    let sp = mega ? SPEED.mega : water ? SPEED.boat : SPEED.truck;
    if (this.turbo > 0) sp *= SPEED.turbo;
    if (flying) sp = SPEED.truck * 1.5;
    this.px += (mx * sp + this.kx) * dt; this.py += (my * sp + this.ky) * dt;
    this.kx *= Math.pow(0.02, dt); this.ky *= Math.pow(0.02, dt);

    // The sea turns him back gently.
    const d = islandDist(this.px, this.py);
    if (d > 1.17) { this.px += (WORLD.cx - this.px) * (d - 1.17) * 0.6; this.py += (WORLD.cy - this.py) * (d - 1.17) * 0.6; }
    if (!air) {
      this.pushOut(VOLCANO.x, VOLCANO.y - 40, 250);
      for (let i = this.solids.length - 1; i >= 0; i--) {
        const s = this.solids[i];
        if (mega && dist(this.px, this.py, s.x, s.y) < 90) {
          if (s.rock) { this.burst(s.x, s.y - 20, 0xbfc6d6, 14); for (let k = 0; k < 3; k++) this.addCoin(s.x, s.y, true); s.img?.destroy(); this.solids.splice(i, 1); sfx.pop(); }
          else if (s.img && !this.tweens.isTweening(s.img)) this.tweens.add({ targets: s.img, angle: 12, duration: 90, yoyo: true, repeat: 1 });
          continue;
        }
        if (this.pushOut(s.x, s.y, this.blockRadius(s)) && this.bumpCool <= 0 && this.turbo > 0) { this.bumpCool = 300; sfx.bump(); }
      }
      for (const r of this.ramps) {
        if (!mega && moving && dist(this.px, this.py, r.x, r.y) < 70) {
          this.flyLeft = 2400; this.heading = r.rotation; sfx.boost(); sfx.win(); rumble(0.6, 300);
          if (this.coins.length < 60) for (let k = 1; k <= 8; k++) this.addCoin(r.x + Math.cos(r.rotation) * k * 110, r.y + Math.sin(r.rotation) * k * 110, false);
        }
      }
    }
    if (water !== this.wasWater) { this.wasWater = water; sfx.splash(); this.burst(this.px, this.py, 0xd8f6ff, 18); }
    if (this.jumpLeft > 0) { this.jumpLeft -= ms; if (this.jumpLeft <= 0) this.land(mega); }
    if (this.flyLeft > 0) { this.flyLeft -= ms; if (this.flyLeft <= 0) { sfx.stomp(); this.burst(this.px, this.py, 0xf4d690, 16); rumble(0.7, 160); } }
    if (this.megaLeft > 0) {
      this.megaLeft -= ms;
      this.stepT += ms;
      if (moving && this.stepT > 280) { this.stepT = 0; sfx.stomp(); this.cameras.main.shake(90, 0.004); rumble(0.3, 80); }
      if (this.megaLeft <= 0) { this.power = 0; sfx.splash(); this.burst(this.px, this.py, 0xffffff, 26); this.cameras.main.zoomTo(1, 500); }
    }
    this.drawCar(mega, this.flyLeft > 0, water);
    engine(moving || this.turbo > 0 ? (this.turbo > 0 || flying ? 1 : 0.5) : 0);

    this.trailT += ms;
    if (this.trailT > 40) {
      this.trailT = 0;
      const last = this.trail[0];
      if (!last || dist(last.x, last.y, this.px, this.py) > 6) { this.trail.unshift({ x: this.px, y: this.py }); if (this.trail.length > 400) this.trail.pop(); }
      if (moving && (this.turbo > 0 || save.wins >= 1)) {
        const tint = save.wins >= 1 ? Phaser.Display.Color.HSVToRGB((this.time.now / 900) % 1, 0.7, 1).color! : 0xffffff;
        const p = this.add.image(this.px - Math.cos(this.heading) * 60, this.py - Math.sin(this.heading) * 60, 'spark').setTint(tint).setScale(1.8).setDepth(this.py - 2);
        this.tweens.add({ targets: p, scale: 0, alpha: 0, duration: 450, onComplete: () => p.destroy() });
      }
    }
  }

  private blockRadius(s: Solid): number { return (s.r + 30) * solidSize(); }
  /** Nothing solid between the truck and the goal (looking at most 300 px) when heading at this angle. */
  private clearWay(angle: number, mega: boolean): boolean {
    const dx = Math.cos(angle), dy = Math.sin(angle), far = this.goal ? Math.min(300, dist(this.px, this.py, this.goal.x, this.goal.y)) : 300;
    const hits = (x: number, y: number, r: number) => {
      const along = (x - this.px) * dx + (y - this.py) * dy;
      // Behind him, or only touching while he drives away, is not in the way.
      if (along <= 0) return false;
      const near = Math.min(along, far);
      return dist(this.px + dx * near, this.py + dy * near, x, y) < r;
    };
    // The giant robot smashes trees and rocks; only the volcano stops it.
    return !hits(VOLCANO.x, VOLCANO.y - 40, 250) && (mega || !this.solids.some((s) => hits(s.x, s.y, this.blockRadius(s))));
  }

  /** Landing from a jump stomps whatever is close by. */
  private land(mega: boolean): void {
    const r = mega ? 240 : 110;
    sfx.stomp(); rumble(mega ? 0.9 : 0.5, 140);
    this.cameras.main.shake(mega ? 220 : 90, mega ? 0.01 : 0.004);
    this.burst(this.px, this.py + 10, isWater(this.px, this.py) ? 0xd8f6ff : 0xf4d690, mega ? 40 : 16);
    for (let i = this.critters.length - 1; i >= 0; i--) if (dist(this.px, this.py, this.critters[i].x, this.critters[i].y) < r) this.hurtCritter(i, 9);
    for (let i = this.eggs.length - 1; i >= 0; i--) if (dist(this.px, this.py, this.eggs[i].x, this.eggs[i].y) < r && this.eggs[i].cool <= 0) { this.eggs[i].cool = 450; this.hurtEgg(i); }
    if (this.bossOn && dist(this.px, this.py, this.bossX, this.bossY) < r + 110) this.hurtBoss(mega ? 4 : 2);
  }

  private drawCar(mega: boolean, flying: boolean, water: boolean): void {
    const bob = input.x || input.y ? Math.sin(this.time.now / 45) * 1.5 : Math.sin(this.time.now / 300);
    const hop = this.jumpLeft > 0 ? Math.sin((1 - this.jumpLeft / JUMP_MS) * Math.PI) * (mega ? 70 : 90) : 0;
    const lift = flying ? Math.sin((1 - this.flyLeft / 2400) * Math.PI) * 110 : hop;
    this.shadow.setPosition(this.px, this.py + (mega ? 40 : 14)).setScale((mega ? 1.6 : 1) * (1 - lift / 260)).setVisible(!water || lift > 0);
    if (mega) {
      const squash = 1 + Math.sin(this.time.now / 90) * 0.02;
      this.car.setTexture(`mega${save.paint}`).setRotation(0).setScale(1, squash).setFlipX(Math.cos(this.heading) < -0.1).setPosition(this.px, this.py - 50 - lift);
      this.car.setAlpha(this.megaLeft < 2500 && Math.floor(this.time.now / 120) % 2 ? 0.6 : 1);
    } else {
      this.car.setTexture(`${flying ? 'fly' : water ? 'boat' : 'truck'}${save.paint}`).setFlipX(false).setAlpha(1)
        .setRotation(this.heading).setScale(1 + lift / 400).setPosition(this.px, this.py - lift + bob);
    }
    this.car.setDepth(lift > 0 ? 8000 : this.py);
    this.extra.setVisible(!mega).setPosition(this.car.x - 16, this.car.y - 46).setDepth(this.car.depth + 1);
  }

  private pushOut(x: number, y: number, r: number): boolean {
    const d = dist(this.px, this.py, x, y);
    if (d >= r || d === 0) return false;
    this.px = x + ((this.px - x) / d) * r; this.py = y + ((this.py - y) / d) * r;
    return true;
  }

  // ---------- shooting ----------
  private target(range: number): { x: number; y: number } | undefined {
    let best: { x: number; y: number } | undefined, bd = range;
    const look = (x: number, y: number, bonus = 0) => { const d = dist(this.px, this.py, x, y) - bonus; if (d < bd) { bd = d; best = { x, y }; } };
    if (this.boss && this.bossOn) look(this.bossX, this.bossY - 60, 200);
    for (const c of this.critters) look(c.x, c.y - 24);
    for (const e of this.eggs) look(e.x, e.y - 34);
    return best;
  }
  private cannon(ms: number): void {
    this.fireCool -= ms; this.idleFire += ms;
    if (input.fire) this.idleFire = 0;
    if (this.fireCool > 0) return;
    if (input.fire) this.shoot(this.target(tune(620, 520, 520)), 230);
    // If he only drives, the cannon still helps after a while.
    else if (!this.guideMode && this.idleFire > tune(1200, 3500, 5000)) { const t = this.target(tune(420, 300, 300)); if (t) this.shoot(t, tune(600, 900, 900)); }
  }
  private shoot(t: { x: number; y: number } | undefined, cool: number): void {
    this.fireCool = cool;
    const oy = this.megaLeft > 0 ? this.py - 70 : this.py - 8;
    const a = t ? Math.atan2(t.y - oy, t.x - this.px) : this.heading;
    for (const off of this.megaLeft > 0 ? [-0.22, 0, 0.22] : [0]) {
      const img = this.add.image(this.px + Math.cos(a) * 46, oy + Math.sin(a) * 46, this.megaLeft > 0 ? 'lavaball' : 'bubble').setDepth(8500).setScale(this.megaLeft > 0 ? 0.7 : 1);
      this.shots.push({ img, vx: Math.cos(a + off) * 720, vy: Math.sin(a + off) * 720, life: 0.8 });
    }
    sfx.shoot();
  }
  private updateShots(dt: number): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.life -= dt; s.img.x += s.vx * dt; s.img.y += s.vy * dt;
      const { x, y } = s.img;
      let hit = false;
      if (this.bossOn && this.boss && dist(x, y, this.bossX, this.bossY - 70) < 110) { this.hurtBoss(1); hit = true; }
      for (let k = this.critters.length - 1; !hit && k >= 0; k--) if (dist(x, y, this.critters[k].x, this.critters[k].y - 24) < 46) { this.hurtCritter(k, 1); hit = true; }
      for (let k = this.eggs.length - 1; !hit && k >= 0; k--) if (dist(x, y, this.eggs[k].x, this.eggs[k].y - 34) < 44) { this.hurtEgg(k); hit = true; }
      if (hit || s.life <= 0) { this.burst(x, y, 0x9fe8ff, 5); s.img.destroy(); this.shots.splice(i, 1); }
    }
  }

  // ---------- eggs and dinos ----------
  private updateEggs(ms: number): void {
    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const e = this.eggs[i];
      e.cool -= ms;
      if (this.jumpLeft <= 0 && this.flyLeft <= 0 && !this.guideMode && dist(this.px, this.py, e.x, e.y - 10) < (this.megaLeft > 0 ? 110 : 68)) {
        this.pushOut(e.x, e.y - 10, this.megaLeft > 0 ? 0 : 68);
        if (e.cool <= 0) { e.cool = 450; this.hurtEgg(i); }
      }
    }
  }
  private hurtEgg(i: number): void {
    const e = this.eggs[i];
    e.hp--; e.cool = Math.max(e.cool, 150);
    sfx.crack();
    this.burst(e.x, e.y - 40, 0xfff6dd, 7);
    if (e.hp > 0) { e.img.setTexture(`egg${e.color}-${3 - e.hp}`); this.tweens.add({ targets: e.img, scale: 1.25, duration: 80, yoyo: true }); return; }
    this.eggs.splice(i, 1);
    this.tweens.killTweensOf(e.img); e.img.destroy();
    this.burst(e.x, e.y - 40, Phaser.Display.Color.HexStringToColor(DINO_COLORS[e.color]).color, 34);
    this.hatched++; save.hatched++;
    // Not judged: the first egg, and one the cannon opens while he is away.
    if (!this.guideMode && this.hatched > 1 && !e.first && this.playing) success(5000); else startPace();
    persist();
    this.addFollower(DINO_KINDS[e.kind], Phaser.Math.Between(0, DINO_COLORS.length - 1), e.x, e.y);
    sfx.hatch(); rumble(0.6, 250);
    for (let k = 0; k < 5; k++) this.addCoin(e.x, e.y - 20, true);
    if (this.lessonId === 'shoot') this.lessonStep();
    if (!this.guideMode && this.hatched === EGGS_FOR_BOSS) this.wakeBoss();
  }
  private addFollower(kind: string, color: number, x: number, y: number): void {
    const img = this.add.image(x, y, `${kind}${color}`).setOrigin(0.5, 0.85).setScale(0).setDepth(y);
    this.tweens.add({ targets: img, scale: 0.85, duration: 450, ease: 'Back.out' });
    this.followers.push({ img, base: 0.85 });
  }
  private updateFollowers(dt: number): void {
    let k = 0, acc = 0, want = 100;
    for (let i = 0; i < this.followers.length; i++) {
      while (k < this.trail.length - 1 && acc < want) { acc += dist(this.trail[k].x, this.trail[k].y, this.trail[k + 1].x, this.trail[k + 1].y); k++; }
      const goal = this.trail[k] ?? { x: this.px - 70 * (i + 1), y: this.py };
      const f = this.followers[i].img;
      const dx = goal.x - f.x, dy = goal.y - f.y, d = Math.hypot(dx, dy);
      if (d > 3) { f.x += dx * Math.min(1, 6 * dt); f.y += dy * Math.min(1, 6 * dt); if (Math.abs(dx) > 4) f.setFlipX(dx < 0); }
      f.setOrigin(0.5, 0.85 + (d > 8 ? Math.abs(Math.sin(this.time.now / 110 + i)) * 0.14 : 0));
      f.setDepth(f.y);
      want += 74;
    }
  }

  // ---------- critters, coins, power ----------
  private updateCritters(dt: number): void {
    const mega = this.megaLeft > 0;
    for (let i = this.critters.length - 1; i >= 0; i--) {
      const c = this.critters[i];
      c.t -= dt;
      const d = dist(this.px, this.py, c.x, c.y);
      if (c.t <= 0) {
        c.t = rand(1, 2.5);
        const a = d < 420 ? Math.atan2(this.py - c.y, this.px - c.x) : rand(0, 6.28);
        const sp = d < 420 ? tune(45, 80, 125) : 50;
        c.vx = Math.cos(a) * sp; c.vy = Math.sin(a) * sp;
      }
      const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
      if (isWater(nx, ny)) { c.vx *= -1; c.vy *= -1; } else { c.x = nx; c.y = ny; }
      c.img.setPosition(c.x, c.y - Math.abs(Math.sin(this.time.now / 160 + i)) * 10).setDepth(c.y).setFlipX(c.vx < 0);
      if (this.flyLeft <= 0 && this.jumpLeft <= 0 && d < (mega ? 120 : 70)) {
        if (mega || this.turbo > 0) this.hurtCritter(i, 9);
        else if (this.bumpCool <= 0) {
          this.bumpCool = 700; sfx.bump(); rumble(0.5, 150);
          const a = Math.atan2(this.py - c.y, this.px - c.x);
          const push = tune(220, 620, 620); if (this.playing) knocked();
          this.kx = Math.cos(a) * push; this.ky = Math.sin(a) * push; c.vx = -Math.cos(a) * 90; c.vy = -Math.sin(a) * 90; c.t = 1;
        }
      }
    }
  }
  private hurtCritter(i: number, dmg: number): void {
    const c = this.critters[i];
    c.hp -= dmg;
    if (c.hp > 0) { sfx.hit(); c.img.setTintFill(0xffffff); this.time.delayedCall(80, () => c.img.active && c.img.clearTint()); return; }
    this.burst(c.x, c.y - 30, 0xb9a6e8, 18);
    for (let k = 0; k < 3; k++) this.addCoin(c.x, c.y - 20, true);
    c.img.destroy(); this.critters.splice(i, 1);
    sfx.pop(); rumble(0.3, 90);
    this.time.delayedCall(5000, () => { if (this.scene.isActive() && !this.guideMode && this.critters.length < Math.round(tune(6, 9, 12))) this.addCritter(); });
  }
  private updateCoins(dt: number): void {
    const reach = this.megaLeft > 0 || this.flyLeft > 0 ? 220 : 130;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += dt * 1000;
      const d = dist(this.px, this.py, c.x, c.y);
      if (c.age > 350 && d < reach) { const pull = 900 * dt / Math.max(d, 1); c.x += (this.px - c.x) * pull; c.y += (this.py - c.y) * pull; }
      else { c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= Math.pow(0.04, dt); c.vy *= Math.pow(0.04, dt); }
      c.img.setPosition(c.x, c.y).setScale(Math.abs(Math.cos(this.time.now / 260 + i)) * 0.5 + 0.5, 1).setDepth(c.y);
      if (c.age > 350 && d < 52) {
        c.img.destroy(); this.coins.splice(i, 1);
        sfx.coin();
        if (this.megaLeft <= 0 && ++this.power >= POWER_FULL) this.goMega();
      }
    }
    // Keep the island stocked so the power bar can always fill again.
    if (!this.guideMode && this.coins.length < 20) { const s = this.freeSpot([], 0, 0.9); if (dist(s.x, s.y, this.px, this.py) > 500) this.addCoin(s.x, s.y, false); }
  }
  private goMega(): void {
    this.power = POWER_FULL; this.megaLeft = MEGA_MS; this.flyLeft = 0;
    sfx.mega(); sfx.roar(); rumble(1, 600);
    this.cameras.main.flash(350, 255, 240, 160); this.cameras.main.zoomTo(0.88, 500);
    this.burst(this.px, this.py - 50, 0xffd23d, 60);
  }

  // ---------- boss ----------
  private wakeBoss(): void {
    this.bossOn = true; this.bossHp = this.bossMax = Math.round(tune(26, BOSS_HITS, 60)); startPace(30000); this.fightMs = this.fightPlayed = 0; this.bossT = 3; this.bossAge = 0;
    this.bossX = VOLCANO.x; this.bossY = VOLCANO.y + 330;
    setTense(true); sfx.roar(); rumble(1, 700);
    this.cameras.main.shake(700, 0.01);
    this.burst(VOLCANO.x, VOLCANO.y - 250, 0xff7b1c, 60);
    this.solids = this.solids.filter((s) => { const near = dist(s.x, s.y, this.bossX, this.bossY) < 420; if (near) s.img?.destroy(); return !near; });
    this.boss = this.add.image(VOLCANO.x, VOLCANO.y - 220, 'lava').setOrigin(0.5, 0.9).setScale(0.2).setDepth(this.bossY).setTint(THEMES[this.n].boss);
    this.tweens.add({ targets: this.boss, y: this.bossY, scale: 1, duration: 1400, ease: 'Bounce.out' });
  }
  private updateBoss(dt: number, ms: number): void {
    const b = this.boss!;
    this.bossAge += ms;
    if (this.bossAge < 1500) return;
    const tx = VOLCANO.x + Math.sin(this.bossAge / 2600) * 330, ty = VOLCANO.y + 330 + Math.sin(this.bossAge / 1700) * 70;
    this.bossX += (tx - this.bossX) * dt; this.bossY += (ty - this.bossY) * dt;
    b.setPosition(this.bossX, this.bossY - Math.abs(Math.sin(this.bossAge / 220)) * 10).setFlipX(this.px < this.bossX).setDepth(this.bossY);
    this.bossT -= dt;
    const d = dist(this.px, this.py, this.bossX, this.bossY - 40);
    if (this.bossT <= 0 && d < 720) {
      this.bossT = tune(5.5, 2.3, 1.6);
      const fast = tune(150, 260, 340);
      const a = Math.atan2(this.py - (this.bossY - 130), this.px - this.bossX);
      this.balls.push({ img: this.add.image(this.bossX, this.bossY - 130, 'lavaball').setDepth(8600).setTint(THEMES[this.n].shot), vx: Math.cos(a) * fast, vy: Math.sin(a) * fast, life: 3 });
      sfx.honk();
    }
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const l = this.balls[i];
      l.life -= dt; l.img.x += l.vx * dt; l.img.y += l.vy * dt; l.img.angle += 200 * dt;
      const hit = this.flyLeft <= 0 && this.jumpLeft <= 0 && dist(l.img.x, l.img.y, this.px, this.py) < 55;
      if (hit && this.megaLeft <= 0) { if (this.playing) knocked(); const shove = tune(1.5, 2.4, 2.4); this.kx = l.vx * shove; this.ky = l.vy * shove; sfx.bump(); rumble(0.8, 250); this.cameras.main.shake(150, 0.008); }
      if (hit || l.life <= 0) { this.burst(l.img.x, l.img.y, 0xff8a2a, 12); l.img.destroy(); this.balls.splice(i, 1); }
    }
    if (d < 130 && this.flyLeft <= 0 && this.jumpLeft <= 0) {
      if (this.megaLeft > 0 && this.bumpCool <= 0) { this.bumpCool = 800; this.hurtBoss(4); sfx.stomp(); }
      this.pushOut(this.bossX, this.bossY - 40, 130);
    }
  }
  private hurtBoss(n: number): void {
    if (!this.bossOn || this.bossAge < 1500) return;
    this.bossHp -= n; sfx.hit();
    const b = this.boss!;
    b.setTintFill(0xffffff); this.time.delayedCall(70, () => b.active && b.clearTint().setTint(THEMES[this.n].boss));
    if (this.bossHp % 7 === 0) { for (let k = 0; k < 5; k++) this.addCoin(this.bossX, this.bossY, true); }
    if (this.bossHp <= 0) this.win();
  }
  private win(): void {
    this.bossOn = false; this.won = true; this.megaLeft = 0; this.flyLeft = 0;
    // Quick only if he played most of the fight. A stronger boss gets more time.
    if (this.playing && this.fightPlayed > this.fightMs / 2) success(12000 * Math.max(1, this.bossMax / BOSS_HITS));
    this.balls.forEach((l) => l.img.destroy()); this.balls = [];
    setTense(false); engine(0); sfx.roar(); rumble(0.8, 500);
    this.arrow.setVisible(false);
    this.drawCar(false, false, isWater(this.px, this.py));
    this.cameras.main.stopFollow();
    this.cameras.main.pan(this.bossX, this.bossY - 40, 700, 'Sine.easeInOut');
    this.cameras.main.zoomTo(1, 700);
    // The grumpy boss shrinks into a happy baby and joins the family.
    this.tweens.add({ targets: this.boss, scale: 0, angle: 720, duration: 1200, onComplete: () => {
      this.boss?.destroy();
      this.burst(this.bossX, this.bossY - 60, 0xffe14d, 80);
      this.addFollower('rex', 4, this.bossX, this.bossY);
      sfx.win();
      save.wins++; persist();
      this.time.delayedCall(900, () => { this.winShown = true; this.events.emit('won'); });
    } });
    this.time.addEvent({ delay: 280, repeat: 24, callback: () => {
      this.burst(this.bossX + rand(-500, 500), this.bossY + rand(-330, 130), Phaser.Display.Color.HSVToRGB(Math.random(), 0.7, 1).color!, 30);
    } });
  }

  private updateArrow(): void {
    let goal: { x: number; y: number } | undefined, bd = Infinity;
    if (this.guideTarget) goal = this.guideTarget;
    else if (this.bossOn) goal = { x: this.bossX, y: this.bossY };
    else for (const e of this.eggs) { const d = dist(this.px, this.py, e.x, e.y); if (d < bd) { bd = d; goal = e; } }
    this.goal = goal;
    if (this.won || !goal || dist(this.px, this.py, goal.x, goal.y) < (this.guideMode ? 200 : 330)) { this.arrow.setVisible(false); return; }
    const a = Math.atan2(goal.y - this.py, goal.x - this.px), r = 140 + Math.sin(this.time.now / 160) * 10;
    this.arrow.setVisible(true).setPosition(this.px + Math.cos(a) * r, this.py + Math.sin(a) * r).setRotation(a).setScale(1 + 0.4 * help());
  }
  private burst(x: number, y: number, tint: number, n: number): void {
    this.fx.setParticleTint(tint);
    this.fx.explode(n, x, y);
  }
  get eggsLeft(): number { return this.eggs.length; }
}
