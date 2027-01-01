/** Holds the screen on while asked to. Otherwise it sleeps as the device normally does. */
let wanted = false;
let lock: WakeLockSentinel | undefined;

export function keepAwake(on: boolean): void {
  if (on === wanted) return;
  wanted = on;
  if (!on) { void lock?.release().catch(() => {}); lock = undefined; return; }
  // Not every browser has it, and it can be refused (battery saver): the game plays on without it.
  void navigator.wakeLock?.request('screen').then((l) => {
    if (!wanted || lock) return l.release();
    lock = l;
    l.addEventListener('release', () => { if (lock === l) lock = undefined; });
  }).catch(() => {});
}
