# Dino Wheels: notes for Claude
- Player is a young child. No text needed, no lose states, mashing is harmless.
- Every feature works with joystick, keyboard/TV remote and touch (`src/input.ts`).
- No franchise names, art or sounds. No network calls at runtime.
- Verify with `npm run build`; `?debug=1` exposes `window.__game` for automated play.
- Do not push; the parent pushes. No attribution lines in commits.
