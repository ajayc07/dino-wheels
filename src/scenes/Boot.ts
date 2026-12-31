import Phaser from 'phaser';
import { makeArt, makeIsland } from '../art';
import { save } from '../save';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  create(): void { makeArt(this); makeIsland(this, save.wins % 3); this.scene.start('Title'); }
}
