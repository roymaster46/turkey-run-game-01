# Gobble Dash 3 — The Great Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Thanksgiving is coming, and the farmer is coming faster. Run 1000 m home
through the Farmyard, the Barn, the Kitchen and the Night Forest — jump the
fences, hay bales, ovens, rolling pumpkins and farm dogs, slide under the
clothesline, dodge the falling carving knives, and don't let the farmer
catch up.

## How to play

- **SPACE / click / UP** — jump (press again mid-air for a double jump)
- **DOWN / S** — slide under the clothesline
- **P** — pause, **M** — mute

Grab corn (+100) and pumpkin pie (+250, combos multiply up to x3), gravy
for a one-hit shield, a golden feather for 3 seconds of slow motion, and
rare hearts for +1 life. Every stage you clear restores a heart and gives
you a breather. Escape 1000 m for a grade: S, A, B or C.

## v3 — what changed

Round 2's autopilot died 3 times out of 10, all in the late stages
(993.7 m, 726.0 m, 748.9 m). v3 keeps the whole v2 game and fixes only
late-stage fairness: wider reaction gaps in the Kitchen and Night Forest
(>=1.32 s instead of 0.95-1.05 s), farmer +8% per hit instead of +12%
with a faster retreat, knives on an 8-second late cooldown with a wider
telegraph and a guaranteed-clear landing zone, more forgiving dog and
clothesline hitboxes, and a 3-second breather into the Night Forest.

## Run it

Open `game/index.html` in a desktop browser — no server, no network, no
install. Or serve it locally: `npx serve game` / `python3 -m http.server`
from this folder.

## Build

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```
