import Phaser from 'phaser';
import { input, pollInput, swallow, padMap, bindDown, rumble } from '../input';
import { save, persist, addPlay, playedToday, Bind, PadAction, PadMap } from '../save';
import { sfx, applyVolume, toggleMute } from '../audio';

const STEPS: { id: PadAction; name: string; must?: boolean }[] = [
  { id: 'jump', name: 'JUMP (and OK)', must: true },
  { id: 'fire', name: 'SHOOT (and Back)', must: true },
  { id: 'boost', name: 'TURBO' },
  { id: 'pause', name: 'PAUSE' },
  { id: 'mute', name: 'SOUND ON / OFF' }
];
const ROWS = 6, WAIT_MS = 10000, IDLE_MS = 60000;
const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter((p): p is Gamepad => !!p);

/** For grown-ups: daily play time, sound, vibration, touch button size and what each joystick button does. A sum keeps small children out. */
export class Parent extends Phaser.Scene {
  private items: { t: Phaser.GameObjects.Text; act: () => void }[] = [];
  private sure = false; private grid = false;
  private focus = 0; private held = true; private idle = 0;
  private head!: Phaser.GameObjects.Text; private note!: Phaser.GameObjects.Text;
  private chips: { t: Phaser.GameObjects.Text; id: PadAction }[] = [];
  /** The set-up in progress. Nothing is saved until every step is done. */
  private job?: { step: number; map: PadMap; left: number; ready: boolean; pad?: number; rest: Map<number, number[]> };
  constructor() { super('Parent'); }

  create(): void {
    swallow(); this.items = []; this.chips = []; this.job = undefined; this.idle = 0; this.sure = false;
    const w = this.scale.width, h = this.scale.height;
    this.add.rectangle(w / 2, h / 2, w, h, 0x123a5c);
    this.head = this.text(w / 2, 70, '', 44);
    this.note = this.text(w / 2, 150, '', 26);
    this.text(w - 60, 50, 'X', 44).setPadding(16).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.cancel());
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Backspace') this.cancel(); };
    window.addEventListener('keydown', esc);
    this.events.once('shutdown', () => window.removeEventListener('keydown', esc));
    this.sum();
  }
  private text(x: number, y: number, s: string, size: number): Phaser.GameObjects.Text {
    return this.add.text(x, y, s, { fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: `${size}px`, color: '#ffffff', align: 'center' }).setOrigin(0.5);
  }
  private show(head: string, note: string, list: [string, () => void][], across = false): void {
    this.items.forEach((i) => i.t.destroy()); this.chips.forEach((c) => c.t.destroy()); this.chips = [];
    this.head.setText(head); this.note.setText(note); this.focus = 0; this.held = true; this.grid = !across;
    const cx = this.scale.width / 2;
    this.items = list.map(([s, act], i) => {
      // The sum in one row; the menu in two columns.
      const t = across ? this.text(cx + (i - (list.length - 1) / 2) * 150, 360, s, 38).setPadding(26, 14)
        : this.text(cx + (i < ROWS ? -230 : 230), 225 + (i % ROWS) * 69, s, 28).setPadding(0, 13).setFixedSize(440, 58);
      t.setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => { this.idle = 0; act(); });
      return { t, act };
    });
  }
  private sum(): void {
    const a = Phaser.Math.Between(5, 9), b = Phaser.Math.Between(4, 9), at = Phaser.Math.Between(1, 5); // never the answer that is chosen at first
    this.show('For grown-ups', `${a} + ${b} = ?`, [0, 1, 2, 3, 4, 5].map((i) => [`${a + b + i - at}`, () => (i === at ? this.menu() : this.leave())]), true);
  }
  private menu(message = '', at = 0): void {
    swallow();
    const day = Math.max(0, Math.floor(playedToday() / 60000)), sizes = [0.8, 1, 1.2];
    const next = <T,>(l: readonly T[], v: T) => l[(l.indexOf(v) + 1) % l.length];
    // Each row: its label and what a press does. The press saves, then the menu is drawn again.
    const rows: [string, () => string | void][] = [
      [`Play time: ${save.limit ? `${save.limit} min a day` : 'no limit'}`, () => { save.limit = next([15, 30, 60, 0], save.limit); }],
      ['15 more minutes today', () => { addPlay(-15 * 60000); return '15 minutes added for today.'; }],
      [`Sound: ${save.muted ? 'off' : 'on'}`, () => { toggleMute(); sfx.ding(); }],
      [`Volume: ${['low', 'medium', 'high'][save.volume]}`, () => { save.volume = next([0, 1, 2], save.volume); applyVolume(); sfx.ding(); }],
      [`Vibration: ${save.vibrate ? 'on' : 'off'}`, () => { save.vibrate = !save.vibrate; rumble(0.8, 300); }],
      [`Touch buttons: ${['small', 'normal', 'large'][sizes.indexOf(save.btn)] ?? 'normal'}`, () => { save.btn = next(sizes, save.btn); }],
      ['Set joystick buttons', () => this.begin()],
      ['Usual joystick buttons', () => { save.pads = {}; return 'The usual joystick buttons are back.'; }],
      [this.sure ? 'Sure? Press again' : 'Reset trophies and eggs', () => {
        if (!this.sure) { this.sure = true; return 'This clears his trophies and eggs. Settings stay.'; }
        Object.assign(save, { wins: 0, hatched: 0, guided: false, skill: 0.5 });
        this.sure = false; return 'Trophies and eggs are cleared.';
      }],
      [`Challenge: ${{ auto: 'fits him by itself', easy: 'always easy', plain: 'always the same' }[save.challenge]}`, () => { save.challenge = next(['auto', 'easy', 'plain'] as const, save.challenge); }],
      ['Done', () => this.leave()]
    ];
    this.show('For grown-ups', message || `Played today: ${day} min. Press joystick buttons to try them below.`, rows.map(([label, act], i) => [label, () => {
      if (i !== 8) this.sure = false;
      const say = act(); persist();
      if (i !== 6 && i !== 10) this.menu(say || '', i);
    }]));
    this.focus = at;
    const cx = this.scale.width / 2;
    this.chips = STEPS.map((s, i) => ({ id: s.id, t: this.text(cx + (i - 2) * 170, 672, s.name.split(' ')[0], 26).setPadding(16, 10) }));
  }
  private leave(): void { this.scene.start('Title'); }
  private cancel(): void { this.job ? (this.job = undefined, this.menu('Nothing was changed.')) : this.leave(); }

  private begin(): void {
    this.job = { step: 0, map: {}, left: WAIT_MS, ready: false, rest: new Map() };
    this.show('', '', []);
  }
  private next(bind?: Bind): void {
    const j = this.job!, s = STEPS[j.step];
    if (!bind && s.must) { this.job = undefined; return this.menu('No button was pressed, so nothing was changed.'); }
    j.map[s.id] = bind ? [bind] : [];
    if (bind) sfx.coin();
    j.step++; j.left = WAIT_MS; j.ready = false;
    if (j.step < STEPS.length) return;
    const pad = pads().find((p) => p.index === j.pad);
    this.job = undefined;
    if (!pad) return this.menu('The joystick went away, so nothing was changed.');
    save.pads = { ...save.pads, [pad.id]: j.map }; persist(); sfx.win();
    this.menu('Saved. Press the buttons to try them below.');
  }
  private capture(ms: number): void {
    const j = this.job!, s = STEPS[j.step], list = pads().filter((p) => j.pad === undefined || p.index === j.pad);
    this.head.setText(`Press the button for\n${s.name}`);
    j.left -= ms;
    if (j.left <= 0) return this.next();
    let info = list.length ? `${s.must ? 'Cancels' : 'No button for this'} in ${Math.ceil(j.left / 1000)}` : 'Press any button to wake the joystick';
    if (!j.ready) {
      // Wait until everything is let go, then remember how the axes rest.
      if (list.length && list.every((p) => p.buttons.every((b) => !b.pressed)) && j.left < WAIT_MS - 400) {
        j.ready = true; list.forEach((p) => j.rest.set(p.index, [...p.axes]));
      }
    } else for (const p of list) {
      const std = p.mapping === 'standard', rest = j.rest.get(p.index);
      if (!rest) { j.ready = false; break; }
      let bind: Bind | undefined;
      p.buttons.forEach((b, i) => { if (!bind && b.pressed && !(std && i >= 12 && i <= 15)) bind = { b: i }; });
      // Triggers can be axes. The sticks and the d-pad always steer, so they cannot be chosen.
      if (!std) p.axes.forEach((v, i) => { if (!bind && i > 1 && i !== 9 && Math.abs(v - rest[i]) > 0.6) bind = { a: i, rest: rest[i], v }; });
      if (!bind) continue;
      if (Object.values(j.map).some((l) => l?.some((k) => bindDown(p, k)))) { info = 'That button is already used. Press another one.'; continue; }
      j.pad = p.index;
      return this.next(bind);
    }
    this.note.setText(info);
  }

  update(_t: number, dms: number): void {
    pollInput();
    if (this.job) { this.idle = 0; this.capture(Math.min(dms, 50)); return; }
    this.idle += Math.min(dms, 50);
    if (input.x || input.y || input.jump || input.fire) this.idle = 0;
    if (this.idle > IDLE_MS) return this.leave();
    const mx = Math.abs(input.x) > 0.5 ? Math.sign(input.x) : 0, my = Math.abs(input.y) > 0.5 ? Math.sign(input.y) : 0;
    const move = this.grid ? my || mx * ROWS : mx;
    // The right column is one shorter: from the last left row go to its last one.
    const to = this.grid && !my && mx > 0 && this.focus < ROWS ? Math.min(this.focus + ROWS, this.items.length - 1) : this.focus + move;
    if (move && !this.held && to >= 0 && to < this.items.length) { this.focus = to; sfx.coin(); }
    this.held = move !== 0;
    this.items.forEach((i, k) => i.t.setBackgroundColor(k === this.focus ? '#39b54a' : '#2b5d86'));
    this.chips.forEach((c) => {
      const all = pads(), none = all.length > 0 && all.every((p) => !padMap(p)[c.id]?.length);
      c.t.setAlpha(none ? 0.35 : 1).setBackgroundColor(all.some((p) => padMap(p)[c.id]?.some((k) => bindDown(p, k))) ? '#f4b21b' : '#0d2b4a');
    });
    if (input.okPressed || input.fireMenu) this.items[this.focus]?.act();
  }
}
