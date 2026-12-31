import Phaser from 'phaser';
import { input, pollInput, swallow } from '../input';
import { sfx, engine, setTense, setHush } from '../audio';

/** Today's play time is used up: a calm night sky, then the start menu. Not a punishment, nothing to read. */
export class Rest extends Phaser.Scene {
  private age = 0;
  constructor() { super('Rest'); }
  create(): void {
    this.age = 0; swallow(); engine(0); setTense(false); setHush(true); sfx.lullaby();
    this.events.once('shutdown', () => setHush(false));
    const w = this.scale.width, h = this.scale.height;
    this.add.rectangle(w / 2, h / 2, w, h, 0x1a237e);
    for (let i = 0; i < 14; i++) {
      const s = this.add.image(w * (0.05 + 0.068 * i), h * (0.08 + 0.55 * ((i * 37) % 10) / 10), 'spark').setScale(1.4);
      this.tweens.add({ targets: s, alpha: 0.25, duration: 800 + i * 90, yoyo: true, repeat: -1 });
    }
    this.add.circle(w / 2, h * 0.36, 118, 0xfff59d); this.add.circle(w / 2 + 52, h * 0.36 - 28, 100, 0x1a237e);
    // A sleeping dino under the moon.
    const dino = this.add.image(w / 2, h * 0.84, 'bronto0').setOrigin(0.5, 0.85).setScale(1.7);
    this.tweens.add({ targets: dino, scaleY: 1.6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.input.on('pointerdown', () => this.leave());
    this.cameras.main.fadeIn(700, 26, 35, 126);
  }
  private leave(): void { if (this.age > 2500) this.scene.start('Title'); }
  update(_t: number, dms: number): void {
    pollInput(); this.age += Math.min(dms, 50);
    if (this.age > 9000 || input.okPressed || input.fireMenu) this.leave();
  }
}
