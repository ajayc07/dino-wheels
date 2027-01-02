import Phaser from 'phaser';
import { Play, LESSONS } from './Play';
import { buildCoach } from '../coach';
import { EGGS_FOR_BOSS, POWER_FULL, MEGA_MS } from '../config';
import { input, swallow } from '../input';
import { toggleMute, sfx } from '../audio';
import { save, timeLeft } from '../save';

/** Outline and backing of the touch controls, so white parts also show on snow and sand. */
const DARK = 0x1d2430;
/** Radius of the touch stick's base. */
const STICK_R = 90;

/** Counters, power bar, touch controls, pause and the win screen. */
export class Hud extends Phaser.Scene {
  private play!: Play;
  private eggIcons: Phaser.GameObjects.Image[] = [];
  private bars!: Phaser.GameObjects.Graphics;
  private pad!: Phaser.GameObjects.Graphics;
  private pauseLayer!: Phaser.GameObjects.Container;
  private resume!: Phaser.GameObjects.Container; private home!: Phaser.GameObjects.Container;
  private stick?: { id: number; x: number; y: number };
  private buttons: { x: number; y: number; r: number; key: 'fire' | 'boost' | 'jump'; img: Phaser.GameObjects.Container }[] = [];
  private winReady = false;
  private coach?: Phaser.GameObjects.Container; private coachKey = ''; private dots!: Phaser.GameObjects.Graphics;
  private ripple!: Phaser.GameObjects.Graphics; private nudgeAt = 0;
  private tapped = new Set<string>();
  private moon!: Phaser.GameObjects.Graphics;
  private drawSound!: () => void; private mutedShown = false;

  constructor() { super('Hud'); }

  create(): void {
    this.play = this.scene.get('Play') as Play;
    const w = this.scale.width, h = this.scale.height;
    this.eggIcons = []; this.buttons = []; this.stick = undefined; this.winReady = false; this.coach = undefined; this.coachKey = ''; this.nudgeAt = 6000;
    Object.assign(input.touch, { x: 0, y: 0, fire: false, boost: false, jump: false, tap: false });
    if (!this.play.guideMode) for (let i = 0; i < EGGS_FOR_BOSS; i++) this.eggIcons.push(this.add.image(40 + i * 44, 46, 'egg0-0').setScale(0.55));
    this.bars = this.add.graphics();
    this.pad = this.add.graphics();
    const round = (x: number, y: number, label: 'pause' | 'sound', tap: () => void) => {
      const g = this.add.graphics({ x, y });
      const draw = () => {
        g.clear(); g.fillStyle(DARK, 0.7); g.fillCircle(0, 0, 30); g.lineStyle(3, 0xffffff); g.strokeCircle(0, 0, 30); g.lineStyle(4, DARK); g.strokeCircle(0, 0, 33); g.fillStyle(0xffffff);
        if (label === 'pause') { g.fillRect(-10, -12, 7, 24); g.fillRect(4, -12, 7, 24); }
        else { g.fillTriangle(-4, 0, 10, -14, 10, 14); g.fillRect(-14, -6, 9, 12); if (save.muted) { g.lineStyle(6, 0xff5a4a); g.lineBetween(-16, 16, 16, -16); } }
      };
      draw();
      if (label === 'sound') { this.drawSound = draw; this.mutedShown = save.muted; }
      g.setInteractive(new Phaser.Geom.Circle(0, 0, 38), Phaser.Geom.Circle.Contains).on('pointerdown', () => { tap(); draw(); });
    };
    round(w - 50, 46, 'pause', () => { input.touch.pause = true; });
    round(w - 124, 46, 'sound', () => { toggleMute(); });

    const button = (x: number, y: number, r: number, key: 'fire' | 'boost' | 'jump', color: number, icon: string) => {
      const c = this.add.container(x, y, [
        this.add.circle(0, 0, r, DARK, 0.5), this.add.circle(0, 0, r, color, 0.8).setStrokeStyle(6, 0xffffff), this.add.circle(0, 0, r + 5).setStrokeStyle(5, DARK),
        this.add.image(0, 0, icon).setScale(icon === 'bubble' ? r / 34 : r / 60)
      ]);
      this.buttons.push({ x, y, r: r + 20, key, img: c });
    };
    // Right thumb: big green Jump, blue Shoot beside it, orange Turbo above.
    const k = save.btn;
    button(w - 115 * k, h - 115 * k, 74 * k, 'jump', 0x39b54a, 'up');
    button(w - 285 * k, h - 90 * k, 62 * k, 'fire', 0x2f9fe8, 'bubble');
    button(w - 130 * k, h - 290 * k, 52 * k, 'boost', 0xff8a1f, 'arrow');
    this.ripple = this.add.graphics();
    // A small moon in the last minute of today's play time.
    this.moon = this.add.graphics({ x: w / 2, y: h - 48 }).setVisible(false);
    this.moon.fillStyle(0x1a237e); this.moon.fillCircle(0, 0, 30); this.moon.fillStyle(0xfff59d); this.moon.fillCircle(0, 0, 22); this.moon.fillStyle(0x1a237e); this.moon.fillCircle(10, -6, 18);
    this.dots = this.add.graphics();

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) input.device = 'touch';
      if (this.play.idlePaused) { input.touch.tap = true; return; }
      const b = this.buttons.find((k) => Phaser.Math.Distance.Between(p.x, p.y, k.x, k.y) < k.r);
      // A very quick tap can start and end between two frames: remember it.
      if (b && input.device === 'touch') { this.tapped.add(b.key); return; }
      if (p.x < w * 0.62 && p.y > 100 && !this.stick && !this.play.paused) this.stick = { id: p.id, x: p.x, y: p.y };
    });
    const up = (p: Phaser.Input.Pointer) => { if (this.stick?.id === p.id) this.stick = undefined; };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);

    this.resume = this.bigButton(w / 2 - 130, h / 2, 0x39b54a, 'play', () => this.play.setPaused(false));
    this.home = this.bigButton(w / 2 + 130, h / 2, 0xe8432e, 'home', () => this.play.scene.start('Title'));
    this.pauseLayer = this.add.container(0, 0, [
      this.add.rectangle(w / 2, h / 2, w, h, 0x0d2b4a, 0.7),
      this.resume, this.home
    ]).setVisible(false);
    if (this.play.won && !this.play.bossOn && this.play.hatched >= EGGS_FOR_BOSS && this.play.winShown) this.showWin();
    else this.play.events.once('won', this.showWin, this);
    this.play.events.once('guide-done', this.showGuideDone, this);
    this.events.once('shutdown', () => {
      this.play.events.off('won', this.showWin, this); this.play.events.off('guide-done', this.showGuideDone, this);
      Object.assign(input.touch, { x: 0, y: 0, fire: false, boost: false, jump: false, pause: false }); // or a held finger keeps steering the title screen
    });
  }

  private bigButton(x: number, y: number, color: number, kind: 'play' | 'home', tap: () => void): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(color); g.fillCircle(0, 0, 90); g.lineStyle(8, 0xffffff); g.strokeCircle(0, 0, 90); g.fillStyle(0xffffff);
    if (kind === 'play') g.fillTriangle(-26, -40, -26, 40, 44, 0);
    else { g.fillTriangle(-48, -4, 0, -48, 48, -4); g.fillRect(-30, -6, 60, 46); }
    // Small A / B hint for the controller.
    const hint = this.add.text(0, 128, kind === 'play' ? 'A' : 'B', { fontFamily: 'Arial Black, Arial', fontSize: '36px', color: '#fff', stroke: '#1d2430', strokeThickness: 8 }).setOrigin(0.5);
    const c = this.add.container(x, y, [g, hint]);
    g.setInteractive(new Phaser.Geom.Circle(0, 0, 100), Phaser.Geom.Circle.Contains).on('pointerdown', tap);
    return c;
  }

  private showWin(): void {
    const w = this.scale.width, h = this.scale.height;
    const star = this.add.image(w / 2, 190, 'star').setScale(0);
    this.tweens.add({ targets: star, scale: 2.4, angle: 360, duration: 800, ease: 'Back.out' });
    const again = this.bigButton(w / 2, h - 170, 0x39b54a, 'play', () => this.again());
    again.setScale(0);
    this.tweens.add({ targets: again, scale: 1, delay: 1800, duration: 300, onComplete: () => { swallow(); this.winReady = true; } });
  }
  private showGuideDone(): void {
    const w = this.scale.width, h = this.scale.height;
    this.coach?.destroy(); this.coach = undefined; this.coachKey = 'done';
    for (let i = 0; i < 4; i++) {
      const st = this.add.image(w / 2 + (i - 1.5) * 150, h / 2 - 40, 'star').setScale(0);
      this.tweens.add({ targets: st, scale: 1.4, angle: 360, delay: i * 250, duration: 600, ease: 'Back.out', onStart: () => sfx.coin() });
    }
  }
  /** Learn-mode card, progress dots and nudges. */
  private updateCoach(): void {
    const p = this.play, w = this.scale.width, h = this.scale.height;
    this.dots.clear(); this.ripple.clear();
    if (!p.guideMode || p.guideDone || !p.lessonId) return;
    const celebrating = p.lessonWait > 0;
    const key = `${input.device}-${p.lesson}-${celebrating}`;
    if (key !== this.coachKey) {
      this.coachKey = key; this.coach?.destroy();
      this.nudgeAt = 6000;
      if (celebrating) {
        const star = this.add.image(0, 0, 'star').setScale(0);
        this.tweens.add({ targets: star, scale: 1.7, angle: 360, duration: 700, ease: 'Back.out' });
        this.coach = this.add.container(w / 2, 118, [star]);
      } else this.coach = buildCoach(this, w / 2, 118, input.device, p.lessonId, save.paint);
    }
    // Lesson dots: which lesson he is on; big dots: steps of this lesson done.
    LESSONS.forEach((_, i) => {
      const x = w / 2 - 45 + i * 30;
      this.dots.fillStyle(DARK, 0.5); this.dots.fillCircle(x, 238, 9);
      this.dots.fillStyle(i < p.lesson ? 0xffd12e : 0xffffff, i <= p.lesson ? 1 : 0.35);
      this.dots.fillCircle(x, 238, 9);
      this.dots.lineStyle(3, DARK); this.dots.strokeCircle(x, 238, 10.5);
    });
    if (!celebrating) for (let i = 0; i < p.lessonNeed; i++) {
      const x = w / 2 - (p.lessonNeed - 1) * 24 + i * 48;
      this.dots.lineStyle(4, 0xffffff); this.dots.fillStyle(i < p.lessonCount ? 0xffd12e : 0x0d2b4a, i < p.lessonCount ? 1 : 0.6);
      this.dots.fillCircle(x, 274, 16); this.dots.strokeCircle(x, 274, 16);
      this.dots.lineStyle(3, DARK); this.dots.strokeCircle(x, 274, 19.5);
    }
    if (celebrating) return;
    // Nothing happening for a while: bounce the card and ring a bell.
    if (p.lessonIdle > this.nudgeAt) {
      this.nudgeAt = p.lessonIdle + 6000; sfx.ding();
      if (this.coach) this.tweens.add({ targets: this.coach, scale: 1.12, duration: 160, yoyo: true, repeat: 2 });
    }
    // On a tablet, ripples point at the real on-screen control.
    if (input.device === 'touch') {
      const t = (this.time.now % 1000) / 1000;
      const spot = p.lessonId === 'move' ? { x: this.stick?.x ?? 150, y: this.stick?.y ?? h - 150, r: 90 }
        : this.buttons.find((b) => b.key === (p.lessonId === 'jump' ? 'jump' : p.lessonId === 'shoot' ? 'fire' : 'boost'));
      if (spot) {
        const r = (spot.r - 10) + t * 60;
        this.ripple.lineStyle(8 * (1 - t) + 6, DARK, 1 - t); this.ripple.strokeCircle(spot.x, spot.y, r);
        this.ripple.lineStyle(8 * (1 - t), 0xfff36b, 1 - t); this.ripple.strokeCircle(spot.x, spot.y, r);
      }
    }
  }
  private again(): void { this.play.scene.start('Play'); }

  update(): void {
    const p = this.play, w = this.scale.width, h = this.scale.height;
    this.pauseLayer.setVisible(p.paused);
    this.home.setVisible(!p.idlePaused);
    this.resume.x = w / 2 - (p.idlePaused ? 0 : 130);
    this.moon.setVisible(timeLeft() < 60000).setScale(1 + Math.sin(this.time.now / 300) * 0.08);
    if (this.mutedShown !== save.muted) { this.mutedShown = save.muted; this.drawSound(); }
    if (this.winReady && (input.okPressed || input.fireMenu)) return this.again();
    this.updateCoach();

    this.eggIcons.forEach((e, i) => e.setTexture(i < p.hatched ? 'egg0-2' : 'egg0-0').setAlpha(i < p.hatched ? 1 : 0.4));
    const g = this.bars.clear();
    const bar = (x: number, y: number, bw: number, f: number, color: number) => {
      g.fillStyle(0x1d2430, 0.6); g.fillRoundedRect(x - 5, y - 5, bw + 10, 36, 18);
      if (f > 0.02) { g.fillStyle(color); g.fillRoundedRect(x, y, Math.max(26, bw * f), 26, 13); }
    };
    if (!p.guideMode) bar(30, 90, 260, p.megaLeft > 0 ? p.megaLeft / MEGA_MS : p.power / POWER_FULL, p.megaLeft > 0 ? 0xff5a2a : 0xffcc2e);
    if (p.bossOn) bar(w / 2 - 190, 34, 380, p.bossHp / p.bossMax, 0xff4d6d);

    // Touch controls: drag anywhere on the left to steer.
    const touch = input.device === 'touch' && !p.paused && !p.won && !p.guideDone;
    this.buttons.forEach((b) => b.img.setVisible(touch));
    this.pad.clear();
    let tx = 0, ty = 0, fire = false, boost = false, jump = false;
    for (const ptr of [this.input.pointer1, this.input.pointer2, this.input.pointer3, this.input.pointer4, this.input.mousePointer]) {
      if (!ptr?.isDown) continue;
      if (this.stick?.id === ptr.id) {
        let dx = ptr.x - this.stick.x, dy = ptr.y - this.stick.y, d = Math.hypot(dx, dy);
        // Dragged past the rim: the centre comes along, so turning back is always a short move.
        if (d > STICK_R) {
          const k = STICK_R / d;
          this.stick.x = ptr.x - dx * k; this.stick.y = ptr.y - dy * k;
          dx *= k; dy *= k; d = STICK_R;
        }
        if (d > 14) { const m = Math.min(1, d / 70); tx = (dx / d) * m; ty = (dy / d) * m; }
      } else if (touch) for (const b of this.buttons) if (Phaser.Math.Distance.Between(ptr.x, ptr.y, b.x, b.y) < b.r) b.key === 'fire' ? (fire = true) : b.key === 'jump' ? (jump = true) : (boost = true);
    }
    fire ||= this.tapped.has('fire'); boost ||= this.tapped.has('boost'); jump ||= this.tapped.has('jump');
    this.tapped.clear();
    Object.assign(input.touch, { x: tx, y: ty, fire, boost, jump });
    if (touch) {
      const sx = this.stick?.x ?? 150, sy = this.stick?.y ?? h - 150;
      this.pad.fillStyle(DARK, 0.35); this.pad.fillCircle(sx, sy, STICK_R);
      this.pad.fillStyle(0xffffff, 0.22); this.pad.fillCircle(sx, sy, STICK_R);
      this.pad.lineStyle(4, 0xffffff, 0.9); this.pad.strokeCircle(sx, sy, 88);
      this.pad.lineStyle(6, DARK, 0.85); this.pad.strokeCircle(sx, sy, 93);
      const kx = sx + tx * 60, ky = sy + ty * 60;
      this.pad.fillStyle(DARK, 0.5); this.pad.fillCircle(kx, ky, 40);
      this.pad.fillStyle(0xffffff, 0.8); this.pad.fillCircle(kx, ky, 40);
      this.pad.lineStyle(6, DARK); this.pad.strokeCircle(kx, ky, 42);
    }
  }
}
