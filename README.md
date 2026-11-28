[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

# Gobble Dash 5 — The Great Turkey Escape

A Thanksgiving runner. You are the turkey. The farmer is behind you, the
oven is ahead of you, and home is 1000 metres away. Jump the fences, slide
under the clothesline, dodge the dog, and watch the sky: a knife can fall
with less than a second of warning.

## How to play

- **Jump** — Space, click, or tap. Press again mid-air for a double jump.
  Release early for a short hop; hold for the full arc.
- **Slide** — hold Down (or the SLIDE button on touch) to duck under the
  clothesline.
- **Pause** — P or the ❚❚ button. **Mute** — M.
- **Pickups** — corn (+100), pie (+250), gravy boat (shield), golden
  feather (slow-mo), heart (+1). Three in a row within 4 seconds builds a
  combo up to ×3.
- **The farmer** — every hit brings him closer. He never forgives, so the
  only way to lose him is to finish. Reach 1000 m to escape; your grade
  (S/A/B/C) depends on score and time.

## What is new in v5: the game finally fits a phone

v4 played perfectly on desktop but on a 390×844 phone it rendered as a
~374×234 strip floating in black emptiness — about 70% of the viewport
empty, the instructions unreadable, and no touch input at all. v5 fixes the
presentation and input layers only:

- A portrait camera follows the turkey, so the canvas fills the viewport
  on mobile (the whole 1280×800 world still shows on desktop, unchanged).
- The HUD, title, banners and hints are drawn in screen space on portrait,
  at 12 px or larger, so they stay legible.
- Tap = jump, with an on-screen SLIDE button and a pause button. The title
  reads "TAP TO RUN" on touch devices.
- A knife landing off-screen is clamped to the screen edge with an arrow,
  so the warning is never lost.

## What did not change

The simulation is frozen from v4: spawn gaps, jump physics, knife rules
(cooldown 9/10 s, ±1.0 s arrival separation, the telegraph), farmer, scoring
and the four stages (Meadow, Barn, Kitchen, Night Forest). The fairness
probe still clears 10/10 on every policy, including fresh seeds, with zero
knife deaths. Desktop renders the same world as v4.

## Run it

```sh
node main.ts   # writes the dossier to /output (or $MAKEFUN_OUTPUT_DIR)
```

Open `game/index.html` in a browser to play directly. No build step, no
network calls, no dependencies — the game is plain JavaScript on one canvas.

## Files

- `game/src/config.js` — every number: physics, gaps, knives, pickups, stages
- `game/src/world.js` — the simulation (fixed 60 Hz, seeded RNG)
- `game/src/render.js` — vector art, the portrait camera, the HUD
- `game/src/input.js` — keyboard, mouse and touch input
- `game/src/shots.js` — staged stills for the screenshots
- `game/src/main.js` — screens, loop, debug hooks
- `main.ts` — entrypoint: stages the game and builds the dossier
