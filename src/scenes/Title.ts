import Phaser from 'phaser';
import { PAINTS, DINO_KINDS } from '../config';
import { input, pollInput, swallow } from '../input';
import { save, persist, timeLeft } from '../save';
import { sfx, unlockAudio, engine } from '../audio';
import { makeIsland } from '../art';

/**
 * Start menu. Two rows: truck colours on top, then Learn, Play and the grown-ups' gear (hold 3 seconds).
 * Stick or arrows move, A / OK picks; touch and mouse just tap.
 */
export class Title extends Phaser.Scene {
  private truck!: Phaser.GameObjects.Image;
  private dots: Phaser.GameObjects.Arc[] = [];
  private learn!: Phaser.GameObjects.Container;
  private play!: Phaser.GameObjects.Container;
  private ring!: Phaser.GameObjects.Graphics;
  private gear!: Phaser.GameObjects.Container; private gearTouch = false; private gearKey = false; private gearMs = 0;
  private row = 1; private focus = 1; private heldX = false; private heldY = false;
  constructor() { super('Title'); }

  create(): void {
    engine(0); swallow(); this.heldX = this.heldY = true; this.dots = []; this.gearTouch = this.gearKey = false; this.gearMs = 0;
    // First time: the Learn button is chosen and sparkles.
    this.row = 1; this.focus = save.guided ? 1 : 0;
    const w = this.scale.width, h = this.scale.height, cx = w / 2;
    makeIsland(this, save.wins % 3);
    this.add.image(cx, h / 2, `island-${save.wins % 3}`).setScale(Math.max(w / 1500, h / 1100));
    this.add.rectangle(cx, h / 2, w, h, 0x0d2b4a, 0.35);
    const title = this.add.text(cx, 90, 'DINO WHEELS', { fontFamily: 'Arial Black, Arial, sans-serif', fontSize: '92px', color: '#ffe14d', stroke: '#7a2b12', strokeThickness: 18 }).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.06, angle: 1.5, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.truck = this.add.image(cx, 300, `truck${save.paint}`).setScale(2.1);
    this.tweens.add({ targets: this.truck, y: 288, duration: 420, yoyo: true, repeat: -1 });
    PAINTS.forEach((p, i) => {
      const dot = this.add.circle(cx + (i - 2.5) * 92, 452, 32, Phaser.Display.Color.HexStringToColor(p.main).color).setStrokeStyle(5, 0x1d2430).setInteractive({ useHandCursor: true });
      dot.on('pointerdown', () => { unlockAudio(); this.row = 0; this.pick(i); });
      this.dots.push(dot);
    });
    this.ring = this.add.graphics();

    // Learn: a yellow button with a little joystick on it.
    const pad = this.add.graphics();
    pad.fillStyle(0x3a4150); pad.lineStyle(4, 0x1d2430);
    pad.fillCircle(-26, 8, 16); pad.fillCircle(26, 8, 16); pad.fillRoundedRect(-36, -16, 72, 34, 16); pad.strokeRoundedRect(-36, -16, 72, 34, 16);
    pad.fillStyle(0x9aa3b5); pad.fillCircle(-18, -1, 8);
    pad.fillStyle(0x39b54a); pad.fillCircle(20, 6, 6); pad.fillStyle(0xe8432e); pad.fillCircle(29, -3, 6);
    pad.fillStyle(0x2f7de8); pad.fillCircle(11, -3, 6); pad.fillStyle(0xf4b21b); pad.fillCircle(20, -11, 6);
    this.learn = this.add.container(cx - 190, 600, [this.add.circle(0, 0, 58, 0xf4b21b).setStrokeStyle(7, 0xffffff), pad.setScale(1.2)])
      .setSize(130, 130).setInteractive({ useHandCursor: true });
    this.learn.on('pointerdown', () => this.go(true));

    this.play = this.add.container(cx, 600, [
      this.add.circle(0, 0, 70, 0x39b54a).setStrokeStyle(7, 0xffffff),
      this.add.triangle(0, 0, 0, 0, 0, 64, 54, 32, 0xffffff).setOrigin(0.38, 0.5)
    ]).setSize(150, 150).setInteractive({ useHandCursor: true });
    this.play.on('pointerdown', () => this.go(false));

    // Grown-ups: a small grey gear that only opens when held, then asks a sum.
    const cog = this.add.graphics();
    cog.fillStyle(0xffffff);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; cog.fillCircle(Math.cos(a) * 17, Math.sin(a) * 17, 6); }
    cog.fillCircle(0, 0, 17); cog.fillStyle(0x59606f); cog.fillCircle(0, 0, 7);
    this.gear = this.add.container(cx + 180, 600, [this.add.circle(0, 0, 36, 0x59606f).setStrokeStyle(4, 0xffffff, 0.7), cog]).setSize(84, 84).setInteractive({ useHandCursor: true });
    this.gear.on('pointerdown', () => { this.gearTouch = true; this.gearMs = 0; });
    for (const e of ['pointerup', 'pointerout']) this.gear.on(e, () => { this.gearTouch = false; });

    for (let i = 0; i < Math.min(save.wins, 10); i++) this.add.image(60 + i * 64, h - 48, `${DINO_KINDS[i % 4]}${i % 6}`).setScale(0.65);
    if (save.hatched) {
      this.add.image(w - 130, h - 50, 'egg0-2').setScale(0.7);
      this.add.text(w - 24, h - 30, `${save.hatched}`, { fontFamily: 'Arial Black, Arial', fontSize: '34px', color: '#fff', stroke: '#1d2430', strokeThickness: 6 }).setOrigin(1);
    }
    this.pick(save.paint, true);
  }

  private pick(i: number, quiet = false): void {
    save.paint = (i + PAINTS.length) % PAINTS.length; persist();
    this.truck.setTexture(`truck${save.paint}`);
    if (!quiet) sfx.honk();
  }
  private go(guide: boolean): void {
    unlockAudio(); sfx.boost();
    if (timeLeft() <= 0) { this.scene.start('Rest'); return; }
    this.scene.start('Play', { guide });
  }
  update(_t: number, dms: number): void {
    pollInput();
    const onGear = this.row === 1 && this.focus === 2, press = input.okPressed || input.fireMenu;
    if (onGear && press) { this.gearKey = true; this.gearMs = 0; }
    if (this.gearKey && !(input.jump || input.fire)) { this.gearKey = false; if (onGear) this.focus = 1; } // a short press just goes back to Play
    if (this.gearTouch || this.gearKey) {
      this.gearMs += Math.min(dms, 50);
      if (this.gearMs > 3000) { this.scene.start('Parent'); return; }
    } else this.gearMs = 0;
    if (press && !onGear) return this.go(this.row === 1 && this.focus === 0);
    const dx = input.x > 0.5 ? 1 : input.x < -0.5 ? -1 : 0, dy = input.y > 0.5 ? 1 : input.y < -0.5 ? -1 : 0;
    if (dx && !this.heldX) {
      unlockAudio();
      if (this.row === 0) this.pick(save.paint + dx);
      else { const f = Phaser.Math.Clamp(this.focus + dx, 0, 2); if (f !== this.focus) { this.focus = f; sfx.coin(); } }
    }
    if (dy && !this.heldY && this.row !== (dy > 0 ? 1 : 0)) { this.row = dy > 0 ? 1 : 0; sfx.coin(); }
    this.heldX = dx !== 0; this.heldY = dy !== 0;

    // Draw the focus ring and size the chosen thing up.
    const t = this.time.now;
    const big = 1 + Math.sin(t / 180) * 0.06;
    this.dots.forEach((d, k) => d.setScale(k === save.paint ? (this.row === 0 ? 1.4 * big : 1.3) : 1));
    this.learn.setScale(this.row === 1 && this.focus === 0 ? 1.12 * big : 0.9);
    this.play.setScale(this.row === 1 && this.focus === 1 ? 1.12 * big : 0.9);
    const g = this.ring.clear();
    const target = this.row === 0 ? this.dots[save.paint] : [this.learn, this.play, this.gear][this.focus];
    const r = this.row === 0 ? 52 : [80, 92, 50][this.focus];
    g.lineStyle(8, 0xffffff, 0.6 + Math.sin(t / 150) * 0.4); g.strokeCircle(target.x, target.y, r * (this.row === 0 ? 1 : big));
    if (this.gearMs > 0) { g.lineStyle(10, 0xfff36b); g.beginPath(); g.arc(this.gear.x, this.gear.y, 50, -Math.PI / 2, -Math.PI / 2 + (this.gearMs / 3000) * Math.PI * 2); g.strokePath(); }
    // A sparkle on Learn until he has done it once.
    if (!save.guided && Math.floor(t / 400) % 2) { g.fillStyle(0xfff36b); g.fillCircle(this.learn.x + 50, this.learn.y - 50, 9); }
  }
}
