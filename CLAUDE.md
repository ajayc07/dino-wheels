# Dino Wheels: notes for Claude
- Player is a young child. No text needed, no lose states, mashing is harmless.
- Every feature works with joystick, keyboard/TV remote and touch (`src/input.ts`).
- No franchise names, art or sounds. No network calls at runtime.
- Verify with `npm run build`; `?debug=1` exposes `window.__game` for automated play.
- Read `docs/PROGRESS.md` first; update it (and the README if behaviour changed) at the end of every change.
- Commit and push only when the parent asks. No attribution lines in commits; use the repo's no-reply git email.
- Public repo: no names, ages or other personal details in files or commits.
