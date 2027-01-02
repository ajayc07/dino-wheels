# Progress

_Last updated: 2027-01-02. Keep this short: update it at the end of every change, newest first._
Public repo: no names, ages or other personal details in any file or commit.

## Links
- Web page: https://ajayc07.github.io/dino-wheels/
- Android app: https://github.com/ajayc07/dino-wheels/releases/tag/latest (`dino-wheels.apk`)
- A push to `main` rebuilds both, unless it changes only `docs/`, `README.md` or `CLAUDE.md` (`.github/workflows/web.yml`, `android.yml`).

## Built (see README for details)
| Commit | What |
|---|---|
| b033ed9 | Calmer stick (centre follows the thumb; light push slower at the easy end), slimmer trees and rocks and softer knocks at the easy end, steering help never bends into something solid, sound needs a 1 s hold on Select / M, outlined lesson dots |
| bd3902a | Touch stick, buttons, pause/sound and Learn ripples have dark outlines and backing, so they show on snow and sand |
| 279dad9 | Idle pause (after 2 min without input) resumes on any input; manual pause keeps A resume / B home |
| 986b8db | Screen kept awake only while a level is played (`navigator.wakeLock`, `src/screen.ts`); sleeps on menus |
| 7ae0201 | Adaptive level only judged during real play; scaled boss time; steering help fades, stick/touch only |
| 69a9f97 | Adaptive difficulty (`src/adapt.ts`) and steering help; grown-ups choose automatic / easy / same |
| eddc829 | Grown-ups' settings (`src/scenes/Parent.ts`): daily play time, rest screen, sound, vibration, button size, joystick button set-up, reset |
| fbdb4b5 | Every APK signed with `signing/debug.keystore`, so updates install over each other |
| bdfe98c | Portrait centring, win-screen arrow fix |
| d43462c | First version: island, truck/boat/plane, eggs and dino convoy, critters, Mega T-Rex, volcano boss, 3 islands, Learn mode, Jump, touch/keyboard/remote/joystick |

## Tested
- Browser (automated): TV 1920x1080 with remote keys (also at 4x slower CPU, 58 fps), tablet and phone touch, simulated joystick, offline web page.
- Touch layout at phone size on all three islands (headless Chrome screenshots), playing and Learn mode.
- Full games by automated touch at levels 0.1, 0.5 and 0.9 (all won), plus checks of the stick, speeds, sizes, knocks and sound hold.
- When testing a new build in a browser, bypass the service worker, or the old build is served.
- Real phone (Android 12, POCO X3): 60 fps, Learn mode, all islands, win screen, pause/resume, B does not close the app, screen sleep.
- Same phone, build b033ed9: installed over the old one with the save kept; touch stick, buttons, pause and sound icons are clear on the snow island.

## Not yet tested (needs a real device)
- A real joystick (Xbox mode), including rumble.
- Sound by ear in the app.
- Whether the new stick and easy-end values feel right to him.
- On the phone: stick centre following the thumb, slower light push, sound hold on a joystick, touch controls on jungle and desert.
- Android TV: install, banner on the home screen, Back button, speed, screen-sleep behaviour.
- Tablet install from Releases; touch layout on the real screen.
- How he actually plays: what he enjoys, where he gets stuck, how long he stays.

## Pending / next
1. Parent: the device tests above; report what he did. The easy-end changes only show below level 0.5
   (set Challenge to "always easy" to try them at once).
2. Workflows: GitHub warns some actions use an old Node version (still work). Update when next changing the game.
3. Ideas, not started: more dino types, a dino home he fills up, new truck powers. Decide after watching him play.

## Open tuning
- Top adaptive level: quick-boss limit is about 17 s for a fight needing at least 15 s. Loosen if it feels impossible.
- Learn lessons move on by themselves after about 22 s without progress (TV remotes have no Jump/Turbo).

## Working notes
- Local Android builds need JDK 21 (Android Studio's Java is too new for Gradle 8.14.3). None is kept on the laptop;
  prefer the GitHub build, or keep one JDK 21 in a fixed folder if building locally often.
- D:\Android has Gradle 9.6 / AGP 9.4 only; the project stays on Capacitor 8's versions. Do not change D:\Android.
- Back up the game's saved data on the phone before reinstalling or testing there. Keep backups outside this repo.
- Reading that backup: the save is in Local Storage `leveldb`; older and current values can sit in Snappy-compressed
  `.ldb` files, so a plain text search can show a stale save. Decompress before trusting what it says.
