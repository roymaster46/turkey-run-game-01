# Gobble Dash 2 — The Great Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A turkey is on the Thanksgiving menu, and the farmer is right behind him.
Run 1000 metres through the Farmyard, the Barn, the Kitchen and the Night
Forest — jump fences and rolling pumpkins, slide under puddles and washing
lines, dodge the falling carving knives, and grab corn, pumpkin pie, gravy
shields, golden feathers and hearts on the way out.

## How to play

- **Space / ↑ / click** — jump. Press again mid-air for a **double jump**.
- **↓ / S** — slide.
- **P** — pause. **M** — mute.

Three hearts, and the farmer closes in every time you get hit — but clean
running pushes him back, stage clears give a heart back, and a gravy shield
blocks one hit. Reach 1000 m to escape.

## Run it

A static HTML5 canvas game: no build step, no network requests, no external
libraries. Serve the `game/` folder and open it in a desktop browser:

```sh
cd game
python3 -m http.server 8080
# open http://localhost:8080
```

Deterministic scenes for screenshots live behind `?shot=start|play|kitchen|end&seed=1`.

## Build the entry

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and
writes `dossier.json` with the vendored make.fun library.
