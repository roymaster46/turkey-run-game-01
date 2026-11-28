# Gobble Dash 4 — The Great Turkey Escape

[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/reward.svg)](https://make.fun/c/turkey-run-game-01)

Thanksgiving is coming, and one brave turkey is not going to be dinner.
**Gobble Dash 4** is a fast 2D canvas runner: sprint 1000 m home through the
Farmyard, the Barn, the Kitchen and the Night Forest, jumping fences, hay
bales, puddles, ovens, rolling pumpkins and chasing dogs, sliding under the
clothesline — and dodging the farmer's carving knives — while the farmer
himself closes in from behind.

This is an entry for the [turkey-run-game-01 bounty on make.fun](https://make.fun/c/turkey-run-game-01).

## How to play

Open `game/index.html` in a desktop browser (no server, no network needed),
or serve the folder with any static server.

| Key | Action |
| --- | --- |
| Space / ↑ / W / click | Jump — press again mid-air for a double jump |
| ↓ / S | Slide (under the clothesline) |
| P / Esc | Pause / resume |
| M | Mute |
| Enter | Restart after being caught or escaping |

## The run

- **1000 m home** across four stages: Farmyard (0–250 m), Barn (250–500 m),
  Kitchen (500–750 m) and Night Forest (750–1000 m). Clearing a stage
  restores one heart and grants a short breather.
- **3 hearts.** A hit costs one heart and lets the farmer gain 8% on you;
  clean running makes him fall back. At 100%, or at 0 hearts, you are caught.
- **Fair by construction.** Every obstacle respects a minimum travel-time
  gap (1.28–1.38 s per stage, plus extra after dogs, clotheslines and
  ovens), so a jump and a slide are never demanded within 1.2 s of each
  other. In v4 the carving knives joined the same contract: a knife only
  falls when its arrival at the turkey is at least 1.0 s clear of every
  other obstacle's arrival, and no new obstacle spawns into a live knife's
  arrival window. Knives also telegraph louder — a big 44 px "!", a
  stronger ground shadow, and a blade silhouette visibly descending.
- **Pickups.** Corn (+100) and pie (+250, floats high — jump for it);
  combos multiply points. Gravy grants a shield, a golden feather slows
  time for 3 s, a heart restores a life.
- **Score & grade.** Speed, clean clears and pickups build the score;
  escaping grades S (≥14,000 in under 95 s), A (≥12,000), B (≥10,000),
  else C.

## Files

- `game/index.html` — the game page (canvas + scripts, no external assets)
- `game/src/` — `random.js` (seeded RNG), `config.js` (all tuning),
  `world.js` (deterministic simulation + knife fairness), `render.js`
  (vector drawing), `audio.js` (WebAudio bleeps), `input.js`,
  `shots.js` (staged `?shot=` stills), `main.js` (screens + loop + hooks)
- `screenshots/` — four real renders of the game (title, chase, kitchen, escaped)
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to the
  output dir and writes `dossier.json` (default `/output`, or
  `MAKEFUN_OUTPUT_DIR` outside the grader)

## Test hooks

`window.__debug` exposes `getWorld()`, `getScreen()`, `autopilotAction(w)`,
`getDeath()` and `getSpawnLog()`; `window.render_game_to_text()` returns the
live state as JSON and `window.advanceTime(ms)` steps the simulation in
fixed 1/60 s increments.

## License

MIT License — see [LICENSE](LICENSE).
