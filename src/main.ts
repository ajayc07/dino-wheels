import Phaser from 'phaser';
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { Play } from './scenes/Play';
import { Hud } from './scenes/Hud';
import { Parent } from './scenes/Parent';
import { Rest } from './scenes/Rest';
import { VIEW_H } from './config';
import { unlockAudio } from './audio';
import { keepAwake } from './screen';

const viewW = () => Math.round(VIEW_H * Math.min(2.3, Math.max(1.33, window.innerWidth / Math.max(1, window.innerHeight))));

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: viewW(),
  height: VIEW_H,
  backgroundColor: '#1f7fc4',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 4 },
  render: { antialias: true, powerPreference: 'high-performance' },
  scene: [Boot, Title, Play, Hud, Parent, Rest]
});

// The screen stays on only while a level is being played. The idle pause, menus and the win screen let it sleep.
game.events.on('poststep', () => {
  const p = game.scene.getScene('Play') as Play;
  keepAwake(game.scene.isActive('Play') && !p.paused && !p.won && !p.guideDone);
});

// Rotating, entering full screen or the Android bars hiding changes the width: lay out the menus again.
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (game.scale.width === viewW()) return;
    game.scale.setGameSize(viewW(), VIEW_H);
    for (const key of ['Title', 'Hud', 'Parent', 'Rest']) if (game.scene.isActive(key)) game.scene.getScene(key).scene.restart();
  }, 150);
});
// Browsers allow sound only after a tap or key press (a joystick press does not always count).
for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => unlockAudio());
window.addEventListener('contextmenu', (e) => e.preventDefault());
// Offline copy for the web page only. In the Android app the files are already local, and a cached copy would hide app updates.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !(window as any).Capacitor) void navigator.serviceWorker.register('./sw.js').catch(() => {});
if (new URLSearchParams(location.search).has('debug')) (window as any).__game = game;
